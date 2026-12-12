from collections import Counter
import unittest

from .preview import score


class EnsembleTests(unittest.TestCase):
    def test_phrase(self):
        before, after = list(score(False)), list(score(True))
        counts = [Counter(e.part for e in passage) for passage in (before, after)]
        self.assertEqual([c["bass"] for c in counts], [44, 44])
        self.assertEqual([c["beats.snare"] for c in counts], [12, 3])
        self.assertEqual([c["kick"] for c in counts], [28, 22])
        self.assertEqual([e.step for e in after if e.part == "beats.snare"], [61, 62, 63])
        self.assertLess(counts[1]["keys"], counts[0]["keys"])
        for notes in (before, after):
            self.assertAlmostEqual(sum(e.length for e in notes if e.part == "keys"), 191.5)
            for event in notes:
                self.assertGreaterEqual(event.step, 0)
                self.assertLessEqual(event.step + event.length, 64)
        self.assertEqual([e.pitch for e in after if e.part == "bass"][-3:], [43, 43, 43])

    def test_written_score_is_repeatable(self):
        baseline = list(score(False))
        list(score(True))
        self.assertEqual(list(score(False)), baseline)
