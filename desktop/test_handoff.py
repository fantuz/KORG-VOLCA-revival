"""No account or network required. Exercise denial, retries and immutable bytes."""
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from . import handoff, release


class HandoffTests(unittest.TestCase):
    def setUp(self):
        self.sha = "a" * 40
        self.m = dict(title="Demo", commit=self.sha,
                      files={"a": {"bytes": 2, "sha256": "3"*64}, "b": {"bytes": 4, "sha256": "4"*64}})
        self.a = dict(name="a", size=2, state="uploaded", digest="sha256:"+"3"*64)
        self.b = dict(name="b", size=4, state="uploaded", digest="sha256:"+"4"*64)
        self.d = dict(id=7, tag_name=release.TAG, draft=True, prerelease=False, name="Demo",
                      target_commitish=self.sha, assets=[self.a], body="notes")
        self.folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        (self.folder/"RELEASE.md").write_text("notes", encoding="utf8")
        self.ref = json.dumps({"object": {"type": "commit", "sha": self.sha}})

    def test_denial_and_resume_only_missing_files(self):
        with patch.object(handoff, "find_draft", return_value=None), patch.object(
                handoff, "gh", side_effect=[self.ref, subprocess.CalledProcessError(1, "gh", stderr=b"403")]) as gh:
            with self.assertRaises(subprocess.CalledProcessError):
                handoff.draft(self.folder, self.m)
            self.assertEqual(gh.call_count, 2)
            self.assertIn("--draft", gh.call_args.args)
        complete = dict(self.d, assets=[self.a,self.b])
        with patch.object(handoff, "find_draft", side_effect=[self.d,complete,complete,complete]), patch.object(
                handoff, "gh", side_effect=[self.ref, "", self.ref]) as gh:
            handoff.draft(self.folder, self.m)
            handoff.draft(self.folder, self.m)
            self.assertEqual(gh.call_count, 3)
            self.assertEqual(gh.call_args_list[1].args, ("release","upload",release.TAG,"-R",handoff.REPO,
                                                        self.folder/"review"/"b"))

    def test_lagging_release_list_retries_only_reads(self):
        empty = dict(self.d, assets=[])
        full = dict(self.d, assets=[self.a, self.b])
        with patch.object(handoff.time, "sleep") as sleep, patch.object(
                handoff, "find_draft", side_effect=[None, None, empty, None, self.d, full]), patch.object(
                handoff, "gh", side_effect=[self.ref, "", ""]) as gh:
            handoff.draft(self.folder, self.m)
            self.assertEqual([c.args[:2] for c in gh.call_args_list[1:]],
                             [("release", "create"), ("release", "upload")])
            self.assertEqual(sleep.call_count, 3)

    def test_bounded_readback_and_replaced_draft(self):
        with patch.object(handoff.time, "sleep") as sleep, patch.object(
                handoff, "find_draft", return_value=None), patch.object(
                handoff, "gh", side_effect=[self.ref, ""]) as gh:
            with self.assertRaisesRegex(ValueError, "unavailable"):
                handoff.draft(self.folder, self.m)
            self.assertEqual(gh.call_count, 2)
            self.assertEqual(sleep.call_count, 3)
        with patch.object(handoff.time, "sleep") as sleep, patch.object(
                handoff, "find_draft", return_value=dict(self.d, id=8, assets=[self.a, self.b])):
            with self.assertRaisesRegex(ValueError, "changed during upload"):
                handoff.read_back(self.m, "notes", uploaded_to=7)
            sleep.assert_not_called()

    def test_changed_release_and_mixed_assets_are_never_repaired_in_place(self):
        for diff in (dict(draft=False),dict(prerelease=True),dict(name="different"),dict(body="different"),
                     dict(target_commitish="b"*40),dict(assets=[self.a,self.a]),
                     dict(assets=[dict(self.a,state="starter")]),dict(assets=[dict(self.a,name="other")]),
                     dict(assets=[dict(self.a,digest="sha256:"+"4"*64)]),dict(assets=[dict(self.a,size=9)])):
            with self.subTest(diff=diff), self.assertRaises(ValueError):
                handoff.pending(self.m,dict(self.d,**diff),"notes")

    def test_tag_mismatch_refuses_before_publication(self):
        with patch.object(handoff,"gh",return_value=self.ref.replace(self.sha,"b"*40)) as gh:
            with self.assertRaises(ValueError):
                handoff.draft(self.folder,self.m)
            self.assertEqual(gh.call_count,1)

    def test_workflow_identity(self):
        run = dict(id=1,head_repository=dict(full_name=handoff.REPO),head_branch="main",head_sha=self.sha,
                   event="workflow_dispatch",path=handoff.RUN_FILE,conclusion="success")
        with patch.object(handoff,"gh",return_value=json.dumps(run)):
            self.assertEqual(handoff.identity(1),self.sha)
        combined = dict(run, event="push", path=".github/workflows/recovery.yml",
                        head_commit=dict(id=self.sha, message="Studio 2.42 [studio-full] (#1)"))
        with patch.object(handoff, "gh", return_value=json.dumps(combined)):
            self.assertEqual(handoff.identity(1), self.sha)
        for change in (dict(head_commit={}), dict(head_commit=dict(id="b"*40, message="[studio-full]")),
                       dict(head_commit=dict(id=self.sha, message="unrelated\n[studio-full]")),
                       dict(head_branch="topic"), dict(event="workflow_dispatch"), dict(conclusion="failure")):
            with patch.object(handoff, "gh", return_value=json.dumps(dict(combined, **change))), self.assertRaises(ValueError):
                handoff.identity(1)
        for change in (dict(head_branch="topic"),dict(head_repository=dict(full_name="fork/other")),
                       dict(path="other.yml"),dict(conclusion="failure"),dict(event="push"),dict(id=2)):
            with patch.object(handoff,"gh",return_value=json.dumps(dict(run,**change))),self.assertRaises(ValueError):
                handoff.identity(1)
