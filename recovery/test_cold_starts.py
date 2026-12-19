"""Invented timelines only. No power cycling, hardware, firmware or user data."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest

from librarian import catalog
from . import assessment, cold_starts


def example(model="bass"):
    case = dict(assessment.template(model, model + "-1"), revision="fictional")
    case["identity"] = dict.fromkeys(case["identity"], "ref:receipt")
    case["independence"]["original_boards"] = "ref:receipt"
    for i, boot in enumerate(case["cold_starts"], 1):
        ref = f"ref:report-{i}"
        boot.update(report=ref, slots=["match"] * 8, checks=dict.fromkeys(boot["checks"], ref))
    data = cold_starts.template(case)
    data["timeline"] = "ref:synthetic"
    for start, t in zip(data["starts"], (0, 600000)):
        start.update(main=dict(off_ms=t, on_ms=t + 1000),
                     panel=dict(off_ms=t + 25, on_ms=t + 1020),
                     checked_ms=t + 480000)
    return case, data


class ColdStarts(unittest.TestCase):
    def test_two_distinct_reports_and_shared_timeline(self):
        for model in assessment.MODELS:
            case, data = example(model)
            original = deepcopy((case, data))
            result = cold_starts.review(case, data)
            self.assertEqual(result, dict(scope="two_starts_only", status="manual_review",
                                          gaps=[], failures=[], physical_restore="unverified",
                                          whole_instrument="unverified"))
            self.assertEqual(original, (case, data))
            # A supporting timeline cannot fill in missing exports or repair evidence.
            self.assertIn("flash.main", assessment.assess(case, strict=True)["gaps"])

    def test_labels_or_reset_flags_are_insufficient(self):
        case, _ = example("keys")
        data = cold_starts.template(case)
        data["starts"][0]["panel"] = "reset_only"
        result = cold_starts.review(case, data)
        self.assertEqual(result["status"], "gaps")
        for key in ("timeline", "start1.panel.power_history", "start2.main.power_history"):
            self.assertIn(key, result["gaps"])

    def test_warm_restart_and_unknowns_stay_distinct(self):
        case, data = example()
        data["starts"][1].update(main="warm_reset", panel=None)
        result = cold_starts.review(case, data)
        self.assertEqual(result["status"], "conflicts")
        self.assertEqual(result["failures"], ["start2.main.warm_reset"])
        self.assertEqual(result["gaps"], ["start2.panel.power_history"])

    def test_reset_without_overlapping_off_intervals(self):
        case, data = example()
        data["starts"][0]["panel"].update(off_ms=1001)
        self.assertEqual(cold_starts.review(case, data)["failures"], ["start1.on_ms.out_of_order"])

    def test_coarse_resolution_is_inconclusive(self):
        case, data = example()
        data["starts"][0]["panel"]["off_ms"] = 1000
        data["starts"][1]["main"]["on_ms"] = None
        result = cold_starts.review(case, data)
        self.assertEqual(result["status"], "gaps")
        self.assertEqual(result["gaps"], ["start1.on_ms.order_unresolved", "start2.main.on_ms"])

    def test_relabelled_first_start_cannot_count_twice(self):
        case, data = example()
        data["starts"][1] = dict(data["starts"][0], report="ref:report-2")
        self.assertIn("start2.off_ms.out_of_order", cold_starts.review(case, data)["failures"])

    def test_missing_observation_cannot_hide_an_order_conflict(self):
        case, data = example()
        data["starts"][0]["checked_ms"] = None
        data["starts"][1]["panel"]["off_ms"] = 1002
        result = cold_starts.review(case, data)
        self.assertIn("start2.off_ms.out_of_order", result["failures"])
        self.assertIn("start1.checked_ms", result["gaps"])

    def test_timing_alone_does_not_clear_slot_or_identity_conflicts(self):
        case, data = example("keys")
        case["cold_starts"][1]["slots"][4] = "changed"
        case["cold_starts"][0]["checks"]["chords_flux_motion_delay"] = None
        case["independence"]["original_boards"] = False
        result = cold_starts.review(case, data)
        self.assertEqual(result["failures"], ["independence.original_boards", "start2.slot5"])
        self.assertIn("start1.chords_flux_motion_delay", result["gaps"])

    def test_mismatched_unit_revision_report_or_clock(self):
        case, data = example()
        for key, value in (("model", "keys"), ("unit", "bass-2"), ("revision", "different"),
                           ("timeline", "file://private"), ("starts", []), ("anything", 3)):
            with self.subTest(field=key), self.assertRaises(ValueError):
                cold_starts.review(case, dict(data, **{key: value}))
        data["starts"].reverse()
        with self.assertRaisesRegex(ValueError, "report"):
            cold_starts.review(case, data)

    def test_no_implicit_units_or_boolean_times(self):
        case, data = example()
        for invalid in (True, False, -1, 5.5, "10", {}):
            data["starts"][0]["main"]["off_ms"] = invalid
            with self.subTest(value=invalid), self.assertRaises(ValueError):
                cold_starts.review(case, data)
        data["starts"][0]["main"] = {"seconds": 3}
        with self.assertRaises(ValueError):
            cold_starts.review(case, data)

    def test_cli_outcomes_and_duplicate_keys(self):
        case, data = example()
        with tempfile.TemporaryDirectory() as root:
            case_file, record = Path(root, "case.json"), Path(root, "record.json")
            case_file.write_bytes(catalog.dumps(case))
            args = ["check", str(case_file), str(record)]
            with redirect_stdout(StringIO()) as output:
                self.assertEqual(cold_starts.main(["template", str(case_file)]), 0)
            record.write_text(output.getvalue(), encoding="utf-8")
            with redirect_stdout(StringIO()) as output:
                self.assertEqual(cold_starts.main(args), 1)
            self.assertEqual(json.loads(output.getvalue())["status"], "gaps")
            record.write_bytes(catalog.dumps(data))
            with redirect_stdout(StringIO()) as output:
                self.assertEqual(cold_starts.main(args), 0)
            self.assertNotIn("ref:synthetic", output.getvalue())
            record.write_bytes(b'{"starts":[],"starts":[]}')
            with redirect_stderr(StringIO()) as err:
                self.assertEqual(cold_starts.main(args), 2)
            self.assertIn("Duplicate", err.getvalue())
