"""Cross-check the seven-window Thumb search against the 27-choice model."""

from itertools import combinations
import unittest
from unittest.mock import patch

from keys.phrase import _nearest, example
from .emulator import VoicingCore


class VoicingCoreTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.core = VoicingCore()

    def test_inversions_and_range_edges(self):
        for root in (0, 9, 12, 48, 108, 116):
            for middle, top in combinations(range(1, 12), 2):
                notes = (root + top, root, root + middle)
                for previous in ((0, 1, 2), (127, 125, 126), (48, 52, 55),
                                 (12, 63, 122), (root, root, root)):
                    expected = _nearest(notes, previous)
                    self.assertEqual(self.core.choose(notes, previous), expected,
                                     (notes, previous))

    def test_hold_written_when_ineligible(self):
        for notes in ((), (0,), (72, 60), (48, 60, 55), (127, 126, 126)):
            self.assertEqual(self.core.choose(notes, (48, 52, 55)), notes)
        self.assertEqual(self.core.choose((60, 55, 57), ()), (60, 55, 57))
        for bad in (-1, 128, 1.5, True):
            with self.assertRaises(ValueError):
                self.core.choose((bad, 4, 7), (48, 52, 55))

    def test_previous_chord_feedback(self):
        previous = (48, 52, 55)
        for chord in [(53, 57, 60), (57, 60, 64), (48, 52, 55)] * 8:
            answer = self.core.choose(chord, previous)
            self.assertEqual(answer, _nearest(chord, previous))
            previous = answer

    def test_arm_decisions_in_phrase_player(self):
        reference = list(example())
        with patch("keys.phrase._nearest", wraps=self.core.choose) as choose:
            self.assertEqual(list(example()), reference)
            self.assertEqual(choose.call_count, 6)
