"""Exercise transition checks with inert files and no installer."""
from contextlib import redirect_stdout
from io import StringIO
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from . import guard, guard_fixture, install_check, progress, upgrade


def log(index, refused=False):
    records = []
    for i, role in enumerate(guard.ROLES):
        n = (guard.SHARING_ATTEMPTS if refused else 4) if i == index else 1
        records.extend(f"{guard.MARKER}{role} waiting {j} 32" for j in range(1, n))
        if i == index and refused:
            records.extend([f"{guard.MARKER}{role} refused {n} 32", guard.BUSY])
            break
        records.append(f"{guard.MARKER}{role} ready {n} 0")
    return "\n".join(records).encode()


class TransitionTests(unittest.TestCase):
    def test_all_roles(self):
        for i in range(3):
            for refused in (False, True):
                rows = guard_fixture.check_transition(log(i, refused), i, refused)
                self.assertEqual(rows[i]["codes"], [32] * 9 if refused else [32, 32, 32, 0])

    def test_reject_missing_wrong_or_unexpected_lock(self):
        for data in (b"", log(2), log(1).replace(b" 32", b" 5"), log(1, True),
                     log(1).replace(b"waiting 2 32", b"waiting 2 33"),
                     log(1) + b"\n" + guard.BUSY.encode()):
            with self.assertRaises(ValueError):
                guard_fixture.check_transition(data, 1, False)
        with self.assertRaises(ValueError):
            guard_fixture.check_transition(log(1, True).replace(guard.BUSY.encode(), b""), 1, True)

    def test_late_handle_close_failure_invalidates_ready_sequence(self):
        for role in guard.ROLES:
            late = f"\n{guard.MARKER}{role} close-failed 1 6".encode()
            self.assertEqual(guard.parse(log(0) + late), [])

    def test_replay_rollback_read_results_without_promoting_the_failed_gate(self):
        archive = Path(__file__).resolve().parents[1] / "workstation/windows-rollback-2.19.json"
        events = [r for r in json.loads(archive.read_bytes())["events"]
                  if r.get("stage") == "rollback" and r.get("fileRole") == "executable"]
        initial, later = events
        release_ms = later["samplesMs"][-1]
        self.assertEqual(release_ms, 4250)
        clock = 0

        def sleep(delay):
            nonlocal clock
            clock += round(delay * 1000)

        paths = {k: k for k in guard.ROLES}
        with patch.object(guard.time, "monotonic", side_effect=lambda: clock / 1000), \
                patch.object(guard.time, "sleep", side_effect=sleep), \
                patch.object(guard, "exclusive_error", side_effect=lambda role:
                             32 if role == "executable" and clock < release_ms else 0):
            gate = guard.observe_roles(paths, start=0)
            followup, = guard.follow_sharing(paths, gate, 0)
        self.assertEqual(gate[0]["codes"], initial["codes"])
        self.assertEqual(gate[0]["samplesMs"][-1], initial["samplesMs"][-1])
        self.assertTrue(all(guard.released(r, r["fileRole"]) for r in gate[1:]))
        self.assertFalse(guard.released(gate[0]))
        self.assertEqual(followup["codes"], later["codes"])
        self.assertEqual(followup["samplesMs"], later["samplesMs"])


class PortableTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.current, self.next = self.root / "Current", self.root / "candidate"
        self.files = guard_fixture.text_tree(self.current, "prior")
        guard_fixture.text_tree(self.next, "next")
        self.earlier = upgrade.profile_digest(self.current)
        self.newer = upgrade.profile_digest(self.next)

    def swap(self):
        install_check.replace_folder(self.next, self.current, 1, check_portable=True)

    def intact(self):
        self.assertEqual(upgrade.profile_digest(self.current), self.earlier)
        self.assertEqual(upgrade.profile_digest(self.next), self.newer)
        self.assertFalse((self.root / "previous-1").exists())

    def test_one_budget_even_when_an_earlier_file_becomes_busy_again(self):
        journal = self.root / "progress.jsonl"
        # The editor releases, but a different reader has opened the executable.
        with patch.object(guard, "exclusive_error", side_effect=[0, 32] + [32] * 40) as probe, \
                patch.object(install_check.time, "sleep") as sleep, redirect_stdout(StringIO()), \
                self.assertRaises(PermissionError), progress.recording(journal, "Windows-X64", "f"*40):
            self.swap()
        self.assertEqual(sleep.call_count, 40)
        self.assertEqual([c.args[0] for c in probe.call_args_list],
                         [self.files["executable"], self.files["editor"]] + [self.files["executable"]] * 40)
        self.intact()
        summary = progress.summary(journal)
        self.assertIn("Attempt 41 · Windows code 32", summary)
        self.assertNotIn(str(self.root), summary)

    def test_file_access_denied_and_other_errors_do_not_retry_or_rename(self):
        for code in (5, 2, -1):
            with patch.object(guard, "exclusive_error", return_value=code), \
                    patch.object(install_check.time, "sleep") as sleep, self.assertRaises(PermissionError):
                self.swap()
            sleep.assert_not_called()
            self.intact()

    @unittest.skipUnless(os.name == "nt", "Windows sharing")
    def test_real_second_reader_invalidates_previous_success(self):
        file = self.files["metadata"]
        with file.open("rb"):
            self.assertEqual(guard.exclusive_error(file), 32)
        self.assertEqual(guard.exclusive_error(file), 0)
        with file.open("rb"), patch.object(install_check.time, "sleep"), self.assertRaises(PermissionError):
            self.swap()
        self.intact()
        self.swap()
        self.assertEqual(upgrade.profile_digest(self.current), self.newer)
        self.assertEqual(upgrade.profile_digest(self.root / "previous-1"), self.earlier)
