"""Regression checks for the lossless DAW comparison."""
from array import array
from contextlib import redirect_stdout
from io import StringIO
import unittest

from .host import compare_render


class RenderTests(unittest.TestCase):
    def test_exact_across_pcm_widths(self):
        with redirect_stdout(StringIO()) as log:
            compare_render(array("i", [5, -6, 0, 1]), array("h", [5, -6, 0, 1]), exact=True)
        self.assertIn("2 stereo frames exactly", log.getvalue())

    def test_exact_rejects_one_unit_shift_reversed_channels_padding_and_truncation(self):
        source = [5, -6, 0, 1]
        for actual in ([5, -6, 0, 0], [0, 0, 5, -6], [-6, 5, 1, 0], [*source, 0, 0], source[:2]):
            with self.subTest(actual=actual), self.assertRaises(ValueError):
                compare_render(array("i", source), array("h", actual), exact=True)
