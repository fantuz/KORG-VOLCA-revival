"""Source changes must never be hidden by aligning or normalizing samples."""
from unittest import TestCase

from .repeat import difference


class RepeatTests(TestCase):
    def test_peak_count_and_channel(self):
        row = difference([0, 0, -32768, 2], [0, 0, 32767, 3])
        self.assertEqual(row["changedInOverlap"], 2)
        self.assertEqual(row["peakInOverlap"], 65535)
        self.assertEqual(row["firstNonzero"], [1, 1])

    def test_alignment_and_tail_are_separate(self):
        row = difference([0, 1, 0, 0], [0, 0, 0, 1, 0, 0])
        self.assertEqual(row["firstNonzero"], [0, 1])
        self.assertEqual(row["frames"], [2, 3])
        self.assertEqual(row["unpairedFrames"], 1)
        self.assertEqual(row["changedInOverlap"], 2)

    def test_silence_and_incomplete_frames(self):
        self.assertEqual(difference([0, 0], [0, 0])["firstNonzero"], [None, None])
        with self.assertRaisesRegex(ValueError, "Partial"):
            difference([0, 0], [0])
