"""Fictional reports only. No firmware, devices or network."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from librarian import catalog
from . import collections_review, range_sources
from .test_acquisitions import note
from .test_byte_comparison import digest, reported, sources
from .test_collections_review import session


class RangeSources(unittest.TestCase):
    def test_agreeing_copies_cannot_count_as_two_distinct_acquisitions(self):
        for model in ("bass", "keys"):
            a, b, c, target = [session(i, model) for i in range(4)]
            b[-1]["panel"] = deepcopy(a[-1]["panel"])
            two = range_sources.compare([a, b, target])["range_sources"]
            self.assertEqual(two["panel"]["support_bytes"]["one_distinct_match"], 8192)
            self.assertEqual(two["panel"]["ranges"][0]["support"]["witness"], [1])
            b[-1]["panel"]["entities"][-1] = "ref:another-export"
            derived = range_sources.compare([a, b, target])["range_sources"]["panel"]
            self.assertEqual(derived["support_bytes"]["one_distinct_match"], 8192)
            self.assertEqual(two["main"]["support_bytes"]["multiple_distinct_matches"],
                             two["main"]["agreement_bytes"])
            three = range_sources.compare([a, b, c, target])["range_sources"]["panel"]
            self.assertEqual(three["support_bytes"]["multiple_distinct_matches"], 8192)
            self.assertEqual(three["ranges"][0]["support"]["witness"], [1, 3])
            self.assertEqual(sum(three["support_bytes"].values()), 8192)

    def test_missing_history_shared_inputs_and_partial_overlaps(self):
        a, b, target = [session(i) for i in range(3)]
        a[-1]["panel"] = deepcopy(target[-1]["panel"])
        b[-1]["panel"].update(entities=None, complete=False)
        panel = range_sources.compare([a, b, target])["range_sources"]["panel"]
        self.assertEqual(panel["support_bytes"]["reused_or_unknown"], 8192)
        self.assertEqual(panel["ranges"][0]["support"]["unconfirmed"], [1, 2])
        short = session(5, panel=[digest(0, 64)])
        panel = range_sources.compare([short, target])["range_sources"]["panel"]
        self.assertEqual(panel["support_bytes"]["target_only"], 8192)
        self.assertEqual(panel["ranges"][0]["support"]["witness"], [])

    def test_matching_claims_keep_reuse_and_unknown_origins_separate(self):
        for model in ("bass", "keys"):
            a, b, c, d = [session(i, model) for i in range(4)]
            a[-1]["panel"] = deepcopy(d[-1]["panel"])
            b[-1]["panel"].update(entities=None, complete=False)
            inputs = [a, b, c, d]
            saved = deepcopy(inputs)
            result = range_sources.compare(inputs)
            self.assertEqual(saved, inputs)
            self.assertEqual(result["target"], 4)
            panel = result["range_sources"]["panel"]
            self.assertEqual(panel["source_groups"], dict(same_input=[1], unknown=[2], distinct_documented=[3]))
            self.assertEqual([r["agree"] for r in panel["ranges"]], [[1, 2, 3], [1, 2, 3]])
            self.assertEqual([r["unknown_provenance"] for r in panel["ranges"]], [[2], [2]])
            self.assertEqual(panel["unknown_provenance_bytes"], 8192)
            self.assertEqual(panel["agreement_bytes"], 8192)
            self.assertEqual(panel["uncompared_ranges"], [])
            self.assertEqual(panel["uncompared_bytes"] + panel["conflict_bytes"], 0)
            self.assertEqual(result["range_sources"]["main"]["agreement_bytes"],
                             131072 if model == "bass" else 262144)
            self.assertEqual(result["range_sources"]["main"]["source_groups"], dict(distinct_documented=[1, 2, 3]))
            self.assertEqual(result["status"], "gaps")
            self.assertEqual(result["independent_reads"], "unverified")
            self.assertEqual(result["physical_restore"], "unverified")

    def test_adjacent_and_enclosing_ranges_cannot_supply_a_missing_digest(self):
        a = session(1, panel=[digest(0, 64), digest(64, 64)])
        b = session(2, panel=[digest(0, 8192)])
        c = session(3, panel=[digest(64, 128)])
        result = range_sources.compare([a, b, c, session(4)])
        panel = result["range_sources"]["panel"]
        self.assertEqual(panel["target_unreported_bytes"], 0)
        first, second = panel["ranges"]
        self.assertEqual(first["agree"] + second["agree"] + first["disagree"] + second["disagree"], [])
        def spans(row):
            return [(r["session"], r["offset"], r["length"]) for r in row["overlap"]]
        self.assertEqual(spans(first), [(1, 0, 64), (1, 64, 64), (2, 0, 128), (3, 64, 64)])
        self.assertEqual(spans(second), [(2, 128, 8064), (3, 128, 64)])
        self.assertEqual(second["missing"], [1])
        self.assertEqual(panel["uncompared_bytes"], 8192)
        self.assertEqual(panel["uncompared_ranges"], [
            dict(offset=0, length=128, reason="no_exact_interval"),
            dict(offset=128, length=8064, reason="no_exact_interval")])

    def test_unresolved_identity_disagreement_and_target_gaps(self):
        a = note(reported(sources(ref=None)), "a")
        b = session(2, panel=[digest(0, 128, 2)])
        c = session(3, panel=[digest(0, 128)])
        result = range_sources.compare([a, b, session(1), c])
        self.assertEqual(result["status"], "conflicts")
        panel = result["range_sources"]["panel"]
        self.assertEqual(panel["target_unreported_bytes"], 8064)
        row, = panel["ranges"]
        self.assertEqual((row["agree"], row["disagree"], row["unresolved"]), ([3], [2], [1]))
        empty = range_sources.compare([b, c, session(4, panel=[])])
        self.assertEqual(empty["status"], "conflicts")
        self.assertEqual(empty["range_sources"]["panel"]["ranges"], [])
        self.assertEqual(empty["range_sources"]["panel"]["uncompared_ranges"],
                         [dict(offset=0, length=8192, reason="target_unreported")])

    def test_gap_map_counts_union_of_exact_sources_without_splitting_overlaps(self):
        # The first and second comparable ranges come from different sessions.
        # Preserve a mixed conflict and count unknown origins once per range.
        for model in ("bass", "keys"):
            first = session(1, model, [digest(64, 64), digest(128, 64), digest(256, 128)])
            second = session(2, model, [digest(256, 128, 2), digest(512, 64)])
            third = session(3, model, [digest(256, 128), digest(512, 64)])
            for report in (first, second, third):
                report[-1]["panel"].update(entities=None, complete=False)
            target = session(4, model, [digest(512, 64), digest(64, 128), digest(256, 128)])
            result = range_sources.compare([first, second, third, target])
            self.assertEqual(result["status"], "conflicts")
            board = result["range_sources"]["panel"]
            self.assertEqual(board["uncompared_ranges"], [
                dict(offset=0, length=64, reason="target_unreported"),
                dict(offset=64, length=128, reason="no_exact_interval"),
                dict(offset=192, length=64, reason="target_unreported"),
                dict(offset=384, length=128, reason="target_unreported"),
                dict(offset=576, length=7616, reason="target_unreported")])
            self.assertEqual(board["uncompared_bytes"], 8000)
            self.assertEqual(board["conflict_bytes"], 128)
            self.assertEqual(board["support_bytes"]["conflict"], 128)
            self.assertEqual(board["ranges"][1]["support"]["witness"], [])
            self.assertEqual(board["agreement_bytes"], 64)
            self.assertEqual(board["unknown_provenance_bytes"], 192)
            self.assertEqual([r["comparison"] for r in board["ranges"]],
                             ["no_exact_interval", "conflict", "agreement"])
            self.assertEqual([r["unknown_provenance"] for r in board["ranges"]], [[], [1, 2, 3], [2, 3]])
            self.assertEqual(board["ranges"][1]["disagree"], [2])
            self.assertEqual(board["ranges"][1]["agree"], [1, 3])

    def test_unknown_view_cannot_locate_gaps_and_unresolved_identity_is_separate(self):
        earlier = note(reported(sources(ref=None)), "first")
        result = range_sources.compare([earlier, session(2)])
        panel = result["range_sources"]["panel"]
        self.assertEqual(panel["uncompared_bytes"], 8192)
        self.assertEqual(panel["ranges"][0]["unresolved"], [1])
        self.assertEqual(panel["unknown_provenance_bytes"], 0)
        target = sources(ref="ref:last")
        target[-1]["panel"]["view"] = None
        result = range_sources.compare([session(1), note(reported(target, panel=[]), "last")])
        board = result["range_sources"]["panel"]
        for key in ("uncompared_ranges", "uncompared_bytes", "target_unreported_bytes"):
            self.assertIsNone(board[key])
        self.assertEqual(result["physical_restore"], "unverified")

    def test_cli_hides_private_inputs_and_rejects_changed_records(self):
        with TemporaryDirectory() as folder:
            args = []
            for number in (1, 2):
                base = Path(folder) / ("private-" + str(number))
                base.mkdir()
                args.extend(["--session", str(base)])
                for key, doc in zip(collections_review.FIELDS, session(number), strict=True):
                    (base / (key + ".json")).write_bytes(catalog.dumps(doc))
            out, err = StringIO(), StringIO()
            with redirect_stdout(out), redirect_stderr(err):
                self.assertEqual(range_sources.main(args), 0)
                (base / "digests.json").write_bytes(b'{"private":0,"private":1}')
                self.assertEqual(range_sources.main(args), 2)
            self.assertEqual(json.loads(out.getvalue())["target"], 2)
            for private in ("private", "ref:", str(folder), digest(0, 128)["sha256"]):
                self.assertNotIn(private, out.getvalue() + err.getvalue())


if __name__ == "__main__":
    unittest.main()
