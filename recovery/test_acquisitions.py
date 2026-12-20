"""Invented acquisition histories attached to synthetic Bass and Keys declarations."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest

from librarian import catalog
from . import acquisitions as review
from .test_byte_comparison import digest, examples, reported, sources


def note(inputs, suffix):
    doc = review.template(*inputs)
    for key in ("main", "panel"):
        ref = "ref:" + key + "-" + suffix
        doc[key].update(capture=ref + "-visit", evidence=ref + "-entry",
                        entities=[ref + "-original", ref + "-copy"], complete=True)
    return (*inputs, doc)


def pair(model="bass"):
    a, b = examples(model)
    return note(reported(a), "a"), note(reported(b), "b")


class AcquisitionReview(unittest.TestCase):
    def test_distinct_documentation_remains_a_manual_question(self):
        for model in ("bass", "keys"):
            a, b = pair(model)
            a[-1]["main"]["entities"].pop()  # Directly reported, no copy.
            before = deepcopy((a, b))
            result = review.compare(a, b)
            self.assertEqual(before, (a, b))
            self.assertEqual(result["status"], "manual_review")
            for board in ("main", "panel"):
                self.assertEqual(result["source_history"][board]["relation"], "distinct_documented")
                self.assertEqual(result["reported_bytes"][board]["reported_sha256"], "match")
            for key in ("independent_reads", "physical_restore", "whole_instrument", "bytes_equal"):
                self.assertEqual(result[key], "unverified")

    def test_two_reports_one_input_and_an_independent_panel_history(self):
        a, b = pair("keys")
        b[-1]["main"] = deepcopy(a[-1]["main"])
        result = review.compare(a, b)
        self.assertEqual(result["references"], "distinct_references")
        self.assertEqual(result["status"], "gaps")
        self.assertEqual(result["source_history"]["main"]["relation"], "same_input")
        self.assertEqual(result["source_history"]["panel"]["relation"], "distinct_documented")

    def test_copies_and_different_exports_from_the_same_capture(self):
        a, b = pair()
        x, y = a[-1]["panel"], b[-1]["panel"]
        y["capture"] = x["capture"]
        for common in (0, 1, 2):
            y["entities"] = x["entities"][:common] + ["ref:new-copy"]
            row = review.compare(a, b)["source_history"]["panel"]
            self.assertEqual(row["relation"], "shared_source")
            self.assertEqual(row["common_entities"], common)
            self.assertFalse(row["same_input"])

    def test_gaps_cannot_be_filled_from_equal_digests_or_report_names(self):
        for key, unknown in (("complete", None), ("complete", False), ("evidence", None),
                             ("capture", None), ("entities", None)):
            a, b = pair()
            b[-1]["panel"][key] = unknown
            result = review.compare(a, b)
            self.assertEqual(result["status"], "gaps")
            self.assertEqual(result["source_history"]["panel"]["relation"], "unknown")
        a, b = pair()
        b[-1]["panel"]["evidence"] = a[-1]["panel"]["evidence"]
        self.assertIn("panel.acquisition.shared_evidence", review.compare(a, b)["gaps"])
        for ref in (None, "ref:first"):
            result = review.compare(a, note(reported(sources(ref=ref)), "other"))
            self.assertEqual(result["source_history"]["panel"]["relation"], "unknown")
            self.assertEqual(result["status"], "gaps")

    def test_documented_overlap_survives_partial_histories_without_reconstructing_missing_links(self):
        a, b = pair()
        b[-1]["panel"].update(complete=False, capture=None, entities=["ref:panel-a-copy", "ref:new"])
        result = review.compare(a, b)
        self.assertEqual(result["source_history"]["panel"]["relation"], "shared_source")
        self.assertIn("panel.acquisition.incomplete", result["gaps"])
        self.assertFalse(result["failures"])

    def test_repeated_report_label_cannot_be_a_second_evidence_reference(self):
        a, b = pair()
        b[-1]["main"]["evidence"] = b[-2]["report"]
        result = review.compare(a, b)
        self.assertIn("main.acquisition.ambiguous_reference", result["gaps"])
        self.assertEqual(result["source_history"]["main"]["relation"], "unknown")

    def test_reversed_partial_chains_conflict_without_guessing_their_origin(self):
        a, b = pair()
        b[-1]["panel"].update(complete=False, capture=None,
                             entities=list(reversed(a[-1]["panel"]["entities"])))
        result = review.compare(a, b)
        self.assertIn("panel.entity_history_conflict", result["failures"])
        self.assertEqual(result["source_history"]["panel"]["relation"], "shared_source")

    def test_revision_change_blocks_only_the_affected_history(self):
        a, b = examples()
        for stage in ("intake", "return"):
            b[1]["panel"][stage]["revision"] = "P-03"
        result = review.compare(note(reported(a), "a"), note(reported(b), "b"))
        self.assertEqual(result["source_history"]["panel"]["relation"], "unknown")
        self.assertEqual(result["source_history"]["main"]["relation"], "distinct_documented")
        self.assertIn("pair.panel.revision_changed", result["failures"])

    def test_conflicting_claims_for_the_same_entity_remain_visible(self):
        a, b = pair()
        b[-1]["main"]["entities"][-1] = a[-1]["main"]["entities"][-1]
        result = review.compare(a, b)
        self.assertEqual(result["status"], "conflicts")
        self.assertIn("main.entity_capture_conflict", result["failures"])
        self.assertIn("main.entity_history_conflict", result["failures"])
        self.assertEqual(result["source_history"]["main"]["relation"], "same_input")

    def test_underlying_disagreement_and_missing_digest_evidence_persist(self):
        a, b = examples()
        left = note(reported(a), "a")
        partial = review.compare(left, note(reported(b, []), "b"))
        self.assertIn("panel.uncompared_bytes", partial["gaps"])
        self.assertEqual(partial["source_history"]["panel"]["relation"], "unknown")
        result = review.compare(left, note(reported(b, [digest(0, 128, 2), digest(128, 8064)]), "b"))
        self.assertEqual(result["status"], "conflicts")
        self.assertEqual(result["source_history"]["panel"]["relation"], "distinct_documented")
        self.assertEqual(result["reported_bytes"]["panel"]["disputed_span_bytes"], 128)

    def test_stale_records_controller_swap_and_malformed_private_labels(self):
        a, b = pair()
        for bad in [(*b[:-1], a[-1]), (*b[:-1], dict(b[-1], panel=b[-1]["main"])), b[:-1]]:
            with self.assertRaises(ValueError):
                review.compare(a, bad)
        stale = deepcopy(b)
        stale[-2]["panel"].reverse()
        with self.assertRaises(ValueError):
            review.compare(a, stale)
        for key, value in (("complete", 1), ("evidence", "https://private"), ("capture", False),
                           ("entities", ["ref:a"] * 2), ("entities", ["ref:x", None]),
                           ("entities", []), ("entities", [f"ref:{i}" for i in range(65)]),
                           ("path", "private")):
            broken = deepcopy(b)
            broken[-1]["panel"][key] = value
            with self.assertRaises(ValueError):
                review.compare(a, broken)

    def test_private_cli_source_binding_and_redaction(self):
        with tempfile.TemporaryDirectory() as root:
            argv = ["compare"]
            for side, inputs in zip(("--a", "--b"), pair()):
                paths = []
                for i, obj in enumerate(inputs):
                    path = Path(root) / f"private-{side}-{i}.json"
                    path.write_bytes(catalog.dumps(obj))
                    paths.append(str(path))
                argv.extend([side, *paths])
                out = StringIO()
                with redirect_stdout(out):
                    self.assertEqual(review.main(["template", *paths[:-1]]), 0)
                blank = json.loads(out.getvalue())
                self.assertIsNone(blank["main"]["complete"])
            out = StringIO()
            with redirect_stdout(out):
                self.assertEqual(review.main(argv), 0)
            for value in (root, "ref:", blank["inputs_sha256"], digest(0, 128)["sha256"]):
                self.assertNotIn(value, out.getvalue())
            path.write_bytes(catalog.dumps(blank))
            with redirect_stdout(StringIO()):
                self.assertEqual(review.main(argv), 1)
            path.write_bytes(b'{"private":1,"private":2}')
            err = StringIO()
            with redirect_stderr(err):
                self.assertEqual(review.main(argv), 2)
            self.assertNotIn("private", err.getvalue())


if __name__ == "__main__":
    unittest.main()
