"""Exercise the restart sequence on disposable files with scripted share checks."""
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from . import recovery_fixture as fixture


class RestartAfterReader(TestCase):
    def trial(self, *, conflict=32, blocked=False, count=4):
        clear = dict(fileRole="executable", codes=[0], samplesMs=[0], result="available")
        held = dict(clear, codes=[32], result="still-busy")
        prior = [dict(refused=held.copy()) for _ in range(count)]
        reads = [dict(codes=[0, 0, 0]), dict(codes=[conflict]), dict(codes=[0, 0, 0])] * 4
        with TemporaryDirectory() as td:
            work = Path(td)
            exe = work / "program"
            exe.write_bytes(b"original")
            project = work / "Performance.mid"
            project.write_bytes(b"synthetic")
            out = self.trace = StringIO()
            with patch.object(fixture, "exercise_profile") as launch, \
                    patch.object(fixture.guard, "observe_roles", return_value=[held if blocked else clear]), \
                    patch.object(fixture.file_users, "after_conflict", return_value=[{"state": "unknown"}]), \
                    patch.object(fixture.guard, "quiet_samples", return_value={"codes": [0, 32, 0]}), \
                    patch.object(fixture.guard, "release_samples", side_effect=reads), redirect_stdout(out):
                fixture.restart_visits(SimpleNamespace(executable=exe), work,
                                       dict(project=fixture.pack.checksum(project)), prior)
            self.assertEqual(prior, [dict(refused=held)] * count)
            self.assertEqual([c.args[2] for c in launch.call_args_list],
                             ["launch-after", "reopen-after", "reopen-final", "launch-final"])
            return json.loads(out.getvalue().splitlines()[-1])

    def test_failed_restart_keeps_original_gate_and_separate_later_evidence(self):
        with self.assertRaisesRegex(ValueError, "New refusal"):
            self.trial(blocked=True)
        original, follow = map(json.loads, self.trace.getvalue().splitlines())
        self.assertEqual(original["gate"]["codes"], [32])
        self.assertEqual(follow["later"]["codes"], [0, 32, 0])
        self.assertTrue(follow["projectPreserved"])
        self.assertEqual(follow["owners"], [{"state": "unknown"}])

    def test_unexpected_reader_in_either_clear_window_preserves_denial_and_observes_again(self):
        for phase in ("before-control", "after-control"):
            for code in (5, 32, 33):
                out = StringIO()
                with patch.object(fixture.guard, "release_samples", return_value={"codes": [0, code]}), \
                        patch.object(fixture.file_users, "snapshot", return_value={"state": "unknown"}) as snap, \
                        patch.object(fixture.guard, "quiet_samples", return_value={"codes": [0, 32, 0]}), \
                        redirect_stdout(out), self.assertRaisesRegex(ValueError, "outside controlled"):
                    fixture.restart_samples(Path("program"), 0, "reopen-final", phase)
                rows = list(map(json.loads, out.getvalue().splitlines()))
                self.assertEqual(rows[0]["denied"]["codes"], [0, code])
                self.assertEqual(rows[0]["phase"], phase)
                self.assertEqual(snap.call_count, int(code != 5))
                if code != 5:
                    self.assertEqual(rows[1]["later"]["codes"], [0, 32, 0])
                    self.assertEqual(rows[1]["snapshot"]["state"], "unknown")

    def test_four_new_controls_retain_original_refusals(self):
        result = self.trial()
        self.assertTrue(result["preserved"])
        self.assertEqual(result["priorRefusals"], 4)
        self.assertEqual(len(result["visits"]), 4)

    def test_a_new_refusal_missing_conflict_or_lost_record_stops_the_trial(self):
        for options in ({"blocked": True}, {"conflict": 0}, {"conflict": 5}, {"count": 3}):
            with self.subTest(options=options), self.assertRaises(ValueError):
                self.trial(**options)
