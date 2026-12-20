"""Fictional digest declarations for two-controller Bass and Keys records."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest

from librarian import catalog
from . import byte_comparison as review
from .test_coverage_compare import examples, sources, span


def digest(offset, length, fill=1):
    return dict(offset=offset, length=length, sha256=sha256(bytes([fill]) * length).hexdigest())


def reported(inputs, panel=None):
    declaration = review.template(*inputs)
    declaration["main"] = [digest(0, inputs[-1]["main"]["ordinary_bytes"])]
    declaration["panel"] = panel if panel is not None else [digest(128, 8064), digest(0, 128)]
    return (*inputs, declaration)


class ByteComparison(unittest.TestCase):
    def test_complete_reports_comparing_only_declarations(self):
        for model in ("bass", "keys"):
            a, b = map(reported, examples(model))
            b[-1]["panel"].reverse()
            original = deepcopy((a, b))
            result = review.compare(a, b)
            self.assertEqual(original, (a, b))
            self.assertEqual(result["status"], "manual_review")
            for board in ("main", "panel"):
                row = result["reported_bytes"][board]
                self.assertEqual(row["reported_sha256"], "match")
                self.assertEqual(row["matched_span_bytes"], a[-2][board]["ordinary_bytes"])
                self.assertEqual(row["uncompared_bytes"], 0)
            for key in ("bytes_equal", "whole_instrument", "independent_reads", "physical_restore"):
                self.assertEqual(result[key], "unverified")

    def test_identical_coverage_disputed_digest(self):
        for model in ("bass", "keys"):
            a, b = map(reported, examples(model))
            b[-1]["panel"][1] = digest(0, 128, fill=2)
            result = review.compare(a, b)
            row = result["reported_bytes"]["panel"]
            self.assertEqual(result["status"], "conflicts")
            self.assertEqual(result["failures"], ["panel.reported_digest_disagreement"])
            self.assertTrue(row["coverage_equal"])
            self.assertEqual(row["reported_sha256"], "different")
            self.assertEqual((row["matched_span_bytes"], row["disputed_span_bytes"]), (8064, 128))
            self.assertEqual(row["first_disputed"], [dict(offset=0, length=128)])
            self.assertEqual(result["comparison"]["panel"]["changed_bytes"], 0)

    def test_digest_cannot_be_split_or_assumed(self):
        a, b = examples()
        for rows, missing, count in (([digest(0, 8192)], 8192, 1), ([], 8192, 0),
                                     ([digest(0, 128)], 8064, 0)):
            result = review.compare(reported(a), reported(b, rows))
            row = result["reported_bytes"]["panel"]
            self.assertEqual(result["status"], "gaps")
            self.assertEqual(row["reported_sha256"], "incomplete")
            self.assertEqual((row["uncompared_bytes"], row["only_b_ranges"]), (missing, count))
            self.assertEqual(row["matched_span_bytes"], 8192 - missing)

    def test_different_coverage_and_prior_failures_persist(self):
        a, b = examples()
        b[-1]["panel"]["ranges"] = [span(128, 8064), span(0, 128, "substituted")]
        result = review.compare(reported(a), reported(b, [digest(128, 8064)]))
        self.assertIn("b.panel.coverage.substituted", result["failures"])
        self.assertIn("panel.uncompared_bytes", result["gaps"])
        self.assertFalse(result["reported_bytes"]["panel"]["coverage_equal"])
        self.assertEqual(result["reported_bytes"]["panel"]["matched_span_bytes"], 8064)

    def test_reject_digest_spanning_holes_and_unreadable_bytes(self):
        for middle in ([], [span(64, 1)], [span(64, 1, None)], [span(64, 1, "omitted")],
                       [span(64, 1, "substituted")]):
            a, b = examples()
            b[-1]["panel"]["ranges"] = [span(0, 64), span(65, 8127)] + middle
            if middle and middle[0]["state"] == "read":
                b[-1]["panel"]["ranges"].append(span(64, 1))
            with self.assertRaises(ValueError):
                review.compare(reported(a), reported(b))

    def test_reject_overlap_duplicate_outside_and_invalid_rows(self):
        a, b = examples()
        for rows in ([digest(0, 1), digest(0, 1)], [digest(2, 10), digest(0, 3)], [digest(8192, 1)],
                     [digest(0, 0)], [digest(-1, 1)], [digest(True, 1)], [dict(digest(0, 1), length=1.0)],
                     [dict(digest(0, 1), extra=1)], [dict(digest(0, 1), sha256="z" * 64)],
                     [dict(digest(0, 1), sha256=None)], "invalid"):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                review.compare(reported(a), reported(b, rows))

    def test_reject_stale_or_swapped_declarations(self):
        a, b = map(reported, examples())
        with self.assertRaises(ValueError):
            review.compare(a, (*b[:-1], a[-1]))
        b[-2]["panel"]["ranges"] = [span(0, 8192)]
        with self.assertRaises(ValueError):
            review.compare(a, b)

    def test_missing_and_shared_report_or_unknown_view(self):
        a = reported(sources())
        same = review.compare(a, a)
        self.assertEqual(same["gaps"], ["pair.shared_report"])
        self.assertEqual(same["status"], "gaps")
        blank = review.compare(a, reported(sources(ref=None)))
        self.assertEqual(blank["reported_bytes"], dict(main=None, panel=None))
        b = sources(ref="ref:second")
        b[-1]["panel"]["view"] = None
        with self.assertRaises(ValueError):
            review.compare(a, reported(b))
        self.assertIsNone(review.compare(a, reported(b, []))["reported_bytes"]["panel"])

    def test_bounded_preview(self):
        a, b = examples()
        result = review.compare(reported(a, [digest(i, 1) for i in range(30)]),
                                reported(b, [digest(i, 1, 2) for i in range(30)]))
        row = result["reported_bytes"]["panel"]
        self.assertEqual(row["disputed_ranges"], 30)
        self.assertEqual(len(row["first_disputed"]), 16)
        self.assertEqual(result["status"], "conflicts")
        self.assertEqual(row["uncompared_bytes"], 8162)

    def test_cli_private_template_redacted_result_and_error(self):
        with tempfile.TemporaryDirectory() as root:
            argv = ["compare"]
            for side, inputs in zip(("--a", "--b"), examples()):
                paths = []
                for index, obj in enumerate(reported(inputs)):
                    path = Path(root) / f"private-{side}-{index}.json"
                    path.write_bytes(catalog.dumps(obj))
                    paths.append(str(path))
                out = StringIO()
                with redirect_stdout(out):
                    self.assertEqual(review.main(["template", *paths[:-1]]), 0)
                self.assertEqual(json.loads(out.getvalue()), review.template(*inputs))
                argv.extend([side, *paths])
            out = StringIO()
            with redirect_stdout(out):
                self.assertEqual(review.main(argv), 0)
            for private in (root, "ref:second", digest(0, 128)["sha256"], inputs[-1]["panel"]["board_alias"]):
                self.assertNotIn(private, out.getvalue())
            path.write_bytes(catalog.dumps(review.template(*inputs)))
            with redirect_stdout(StringIO()):
                self.assertEqual(review.main(argv), 1)
            path.write_bytes(b'{"private": 1, "private": 2}')
            err = StringIO()
            with redirect_stderr(err):
                self.assertEqual(review.main(argv), 2)
            self.assertNotIn("private", err.getvalue())


if __name__ == "__main__":
    unittest.main()
