"""Invented service records. No device, service session or user files."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest

from librarian import catalog
from . import service_history
from .test_cold_starts import example


def fixture(model="bass"):
    case, timeline = example(model)
    for field in ("failed_sync", "repair_without_updater", "readback_before_start"):
        case["independence"][field] = "ref:" + field
    history = service_history.template(case, timeline)
    for name, t in (("failed_sync", 0), ("repair", 100), ("main_readback", 700),
                    ("panel_readback", 400)):
        history["events"][name].update(clock=timeline["timeline"], earliest_ms=t, latest_ms=t + 20)
    return case, timeline, history


class ServiceHistory(unittest.TestCase):
    def test_both_models_separate_readbacks_and_no_mutation(self):
        for model in ("keys", "bass"):
            case, timeline, history = fixture(model)
            before = deepcopy((case, timeline, history))
            result = service_history.review(case, timeline, history)
            self.assertEqual((case, timeline, history), before)
            self.assertEqual(result["status"], "manual_review")
            self.assertEqual(len(result["order"]), 9)
            self.assertEqual(set(result["order"].values()), {"ordered"})
            self.assertEqual(result["physical_restore"], "unverified")
            self.assertEqual(result["whole_instrument"], "unverified")

    def test_partial_template_preserves_missing_claims(self):
        case, timeline = example()
        history = service_history.template(case, timeline)
        result = service_history.review(case, timeline, history)
        self.assertEqual(result["status"], "gaps")
        self.assertEqual(result["gaps"].count("independence.readback_before_start"), 1)
        self.assertIn("independence.failed_sync", result["gaps"])
        self.assertIn("main_readback.clock", result["gaps"])
        self.assertEqual(set(result["order"].values()), {"unlinked"})

    def test_unlinked_clocks_cannot_establish_a_reversal_against_starts(self):
        case, timeline, history = fixture()
        history["events"]["main_readback"].update(clock="ref:other", earliest_ms=1500, latest_ms=1600)
        result = service_history.review(case, timeline, history)
        self.assertEqual(result["status"], "gaps")
        self.assertEqual(result["gaps"], ["main_readback.unlinked_clock"])
        self.assertEqual(result["order"]["main_readback_before_start_boundary"], "unlinked")

    def test_unlinked_log_can_contradict_itself(self):
        case, timeline, history = fixture()
        for key in ("repair", "failed_sync"):
            history["events"][key]["clock"] = "ref:other"
        history["events"]["repair"].update(earliest_ms=0, latest_ms=0)
        history["events"]["failed_sync"]["earliest_ms"] = 10
        result = service_history.review(case, timeline, history)
        self.assertEqual(result["failures"], ["failed_sync_before_repair"])
        self.assertIn("repair.unlinked_clock", result["gaps"])

    def test_readback_overlap_or_tie_is_inconclusive(self):
        case, timeline, history = fixture()
        for lo, hi in ((990, 1010), (1000, 1000), (1000, 1005), (800, 1000)):
            history["events"]["main_readback"].update(earliest_ms=lo, latest_ms=hi)
            result = service_history.review(case, timeline, history)
            self.assertEqual(result["gaps"], ["main_readback_before_start_boundary"])
            self.assertEqual(result["status"], "gaps")

    def test_missing_bounds_and_intervening_report_do_not_hide_conflicts(self):
        case, timeline, history = fixture("keys")
        history["events"]["main_readback"].update(earliest_ms=1001, latest_ms=None)
        history["events"]["repair"].update(earliest_ms=None, latest_ms=None)
        history["events"]["failed_sync"].update(earliest_ms=500, latest_ms=520)
        result = service_history.review(case, timeline, history)
        self.assertEqual(result["status"], "conflicts")
        self.assertIn("failed_sync_before_panel_readback", result["failures"])
        self.assertIn("main_readback_before_start_boundary", result["failures"])
        self.assertIn("main_readback.latest_ms", result["gaps"])

    def test_later_boundary_can_still_contradict_prestart_claim(self):
        case, timeline, history = fixture()
        timeline["starts"][0].update(main=None, panel="reset_only", checked_ms=None)
        history["events"]["panel_readback"].update(earliest_ms=600001, latest_ms=600002)
        result = service_history.review(case, timeline, history)
        self.assertIn("panel_readback_before_start_boundary", result["failures"])
        self.assertIn("start1.panel.power_history", result["gaps"])

    def test_no_power_return_times(self):
        case, timeline, history = fixture()
        for start in timeline["starts"]:
            start.update(main=None, panel=None, checked_ms=None)
        result = service_history.review(case, timeline, history)
        self.assertEqual(result["status"], "gaps")
        self.assertEqual(result["order"]["panel_readback_before_start_boundary"], "unresolved")

    def test_original_observations_still_bind(self):
        case, timeline, history = fixture()
        case["cold_starts"][1]["slots"][4] = "changed"
        case["independence"]["repair_without_updater"] = False
        history["events"]["repair"]["report"] = False
        timeline["starts"][0]["panel"] = "warm_reset"
        result = service_history.review(case, timeline, history)
        self.assertIn("start2.slot5", result["failures"])
        self.assertIn("start1.panel.warm_reset", result["failures"])
        self.assertIn("independence.repair_without_updater", result["failures"])

    def test_mismatched_labels_or_unknown_fields(self):
        case, timeline, history = fixture()
        for key, value in (("model", "keys"), ("unit", "bass-2"), ("revision", "other"),
                           ("timeline", None), ("starts", history["starts"][::-1]),
                           ("events", {}), ("extra", False)):
            with self.subTest(key=key), self.assertRaises(ValueError):
                service_history.review(case, timeline, dict(history, **{key: value}))
        history["events"]["panel_readback"]["report"] = "ref:other"
        with self.assertRaises(ValueError):
            service_history.review(case, timeline, history)

    def test_reject_invalid_clock_and_bounds(self):
        case, timeline, history = fixture()
        event = history["events"]["main_readback"]
        for key, value in (("clock", "file:///log"), ("clock", ""), ("earliest_ms", -1),
                           ("latest_ms", False), ("latest_ms", 100.5), ("latest_ms", 100),
                           ("latest_ms", "900")):
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                invalid = deepcopy(history)
                invalid["events"]["main_readback"] = dict(event, **{key: value})
                service_history.review(case, timeline, invalid)

    def test_cli_and_duplicate_keys(self):
        case, timeline, history = fixture()
        with tempfile.TemporaryDirectory() as folder:
            files = [Path(folder, name + ".json") for name in ("case", "timeline", "history")]
            for path, obj in zip(files, (case, timeline, history)):
                path.write_bytes(catalog.dumps(obj))
            args = ["check", *map(str, files)]
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(service_history.main(args), 0)
            self.assertNotIn("ref:", out.getvalue())
            self.assertEqual(json.loads(out.getvalue())["status"], "manual_review")
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(service_history.main(["template", *args[1:3]]), 0)
            files[-1].write_text(out.getvalue(), encoding="utf8")
            with redirect_stdout(StringIO()):
                self.assertEqual(service_history.main(args), 1)
            files[-1].write_bytes(b'{"events":{},"events":{}}')
            with redirect_stderr(StringIO()):
                self.assertEqual(service_history.main(args), 2)
