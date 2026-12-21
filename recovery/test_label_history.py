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
            with redirect_stdout(StringIO()), redirect_stderr(StringIO()):
                self.assertEqual(range_sources.main([*args, "--corrections", str(path)]), 1)
                self.assertEqual(range_sources.main([*args[2:], *args[:2], "--corrections", str(path)]), 2)
