"""Reference checks requiring no KORG files or emulator."""

import unittest

from .groove import tone


class GrooveModelTests(unittest.TestCase):
    def test_two_rhythms(self):
        row = [tone(step, 36, 127, 15) for step in range(1, 17)]
        self.assertEqual([pitch for pitch, _ in row], [43, 36, 36, 43, 36, 36, 43, 36]*2)
        self.assertEqual([vel for _, vel in row], [127, 88, 88, 127, 88, 88, 127, 88]*2)
        self.assertEqual([tone(s, 48, 74, 16) for s in range(1, 17)],
                         [(48, 74)]*12 + [(60, 74)]*4)

    def test_transpose_preserves_pitch_class(self):
        for pad, delta in enumerate((-12, -7, -5, 5, 7, 12), 9):
            for note in range(128):
                shifted, _ = tone(1, note, 80, pad)
                self.assertIn(shifted, range(128))
                self.assertEqual(shifted % 12, (note + delta) % 12)

    def test_record_bypass_and_input_validation(self):
        for velocity in range(256):
            expected = velocity if 1 <= velocity <= 127 else 127
            self.assertEqual(tone(2, 41, velocity, 14, recording=True), (41, expected))
        for args in [(17, 7, 127), (1, 255, 127), (1, 7, -1), (1, 7, 127, 8)]:
            with self.assertRaises(ValueError):
                tone(*args)
