"""Generated acquisition descriptions only. Never open a physical device."""
from copy import deepcopy
from contextlib import redirect_stdout, redirect_stderr
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest

from librarian import catalog
from . import collections_review, range_sources, label_history
from .test_collections_review import session
from .test_byte_comparison import digest


def entry(i=1, board="main", previous=0, alias="new-main", evidence="ref:correction"):
    return dict(session=i, board=board, previous=previous, alias=alias, evidence=evidence)


def corrected(sessions, *events):
    ledger = label_history.template(sessions)
    ledger["events"] = list(events)
    return range_sources.compare(sessions, corrections=ledger)


class Labels(unittest.TestCase):
    def test_disappearing_and_returning_withdrawal(self):
        for model in ("bass", "keys"):
            for board in ("main", "panel"):
                sessions = [session(i, model) for i in range(1, 5)]
                other = "main" if board == "panel" else "panel"
                base = label_history.template(sessions)
                withdrawal = entry(1, board, alias=None, evidence="ref:private")
                early = dict(base, events=[withdrawal])
                middle = dict(base, events=[entry(2, other, alias=None)])
                late = dict(base, events=[entry(3, board, alias=None, evidence="ref:third"), withdrawal])
                original = deepcopy([early, middle, late])
                result = range_sources.compare(sessions, earlier=[early], previous=middle,
                                               corrections=late, review_numbers=[6, 7, 9])
                chain = result["history_chain"]
                self.assertEqual(chain["missing_intervals"], [[8, 8]])
                self.assertEqual(chain["returned_withdrawals"], [dict(last_seen=[1, 1], returned=[3, 2])])
                self.assertEqual([x["state"] for x in chain["transitions"]], ["diverged", "diverged"])
                self.assertEqual(result["status"], "conflicts")
                self.assertEqual(result["source_index"]["excluded"], {board: [1, 3], other: [2]})
                self.assertEqual(result["physical_restore"], "unverified")
                self.assertNotIn("ref:", json.dumps(result))
                self.assertEqual([early, middle, late], original)

    def test_clean_chain_and_missing_review_with_identical_endpoints(self):
        sessions = [session(i) for i in range(1, 4)]
        base = label_history.template(sessions)
        args = dict(previous=base, corrections=base, earlier=[base])
        result = range_sources.compare(sessions, **args)
        self.assertEqual(result["status"], range_sources.compare(sessions)["status"])
        self.assertIsNone(result["history_chain"]["review_numbers"])
        missing = range_sources.compare(sessions, **args, review_numbers=[1, 5, 6])
        self.assertEqual(missing["status"], "conflicts")
        self.assertEqual(missing["history_chain"]["missing_intervals"], [[2, 4]])
        for invalid in ([1, 2], [True, 2, 3], [1, 3, 2], [1, 2, 2], [0, 1, 2]):
            with self.assertRaises(ValueError):
                range_sources.compare(sessions, **args, review_numbers=invalid)
        with self.assertRaises(ValueError):
            range_sources.compare(sessions, earlier=[base]*31, previous=base, corrections=base)

    def test_middle_branch_exclusion_survives_matching_endpoints(self):
        rows = [session(i) for i in range(1, 4)]
        base = label_history.template(rows)
        middle = dict(base, events=[entry(1, "main", alias=None)])
        result = range_sources.compare(rows, earlier=[base], previous=middle, corrections=base)
        self.assertEqual(result["status"], "conflicts")
        self.assertEqual(result["source_index"]["excluded"]["main"], [1])
        self.assertEqual(result["range_sources"]["main"]["ranges"][0]["support"]["witness"], [2])
        self.assertEqual(result["history_chain"]["returned_withdrawals"], [])

    def test_revision_and_withdrawal_are_not_witnesses(self):
        for model in ("bass", "keys"):
            for board in ("main", "panel"):
                rows = [session(i, model) for i in range(1, 4)]
                original = deepcopy(rows)
                baseline = range_sources.compare(rows)
                self.assertEqual(baseline, corrected(rows))
                report = corrected(rows, entry(1, board), entry(1, board, 1, None, "ref:withdrawal"))
                self.assertEqual(report["status"], "gaps")
                self.assertEqual(report["pairs"], baseline["pairs"])
                self.assertEqual(report["source_index"]["excluded"][board], [1])
                span = report["range_sources"][board]["ranges"][0]
                self.assertEqual(span["support"]["witness"], [2])
                other = "panel" if board == "main" else "main"
                self.assertEqual(report["range_sources"][other], baseline["range_sources"][other])
                first, last = report["label_history"]["events"]
                self.assertEqual(first["after"], last["before"])
                self.assertEqual(last["previous"], 1)
                self.assertIsNone(last["after"])
                self.assertEqual(report["physical_restore"], "unverified")
                self.assertEqual(original, rows)
                for private in ["m-1", "p-1", "new-main", "ref:", rows[0][-2][board][0]["sha256"]]:
                    self.assertNotIn(private, json.dumps(report))

    def test_withdrawn_target_and_reused_capture(self):
        rows = [session(i) for i in range(4)]
        rows[1][-1]["panel"] = deepcopy(rows[0][-1]["panel"])
        report = corrected(rows, entry(1, "panel", alias=None), entry(4, evidence="ref:main"))
        self.assertEqual(report["source_index"]["excluded"], {"main": [4], "panel": [1, 2]})
        for row in report["range_sources"]["main"]["ranges"]:
            self.assertFalse(row["support"]["witness"])

    def test_cross_board_labels_and_earlier_disputes_survive(self):
        rows = [session(1), session(2, panel=[digest(0, 128, 9)]), session(3, panel=[])]
        report = corrected(rows, entry(alias="p-1"), entry(2, "panel", alias=None, evidence="ref:withdraw"))
        self.assertEqual(report["status"], "conflicts")
        self.assertEqual(len(report["label_history"]["cross_controller"]), 1)
        self.assertEqual(report["source_index"]["excluded"]["panel"], [1, 2, 3])
        self.assertTrue(report["range_sources"]["panel"]["disputes"])

    def test_reject_stale_wrong_or_ambiguous_events(self):
        rows = [session(1), session(2)]
        for bad in (entry(True), entry(0), entry(3), entry(board="both"), entry(alias="m-1"),
                    entry(previous=True), entry(previous=1), entry(alias=""), entry(alias="P"),
                    entry(evidence="public"), dict(entry(), extra=1)):
            with self.assertRaises(ValueError):
                corrected(rows, bad)
        for first, second in [(entry(), entry(alias="third", evidence="ref:fork")),
                              (entry(alias=None), entry(previous=1, evidence="ref:again")),
                              (entry(), entry(previous=1, alias="third"))]:
            with self.assertRaises(ValueError):
                corrected(rows, first, second)
        with self.assertRaises(ValueError):
            range_sources.compare(rows[::-1], corrections=label_history.template(rows))

    def test_corrections_cannot_reuse_other_sessions_private_references(self):
        rows = [session(i) for i in (1, 2, 3)]
        other = rows[1][-1]["panel"]
        for existing in (other["evidence"], other["capture"], *other["entities"],
                         rows[1][-2]["report"], rows[1][1]["panel"]["report"]):
            with self.assertRaises(ValueError):
                corrected(rows, entry(evidence=existing))

    def test_compare_histories_on_both_controllers(self):
        for model in ("bass", "keys"):
            rows = [session(i, model) for i in range(1, 4)]
            original = deepcopy(rows)
            ledger = label_history.template(rows)
            a = entry(alias="operator-a")
            b = entry(2, "panel", alias=None, evidence="ref:withdrawn")
            c = entry(1, previous=1, alias="operator-c", evidence="ref:third")
            old = dict(ledger, events=[a, b])
            for events, expected in [([a, b], "identical"), ([a, b, c], "extended"),
                                     ([b, a], "reordered"), ([], "omitted"),
                                     ([a], "omitted"), ([a, c], "diverged"),
                                     ([dict(a, alias="operator-d"), b], "diverged")]:
                report = range_sources.compare(rows, previous=old, corrections=dict(ledger, events=events))
                review = report["history_comparison"]
                self.assertEqual(review["state"], expected)
                self.assertEqual(review["previous"]["events"][1]["action"], "withdraw")
                self.assertEqual(review["common_prefix"], next(
                    (i for i, pair in enumerate(zip([a, b], events)) if pair[0] != pair[1]), min(2, len(events))))
                if expected not in ("identical", "extended"):
                    self.assertEqual(report["status"], "conflicts")
                self.assertEqual(report["source_index"]["excluded"], {"main": [1], "panel": [2]})
                self.assertEqual(report["pairs"], corrected(rows)["pairs"])
                self.assertEqual(report["physical_restore"], "unverified")
                for private in ("operator-", "ref:", "sessions_sha256", "m-1", "p-2"):
                    self.assertNotIn(private, json.dumps(report))
            self.assertEqual(rows, original)

    def test_combined_omissions_and_reordering_keep_both_exclusions(self):
        rows = [session(i) for i in range(1, 4)]
        ledger = label_history.template(rows)
        a, b = entry(), entry(2, "panel", alias=None, evidence="ref:panel")
        c = entry(3, alias=None, evidence="ref:target")
        d = entry(1, "panel", alias=None, evidence="ref:more")
        r = range_sources.compare(rows, previous=dict(ledger, events=[a, b, c]),
                                  corrections=dict(ledger, events=[b, a, d]))
        diff = r["history_comparison"]
        self.assertTrue(diff["reordered"])
        self.assertEqual((diff["removed"], diff["added"], diff["changed"]), ([3], [3], []))
        self.assertEqual(r["source_index"]["excluded"], {"main": [1, 3], "panel": [1, 2]})
        self.assertFalse(r["range_sources"]["main"]["ranges"][0]["support"]["witness"])

    def test_history_validation_precedes_comparison(self):
        rows = [session(1), session(2)]
        good = label_history.template(rows)
        for bad in (label_history.template(rows[::-1]), dict(good, events=[entry(previous=4)])):
            with self.assertRaises(ValueError):
                range_sources.compare(rows, previous=bad, corrections=good)
            with self.assertRaises(ValueError):
                range_sources.compare(rows, previous=good, corrections=bad)

    def test_private_cli_rejects_reordered_session_folders(self):
        with tempfile.TemporaryDirectory() as directory:
            args = []
            for i in (1, 2):
                path = Path(directory) / str(i)
                path.mkdir()
                for name, value in zip(collections_review.FIELDS, session(i)):
                    (path / (name + ".json")).write_bytes(catalog.dumps(value))
                args.extend(["--session", str(path)])
            out = StringIO()
            with redirect_stdout(out):
                self.assertEqual(range_sources.main([*args, "--correction-template"]), 0)
            ledger = json.loads(out.getvalue())
            ledger["events"] = [entry()]
            path = Path(directory) / "private.json"
            path.write_bytes(catalog.dumps(ledger))
            earlier = Path(directory) / "previous.json"
            earlier.write_bytes(catalog.dumps(dict(ledger, events=[])))
            check = [*args, "--previous-corrections", str(earlier)]
            out = StringIO()
            with redirect_stdout(out), redirect_stderr(StringIO()):
                self.assertEqual(range_sources.main(check), 2)
                self.assertEqual(range_sources.main([*check, "--corrections", str(path)]), 1)
            self.assertEqual(json.loads(out.getvalue())["history_comparison"]["state"], "extended")
            out = StringIO()
            with redirect_stdout(out), redirect_stderr(StringIO()):
                self.assertEqual(range_sources.main([*check, "--previous-corrections", str(path),
                    "--corrections", str(earlier), "--review-numbers", "1", "2", "4"]), 1)
            self.assertEqual(json.loads(out.getvalue())["history_chain"]["missing_intervals"], [[3, 3]])
            with redirect_stdout(StringIO()), redirect_stderr(StringIO()):
                self.assertEqual(range_sources.main([*args, "--corrections", str(path)]), 1)
                self.assertEqual(range_sources.main([*args[2:], *args[:2], "--corrections", str(path)]), 2)
