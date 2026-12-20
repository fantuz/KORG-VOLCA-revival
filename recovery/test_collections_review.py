"""Synthetic acquisition collections. No instrument, image or network access."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from librarian import catalog
from . import acquisitions, collections_review as review
from .test_acquisitions import note
from .test_byte_comparison import digest, reported, sources


def session(number, model="bass", panel=None):
    return note(reported(sources(model, "ref:service-" + str(number)), panel), str(number))


class SessionReview(unittest.TestCase):
    def test_all_pairs_keep_both_independent_controller_histories(self):
        for model in ("bass", "keys"):
            sessions = [session(i, model) for i in range(4)]
            sessions[2][-1]["main"] = deepcopy(sessions[0][-1]["main"])
            sessions[3][-1]["main"] = deepcopy(sessions[0][-1]["main"])
            original = deepcopy(sessions)
            result = review.compare(sessions)
            self.assertEqual(original, sessions)
            self.assertEqual(result["shared_inputs"], dict(main=[[1, 3, 4]], panel=[]))
            self.assertEqual(result["pair_counts"], dict(conflicts=0, gaps=3, manual_review=3))
            self.assertEqual(result["status"], "gaps")
            for pair in result["pairs"]:
                a, b = pair["a"], pair["b"]
                self.assertEqual(pair, dict(a=a, b=b, **acquisitions.compare(sessions[a-1], sessions[b-1])))
                self.assertEqual(pair["source_history"]["panel"]["relation"], "distinct_documented")
            for name in ("physical_restore", "independent_reads", "bytes_equal", "whole_instrument"):
                self.assertEqual(result[name], "unverified")

    def test_overlapping_partial_histories_cannot_imply_an_unseen_link(self):
        a, b, c = map(session, range(3))
        for case, entities in ((a, ["ref:x"]), (b, ["ref:x", "ref:y"]), (c, ["ref:y", "ref:z"])):
            case[-1]["panel"].update(complete=False, entities=entities, capture=None)
        result = review.compare([a, b, c])
        self.assertEqual(result["shared_inputs"]["panel"], [])
        self.assertEqual([(p["a"], p["b"], p["source_history"]["panel"]["relation"])
                          for p in result["pairs"]],
                         [(1, 2, "shared_source"), (1, 3, "unknown"), (2, 3, "shared_source")])

    def test_conflicting_capture_and_reported_span_survive_incomplete_session(self):
        a, b = session(1), session(2)
        c = session(3, panel=[digest(0, 128, 2), digest(128, 8064)])
        b[-1]["main"].update(entities=None, complete=None)
        c[-1]["main"]["entities"] = list(a[-1]["main"]["entities"])
        result = review.compare([a, b, c])
        self.assertEqual(result["status"], "conflicts")
        self.assertEqual(result["missing_inputs"], dict(main=[2], panel=[]))
        self.assertEqual(result["shared_inputs"]["main"], [[1, 3]])
        self.assertEqual(result["pairs"][0]["source_history"]["main"]["relation"], "unknown")
        third = result["pairs"][1]
        self.assertIn("main.entity_capture_conflict", third["failures"])
        self.assertIn("panel.reported_digest_disagreement", third["failures"])
        self.assertEqual(third["reported_bytes"]["panel"]["disputed_span_bytes"], 128)

    def test_bad_records_stop_the_entire_collection(self):
        a, b, c = map(session, range(3))
        c[-2]["panel"][0] = digest(128, 8064, 7)
        for invalid in ([], [a], [a]*17, [a, b, c], [a, b, session(3, "keys")], [a, b, b[:-1]]):
            with self.assertRaises(ValueError):
                review.compare(invalid)

    def test_private_cli_suppresses_labels_paths_digests_and_partial_results(self):
        def run(argv, expected):
            out, err = StringIO(), StringIO()
            with redirect_stdout(out), redirect_stderr(err):
                self.assertEqual(review.main(argv), expected)
            for token in ("private", "ref:", str(root), digest(0, 128)["sha256"]):
                self.assertNotIn(token, out.getvalue() + err.getvalue())
            return out.getvalue()

        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            argv = []
            for i in range(3):
                folder = root / ("private-" + str(i))
                folder.mkdir()
                argv.extend(("--session", str(folder)))
                for name, doc in zip(review.FIELDS, session(i), strict=True):
                    (folder / (name + ".json")).write_bytes(catalog.dumps(doc))
            self.assertEqual(json.loads(run(argv, 0))["pair_counts"]["manual_review"], 3)
            self.assertEqual(json.loads(run(argv + argv[:2], 1))["shared_inputs"]["main"], [[1, 4]])
            (folder / "acquisition.json").write_bytes(b'{"private":1,"private":2}')
            self.assertEqual(run(argv, 2), "")


if __name__ == "__main__":
    unittest.main()
