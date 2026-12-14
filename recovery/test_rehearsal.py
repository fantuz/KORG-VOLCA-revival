"""Exercise the shared browser codec via Node with generated musical data only."""

from contextlib import redirect_stderr, redirect_stdout
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import call, patch

from . import fm_slots, rehearsal, restore_page


class RehearsalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        saved = rehearsal._codec("backup")
        cls.data = saved["archive"].encode("utf-8")
        cls.pin = saved["pin"]

    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.archive = self.root / "rig.private.json"
        self.archive.write_bytes(self.data)
        self.out = self.root / "reopened"

    def test_all_trials_and_inventory_counts(self):
        # test_drill covers the expensive block comparisons separately.
        with patch.object(rehearsal.drill, "run", side_effect=lambda model: model) as drill:
            report = rehearsal.demo()
        self.assertEqual(drill.call_args_list, [call("bass"), call("keys")])
        self.assertEqual(report["virtual_restore"], "matched")
        self.assertEqual(report["physical_restore"], "unverified")
        self.assertEqual(report["units"], 7)
        self.assertEqual(report["patterns"], 58)
        self.assertEqual(report["working_sequences"], 7)
        self.assertEqual(report["fm_programs"], 32)
        self.assertEqual(report["studio_scenes"], 8)
        trials = report["trials"]
        self.assertEqual(trials["corrupt"], "digest mismatch")
        self.assertEqual(trials["exact"]["changes"], [])
        self.assertEqual(trials["swapped"]["wrong_or_missing_voices"], [1, 16])
        self.assertEqual(trials["missing"]["wrong_or_missing_voices"], [1])
        self.assertEqual(trials["bank"]["wrong_or_missing_voices"], list(range(1, 17)))
        self.assertEqual(trials["relinked"]["wrong_or_missing_voices"], [])
        self.assertIn("Original FM · patterns 1, 16", trials["relinked"]["changes"])
        for fault, changes in {
            "edit": ["Keys · working sequence"],
            "config": ["Bass · settings"],
            "pair": ["Monotribe A · patterns 1", "Monotribe B · patterns 1"],
            "release": ["Original FM · firmware identity"],
            "beat": ["Beats · patterns 8"],
            "kick": ["Kick · patterns 16"],
            "studio": ["Studio project"],
        }.items():
            with self.subTest(fault=fault):
                self.assertEqual(trials[fault]["changes"], changes)
                self.assertEqual(trials[fault]["wrong_or_missing_voices"], [])

    def test_published_page_reuses_the_codecs(self):
        self.assertEqual(restore_page.TARGET.read_text(encoding="utf8"), restore_page.page())
        self.assertEqual(restore_page.REFS.read_text(encoding="utf8"), restore_page.reference_script())

    def test_renumbering_does_not_change_phrase_identity(self):
        data = rehearsal._codec("demo")["trials"]["relinked"]
        first, last = (data[key]["sequences"][0] for key in ("before", "after"))
        self.assertEqual((first["program"], last["program"]), (1, 32))
        self.assertEqual(first["sha256"], last["sha256"])

    def test_browser_rejects_escaped_duplicate_keys_in_the_project(self):
        project = json.loads(self.data)["studio"]
        changed = project.replace('"artist":', r'"\u0061rtist":"ignored","artist":', 1)
        with self.assertRaisesRegex(ValueError, "Duplicate key"):
            rehearsal._codec("backup", studio=changed)

    def test_project_bytes_including_samples_and_metadata(self):
        # Preserve the original spelling, whitespace, BOM and line endings.
        data = subprocess.check_output(
            ["node", "-e", "require('./workstation/project.js');"
             "process.stdout.write(JSON.stringify(Score.prism()))"],
            cwd=rehearsal.ROOT.parent)
        score = json.loads(data)
        self.assertEqual(sum("sample" in part for part in score["mix"]), 3)
        score["meta"]["artist"] = "Clé 雨"
        raw = ("\ufeff" + json.dumps(score, ensure_ascii=False) + "\r\n").encode("utf-8")
        project = self.root / "performance.volca.json"
        project.write_bytes(raw)
        folder = self.root / "copy"
        backup = rehearsal.backup(folder, project)
        archive = folder / "rig.private.json"
        self.assertEqual(sha256(archive.read_bytes()).hexdigest(), backup["sha256"])
        self.assertTrue(backup["keep_digest_separate"])
        self.assertNotIn(backup["sha256"].encode(), archive.read_bytes())
        report = rehearsal.restore(archive, backup["sha256"].upper(), self.out)
        self.assertEqual(report["project_sha256"], sha256(raw).hexdigest())
        self.assertTrue((self.out / "restored.volca.json").read_bytes() == raw)
        self.assertEqual(report["physical_restore"], "unverified")
        self.assertEqual(report["readback"], "matched")

    def test_fm_metadata_interoperability_and_unit_readback(self):
        baseline = json.loads(self.data)
        report = rehearsal.restore(self.archive, self.pin, self.out)
        self.assertEqual(report["units"], 7)
        self.assertEqual(report["files"], len(list(self.out.iterdir())))
        for alias, count in (("bass", 8), ("keys", 8), ("beats", 8), ("kick", 16),
                             ("fm", 16), ("monotribe-a", 1), ("monotribe-b", 1)):
            unit = json.loads((self.out / (alias + ".private.json")).read_bytes())
            self.assertEqual(unit, baseline["units"][alias])
            self.assertEqual(len(unit["patterns"]), count)
            self.assertNotEqual(unit["live"], unit["patterns"][0])
        after = json.loads((self.out / "fm-after.case.json").read_bytes())
        before = rehearsal.inventory(baseline)
        self.assertTrue(fm_slots.compare(before, after)["ok"])
        self.assertEqual(after["programs"][31], fm_slots.digest(baseline["units"]["fm"]["programs"][31]))
        self.assertEqual(after["sequences"][15]["program"], 32)
        after["programs"].reverse()
        self.assertEqual(fm_slots.compare(before, after)["links"], list(range(1, 17)))

    def test_external_pin_checked_before_parsing_or_creating_output(self):
        self.archive.write_bytes(b"invalid JSON")
        with patch.object(rehearsal, "_codec") as codec:
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                rehearsal.restore(self.archive, self.pin, self.out)
            codec.assert_not_called()
        self.assertFalse(self.out.exists())

    def test_new_digest_cannot_override_references_or_schema(self):
        for fault in ("alias", "version", "transfer", "channel", "program", "live", "voice", "pattern"):
            state = json.loads(self.data)
            units = state["units"]
            fm = units["fm"]
            if fault == "alias":
                units["../other"] = units.pop("monotribe-b")
            elif fault == "version":
                units["keys"]["firmware"]["version"] = "99.99"
            elif fault == "transfer":
                fm["firmware"]["transfers"].reverse()
            elif fault == "channel":
                units["bass"]["config"]["channel"] = True
            elif fault == "program":
                fm["patterns"][0]["program"] = 0
            elif fault == "live":
                units["keys"]["live"]["motion"][0] = 128
            elif fault == "voice":
                fm["currentVoice"]["operators"].pop()
            elif fault == "pattern":
                units["kick"]["patterns"].pop()
            raw = json.dumps(state, separators=(",", ":"), ensure_ascii=False).encode()
            self.archive.write_bytes(raw)
            with self.subTest(fault=fault):
                with self.assertRaises(ValueError):
                    rehearsal.restore(self.archive, sha256(raw).hexdigest(), self.out)
                self.assertFalse(self.out.exists())

    def test_invalid_project_or_ambiguous_json_rejected(self):
        for data in (b'{}', b'{"name":"first","name":"second"}'):
            self.archive.write_bytes(data)
            with self.subTest(data=data):
                with self.assertRaises(ValueError):
                    rehearsal.backup(self.out, self.archive)
                self.assertFalse(self.out.exists())
        ambiguous = b'{"format":"wrong",' + self.data[1:]
        self.archive.write_bytes(ambiguous)
        with self.assertRaises(ValueError):
            rehearsal.restore(self.archive, sha256(ambiguous).hexdigest(), self.out)
        self.assertFalse(self.out.exists())

    def test_overwrite_refused_even_on_successful_comparison(self):
        self.out.mkdir()
        keep = self.out / "restored.volca.json"
        keep.write_bytes(b"original")
        with self.assertRaises(FileExistsError):
            rehearsal.backup(self.out)
        with self.assertRaises(FileExistsError):
            rehearsal.restore(self.archive, self.pin, self.out)
        self.assertEqual(list(self.out.iterdir()), [keep])
        self.assertEqual(keep.read_bytes(), b"original")

    def test_disagreement_between_node_and_python_blocks_all_outputs(self):
        result = rehearsal._codec("restore", archive=self.data.decode(), pin=self.pin)
        result["after"]["programs"].reverse()
        with patch.object(rehearsal, "_codec", return_value=result):
            with self.assertRaisesRegex(ValueError, "FM inventory"):
                rehearsal.restore(self.archive, self.pin, self.out)
        self.assertFalse(self.out.exists())

    def test_cli_never_reports_success_on_a_wrong_pin(self):
        with redirect_stdout(StringIO()) as output, redirect_stderr(StringIO()) as error:
            code = rehearsal.main(["restore", str(self.archive), "0" * 64, str(self.out)])
        self.assertEqual(code, 2)
        self.assertEqual(output.getvalue(), "")
        self.assertIn("SHA-256", error.getvalue())
        self.assertFalse(self.out.exists())
