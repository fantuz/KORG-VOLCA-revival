"""Deterministic post-refusal diagnostics. No operating system locks required."""
import copy
import unittest
from unittest.mock import patch

from . import guard


class LateLock(unittest.TestCase):
    def follow(self, release, reason=0, initial=2000, frozen=False):
        gate = dict(fileRole="editor", codes=[32], samplesMs=[1990], result="still-busy")
        before = copy.deepcopy(gate)
        now = initial

        def sleep(delay):
            nonlocal now
            if not frozen:
                now += round(delay * 1000)

        with patch.object(guard, "time") as clock, patch.object(guard, "exclusive_error") as probe:
            clock.monotonic.side_effect = lambda: now / 1000
            clock.sleep.side_effect = sleep
            probe.side_effect = lambda _: 32 if now < release else reason
            rows = guard.follow_sharing({"editor": None}, [gate], 0)
        self.assertEqual(gate, before)
        self.assertFalse(guard.released(gate, "editor"))
        return rows, guard.release_window(gate, rows[0]) if rows else None

    def test_resolution(self):
        for release in (6719, 6734, 6750, 6765, 6767, 6890, 7016):
            rows, result = self.follow(release)
            self.assertEqual(rows[0]["samplesMs"][0], 2250)
            self.assertLess(result["lastBusyMs"], release)
            self.assertGreaterEqual(result["firstAvailableMs"], release)
            self.assertEqual(result["widthMs"], 25)

    def test_242_reopen_window_has_50ms_resolution_after_refusal(self):
        for release in (2251, 2299, 2314, 2438, 2499):
            rows, result = self.follow(release)
            self.assertEqual(result["widthMs"], 50)
            self.assertLess(result["lastBusyMs"], release)
            self.assertGreaterEqual(result["firstAvailableMs"], release)
            self.assertEqual(rows[0]["samplesMs"][0], 2250)
        self.assertLessEqual(len(self.follow(10001, initial=2300, frozen=True)[0][0]["codes"]), 37)

    def test_changed_error_and_exhausted_budget(self):
        for code in (33, 5):
            rows, result = self.follow(6890, code)
            self.assertIsNone(result)
            self.assertEqual(rows[0]["codes"][-1], code)
        self.assertEqual(self.follow(10001, initial=10002), ([], None))
        rows, result = self.follow(10001)
        self.assertIsNone(result)
        self.assertEqual(rows[0]["samplesMs"][-1], 10000)
        self.assertLessEqual(len(self.follow(10001, initial=6600, frozen=True)[0][0]["codes"]), 62)
