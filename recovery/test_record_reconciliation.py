"""Invented, internally inconsistent service documents. No device access."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest

from librarian import catalog
from . import record_reconciliation as records
from .test_board_records import fixture as board_fixture
from .test_service_history import fixture as history_fixture


def fixture(model="bass"):
    _, boards = board_fixture(model)
    case, timeline, history = history_fixture(model)
    record = records.template(case, boards, timeline, history)
    for row in record["observations"].values():
        row.update(main="m-1", panel="p-1")
    record["observations"]["readback"].update(
        main_bytes=131072 if model == "bass" else 262144, panel_bytes=8192)
    return case, boards, timeline, history, record


class Reconciliation(unittest.TestCase):
    def test_models_preserve_inputs_and_physical_limits(self):
        for model in ("bass", "keys"):
            sources = fixture(model)
            original = deepcopy(sources)
            result = records.review(*sources)
            self.assertEqual(original, sources)
            self.assertEqual(result["status"], "manual_review")
            self.assertEqual(set(result["order"].values()), {"ordered"})
            self.assertEqual(result["physical_restore"], "unverified")
            self.assertEqual(result["whole_instrument"], "unverified")

    def test_template_cannot_manufacture_continuity(self):
        *sources, _ = fixture()
        blank = records.template(*sources)
        result = records.review(*sources, blank)
        self.assertEqual(result["status"], "gaps")
        self.assertEqual(len(result["gaps"]), 12)
        self.assertIn("panel.repair.board_alias", result["gaps"])
        self.assertIn("main.readback.ordinary_bytes", result["gaps"])

    def test_intermediate_disagreement_even_when_endpoints_match(self):
        sources = fixture()
        rows = sources[-1]["observations"]
        rows["repair"]["panel"] = None
        rows["readback"]["panel"] = "p-2"
        result = records.review(*sources)
        self.assertEqual(result["status"], "conflicts")
        self.assertEqual(result["gaps"], ["panel.repair.board_alias"])
        self.assertEqual(result["failures"], ["panel.alias_disagreement.intake.readback"])

    def test_no_endpoints_sorted_json_and_unrelated_clock(self):
        case, boards, timeline, history, record = fixture()
        for stage in ("intake", "return"):
            boards["main"][stage]["board_alias"] = None
        history["events"]["main_readback"]["clock"] = "ref:other"
        record["observations"]["start1"]["main"] = "m-2"
        result = records.review(case, boards, timeline, history, json.loads(catalog.dumps(record)))
        self.assertIn("main.alias_disagreement.failed_sync.start1", result["failures"])
        self.assertIn("main_readback.unlinked_clock", result["gaps"])
        self.assertIn("main.intake.board_alias", result["gaps"])

    def test_cross_board_alias_and_wrong_profile_sizes(self):
        sources = fixture("keys")
        sources[-1]["observations"]["readback"].update(panel="m-1", main_bytes=524288, panel_bytes=0)
        failures = records.review(*sources)["failures"]
        self.assertIn("board_alias.shared_between_boards", failures)
        self.assertIn("main.readback.ordinary_bytes.profile_mismatch", failures)
        self.assertIn("panel.readback.ordinary_bytes.profile_mismatch", failures)

    def test_retain_both_reviews_deduplicate_shared_gaps(self):
        case, boards, timeline, history, record = fixture()
        case["identity"]["midi_mod"] = None
        boards["main"]["outcome"] = "replaced"
        case["cold_starts"][1]["slots"][6] = "changed"
        history["events"]["main_readback"].update(earliest_ms=1100, latest_ms=1200)
        result = records.review(case, boards, timeline, history, record)
        self.assertEqual(result["gaps"], ["identity.midi_mod"])
        self.assertCountEqual(result["failures"], ["main.replaced", "start2.slot7",
                                                   "main_readback_before_start_boundary"])

    def test_missing_or_negative_claim_stays_visible(self):
        for value, key in ((False, "failures"), (None, "gaps")):
            case, boards, timeline, history, record = fixture()
            case["independence"]["readback_before_start"] = value
            for board in ("main", "panel"):
                history["events"][board + "_readback"]["report"] = value
            record["observations"]["readback"]["report"] = value
            result = records.review(case, boards, timeline, history, record)
            self.assertEqual(result[key], ["independence.readback_before_start"])
            record["observations"]["readback"]["report"] = 0
            with self.assertRaises(ValueError):
                records.review(case, boards, timeline, history, record)

    def test_invalid_types_keys_and_stale_references(self):
        for key, value in (("report", "ref:other"), ("main", ""), ("panel", 0),
                           ("main_bytes", True), ("panel_bytes", -1), ("extra", "x")):
            *sources, record = fixture()
            record["observations"]["readback"][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                records.review(*sources, record)
        for key in ("unit", "model", "revision", "timeline", "format"):
            *sources, record = fixture()
            with self.assertRaises(ValueError):
                records.review(*sources, dict(record, **{key: "wrong"}))

    def test_cli_private_report_exit_codes_and_duplicate_keys(self):
        with tempfile.TemporaryDirectory() as folder:
            files = [Path(folder, name) for name in ("case", "boards", "timeline", "history", "record")]
            for path, obj in zip(files, fixture()):
                path.write_bytes(catalog.dumps(obj))
            args = ["check", *map(str, files)]
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(records.main(args), 0)
            for private in ("m-1", "p-1", "ref:", "bass-1"):
                self.assertNotIn(private, out.getvalue())
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(records.main(["template", *args[1:-1]]), 0)
            files[-1].write_text(out.getvalue(), encoding="utf8")
            with redirect_stdout(StringIO()):
                self.assertEqual(records.main(args), 1)
            files[-1].write_bytes(b'{"private":0,"private":1}')
            with redirect_stderr(StringIO()) as err:
                self.assertEqual(records.main(args), 2)
            self.assertNotIn("private", err.getvalue())
