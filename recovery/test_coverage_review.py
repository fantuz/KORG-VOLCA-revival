"""Synthetic readback declarations for two-controller service records."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
from pathlib import Path
import tempfile
import unittest

from librarian import catalog
from . import coverage_review as coverage
from .test_record_reconciliation import fixture


def span(offset, length, state="read"):
    return dict(offset=offset, length=length, state=state)


def declarations(sources):
    result = coverage.template(*sources)
    result["main"].update(view="user-boot-bytes", ranges=[span(0, result["main"]["ordinary_bytes"])])
    result["panel"].update(view="program-bytes", ranges=[span(128, 8064), span(0, 128)])
    return result


class ReadbackCoverage(unittest.TestCase):
    def test_sorted_or_unsorted_ranges_across_both_models(self):
        for model, size in (("bass", 131072), ("keys", 262144)):
            sources = fixture(model)
            report = declarations(sources)
            original = deepcopy(report)
            result = coverage.review(*sources, report)
            self.assertEqual(report, original)
            self.assertEqual(result["status"], "manual_review")
            self.assertEqual(result["coverage"]["main"]["read_bytes"], size)
            self.assertEqual(result["coverage"]["panel"]["read_bytes"], 8192)
            for field in ("physical_restore", "whole_instrument"):
                self.assertEqual(result[field], "unverified")

    def test_full_total_hides_omission_and_duplication(self):
        sources = fixture()
        report = declarations(sources)
        report["panel"]["ranges"] = [span(0, 8064), span(0, 128)]
        result = coverage.review(*sources, report)
        self.assertEqual(result["failures"], ["panel.coverage.overlap"])
        self.assertEqual(result["gaps"], ["panel.coverage.unlisted"])
        counts = result["coverage"]["panel"]
        self.assertEqual((counts["overlap_bytes"], counts["unlisted_bytes"], counts["read_bytes"]),
                         (128, 128, 7936))

    def test_nested_ranges_and_contact_at_boundaries(self):
        sources = fixture()
        report = declarations(sources)
        report["panel"]["ranges"] = [span(0, 8192), span(0, 80), span(20, 5), span(80, 20)]
        result = coverage.review(*sources, report)
        self.assertEqual(result["coverage"]["panel"]["overlap_bytes"], 100)
        self.assertEqual(result["coverage"]["panel"]["read_bytes"], 8092)
        self.assertEqual(result["gaps"], [])

    def test_declared_nonreads_and_outside_profile(self):
        sources = fixture("keys")
        report = declarations(sources)
        report["panel"]["ranges"] = [span(0, 4, "substituted"), span(4, 5, "omitted"),
                                     span(9, 8183, None), span(8192, 1)]
        result = coverage.review(*sources, report)
        self.assertCountEqual(result["failures"], ["panel.coverage." + reason
                              for reason in ("substituted", "omitted", "outside_profile")])
        self.assertEqual(result["gaps"], ["panel.coverage.unknown"])
        self.assertEqual(result["coverage"]["panel"]["read_bytes"], 0)

    def test_no_profile_inference_from_an_unknown_or_conflicting_view(self):
        sources = fixture()
        blank = coverage.template(*sources)
        self.assertEqual(coverage.review(*sources, blank)["status"], "gaps")
        report = declarations(sources)
        report["main"]["view"] = "program-bytes"
        report["panel"]["ranges"] = None
        result = coverage.review(*sources, report)
        self.assertIsNone(result["coverage"]["main"])
        self.assertEqual(result["failures"], ["main.coverage.wrong_view"])
        self.assertEqual(result["coverage"]["panel"]["unlisted_bytes"], 8192)

    def test_existing_failures_cannot_be_cleared_by_a_full_range(self):
        sources = fixture()
        sources[-1]["observations"]["repair"]["panel"] = "other"
        report = declarations(sources)
        result = coverage.review(*sources, report)
        self.assertIn("panel.alias_disagreement.intake.repair", result["failures"])
        self.assertEqual(result["status"], "conflicts")

    def test_reject_stale_bindings(self):
        sources = fixture()
        for key, value in (("unit", "other"), ("report", "ref:other"), ("timeline", "different")):
            report = declarations(sources)
            report[key] = value
            with self.assertRaises(ValueError):
                coverage.review(*sources, report)
        for key, value in (("ordinary_bytes", 4096), ("board_alias", "changed")):
            report = declarations(sources)
            report["panel"][key] = value
            with self.assertRaises(ValueError):
                coverage.review(*sources, report)

    def test_reject_malformed_intervals(self):
        sources = fixture()
        report = declarations(sources)
        for row in (span(True, 3), span(-1, 5), span(0, 0), span(0, 1.0), span(0, 3, "copied"),
                    dict(span(0, 2), extra=1), [], None):
            report["main"]["ranges"] = [row]
            with self.assertRaises(ValueError):
                coverage.review(*sources, report)

    def test_private_cli_and_exit_codes(self):
        sources = fixture()
        report = declarations(sources)
        report["revision"] = "private.changed"
        with tempfile.TemporaryDirectory() as directory:
            paths = [Path(directory) / f"private-{i}.json" for i in range(6)]
            for path, source in zip(paths, (*sources, report)):
                path.write_bytes(catalog.dumps(source))
            for status in (2, 1, 0):
                out, err = StringIO(), StringIO()
                with redirect_stdout(out), redirect_stderr(err):
                    code = coverage.main(["check", *map(str, paths)])
                self.assertEqual(code, status)
                self.assertNotIn("private", out.getvalue() + err.getvalue())
                self.assertNotIn("p-1", out.getvalue())
                next_report = coverage.template(*sources) if status == 2 else declarations(sources)
                paths[-1].write_bytes(catalog.dumps(next_report))


if __name__ == "__main__":
    unittest.main()
