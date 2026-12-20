"""Fictional Bass and Keys declarations. No devices, firmware or network."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest

from librarian import catalog
from . import coverage_compare as pair
from .test_coverage_review import fixture, declarations, span


def sources(model="bass", ref="ref:first"):
    case, boards, timeline, history, record = fixture(model)
    case["independence"]["readback_before_start"] = ref
    for name in ("main_readback", "panel_readback"):
        history["events"][name]["report"] = ref
    record["observations"]["readback"]["report"] = ref
    inputs = case, boards, timeline, history, record
    return (*inputs, declarations(inputs))


def examples(model="bass"):
    return sources(model), sources(model, "ref:second")


class CoverageComparison(unittest.TestCase):
    def test_same_counts_with_shifted_panel_gap(self):
        for model in ("bass", "keys"):
            a, b = examples(model)
            a[-1]["panel"]["ranges"] = [span(0, 8064)]
            b[-1]["panel"]["ranges"] = [span(128, 8064)]
            original = deepcopy((a, b))
            result = pair.compare(a, b)
            self.assertEqual(original, (a, b))
            self.assertEqual(result["status"], "gaps")
            self.assertEqual(result["gaps"], ["a.panel.coverage.unlisted", "b.panel.coverage.unlisted"])
            self.assertEqual(result["comparison"]["main"]["changed_bytes"], 0)
            row = result["comparison"]["panel"]
            self.assertTrue(row["same_totals"])
            self.assertFalse(row["same_claims"])
            self.assertEqual(row["changed_bytes"], 256)
            self.assertEqual(row["read_in_both_bytes"], 7936)
            self.assertEqual(row["read_only_a_bytes"], 128)
            self.assertEqual(row["read_only_b_bytes"], 128)
            self.assertEqual(row["first_changes"], [
                dict(offset=0, length=128, a="read", b="unlisted"),
                dict(offset=8064, length=128, a="unlisted", b="read"),
            ])

    def test_splits_and_order_do_not_move_coverage(self):
        a, b = examples("keys")
        b[-1]["panel"]["ranges"].reverse()
        b[-1]["main"]["ranges"] = [span(32, 262112), span(0, 32)]
        result = pair.compare(a, b)
        self.assertEqual(result["status"], "manual_review")
        self.assertEqual(result["references"], "distinct_references")
        self.assertTrue(result["comparison"]["panel"]["same_claims"])
        row = result["comparison"]["main"]
        self.assertFalse(row["same_claims"])
        self.assertEqual((row["boundaries_only_a"], row["boundaries_only_b"]), (0, 1))
        self.assertEqual((row["changed_bytes"], row["read_in_both_bytes"]), (0, 262144))
        for key in ("independent_reads", "bytes_equal", "physical_restore", "whole_instrument"):
            self.assertEqual(result[key], "unverified")

    def test_overlap_multiplicity_and_outside_claims_remain_conflicts(self):
        a, b = examples()
        a[-1]["panel"]["ranges"].append(span(0, 32))
        b[-1]["panel"]["ranges"].extend([span(0, 32), span(0, 32), span(8192, 1)])
        result = pair.compare(a, b)
        self.assertEqual(result["status"], "conflicts")
        self.assertIn("a.panel.coverage.overlap", result["failures"])
        self.assertIn("b.panel.coverage.outside_profile", result["failures"])
        row = result["comparison"]["panel"]
        self.assertFalse(row["same_claims"])
        self.assertEqual(row["changed_bytes"], 0)
        self.assertEqual(row["read_in_both_bytes"], 8160)

    def test_transition_coalescing_and_remaining_gaps(self):
        a, b = examples()
        b[-1]["panel"]["ranges"] = [span(0, 200, "substituted"), span(200, 1, "omitted"),
                                    span(201, 3, None), span(204, 1), span(205, 1, None)]
        result = pair.compare(a, b)
        row = result["comparison"]["panel"]
        self.assertEqual(row["changed_bytes"], 8191)
        self.assertEqual(row["read_only_a_bytes"], 8191)
        self.assertEqual(row["read_only_b_bytes"], 0)
        self.assertEqual(row["changed_spans"], 5)
        self.assertEqual([f["b"] for f in row["first_changes"]],
                         ["substituted", "omitted", "unknown", "unknown", "unlisted"])
        self.assertEqual(row["first_changes"][0]["length"], 200)
        self.assertIn("b.panel.coverage.unknown", result["gaps"])
        self.assertIn("b.panel.coverage.omitted", result["failures"])

    def test_preview_is_bounded_and_totals_are_complete(self):
        a, b = examples()
        b[-1]["panel"]["ranges"] = [span(i, 1) for i in range(0, 80, 2)]
        row = pair.compare(a, b)["comparison"]["panel"]
        self.assertEqual(len(row["first_changes"]), pair.PREVIEW)
        self.assertEqual(row["changed_spans"], 40)
        self.assertEqual(row["changed_bytes"], 8192 - 40)

    def test_unknown_views_and_disputed_aliases_suppress_only_affected_comparisons(self):
        for field, value in (("view", None), ("view", "other"), ("alias", "p-2"), ("alias", None)):
            a, b = examples()
            if field == "view":
                b[-1]["panel"]["view"] = value
            else:
                b[-2]["observations"]["readback"]["panel"] = value
                b[-1]["panel"]["board_alias"] = value
            result = pair.compare(a, b)
            self.assertIsNone(result["comparison"]["panel"])
            self.assertIsNotNone(result["comparison"]["main"])
            self.assertNotEqual(result["status"], "manual_review")

    def test_board_revision_change_and_prior_reconciliation_failure(self):
        a, b = examples()
        for stage in ("intake", "return"):
            b[1]["panel"][stage]["revision"] = "P-03"
        a[-2]["observations"]["repair"]["main"] = "m-2"
        result = pair.compare(a, b)
        self.assertEqual(result["comparison"], dict(main=None, panel=None))
        self.assertIn("pair.panel.revision_changed", result["failures"])
        self.assertIn("a.main.alias_disagreement.intake.repair", result["failures"])

    def test_matching_or_missing_report_labels_do_not_establish_independent_reads(self):
        a = sources()
        same = pair.compare(a, deepcopy(a))
        self.assertEqual(same["references"], "same_reference")
        self.assertEqual(same["gaps"], ["pair.shared_report"])
        self.assertEqual(same["status"], "gaps")
        blank = pair.compare(a, sources(ref=None))
        self.assertEqual(blank["references"], "unknown")
        self.assertEqual(blank["status"], "gaps")

    def test_reject_mixed_or_stale_documents(self):
        a, b = examples()
        with self.assertRaises(ValueError):
            pair.compare(a, sources("keys"))
        for field, value in (("revision", "different"), ("unit", "bass-2")):
            other = deepcopy(b)
            for item in other:
                item[field] = value
            with self.assertRaises(ValueError):
                pair.compare(a, other)
        b[-1]["report"] = "ref:stale"
        with self.assertRaises(ValueError):
            pair.compare(a, b)

    def test_private_cli_success_gap_and_invalid_json(self):
        a, b = examples()
        with tempfile.TemporaryDirectory() as tmp:
            files = [Path(tmp) / f"private-{i}.json" for i in range(12)]
            for path, item in zip(files, (*a, *b)):
                path.write_bytes(catalog.dumps(item))
            args = ["--a", *map(str, files[:6]), "--b", *map(str, files[6:])]
            for expected in (0, 1, 2):
                out, err = StringIO(), StringIO()
                with redirect_stderr(err), redirect_stdout(out):
                    self.assertEqual(pair.main(args), expected)
                for label in ("private", "p-1", "m-1", "bass-1", "ref:"):
                    self.assertNotIn(label, out.getvalue() + err.getvalue())
                if expected == 0:
                    self.assertEqual(json.loads(out.getvalue())["status"], "manual_review")
                    b[-1]["main"]["ranges"] = None
                    files[-1].write_bytes(catalog.dumps(b[-1]))
                else:
                    files[-1].write_text('{"private":1,"private":2}', encoding="utf-8")


if __name__ == "__main__":
    unittest.main()
