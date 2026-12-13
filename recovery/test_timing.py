"""Synthetic, normalized MIDI traces only."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import timing


SCORE = timing.HEADER + """
100,IN,clock,,,
100,OUT,on,16,0,127
100,OUT,on,16,4,90
200,IN,clock,,,
280,OUT,off,16,4,32
300,IN,clock,,,
310,OUT,off,16,0,0
"""


def trace(data=SCORE):
    return timing.parse(StringIO(data))


class TimingTests(unittest.TestCase):
    def test_demo_separates_clock_drift_from_note_shift(self):
        report = timing.demo()
        self.assertEqual(report["final_clock_drift_us"], 20)
        self.assertEqual(report["worst_event"], 2)
        self.assertEqual(report["worst_event_shift_us"], 60)
        self.assertEqual(report["physical_restore"], "unverified")

    def test_start_offset_and_zero_velocity(self):
        shifted = "\n".join([timing.HEADER] + [
            str(int(row[:3]) + 900) + row[3:] for row in SCORE.splitlines()[1:]])
        report = timing.compare(trace(), trace(shifted.replace("off,16,0,0", "on,16,0,0")))
        self.assertEqual(report["max_abs_clock_drift_us"], 0)
        self.assertEqual(report["max_abs_note_error_us"], 0)

    def test_previous_clock_stays_paired_across_boundary(self):
        earlier = SCORE.replace("300,IN,clock,,,\n310,OUT,off,16,0,0",
                                "290,OUT,off,16,0,0\n300,IN,clock,,,")
        report = timing.compare(trace(), trace(earlier))
        self.assertEqual(report["worst_event_shift_us"], -20)

    def test_preserve_channel_pitch_velocity_order_and_counts(self):
        for old, new in (("on,16,0", "on,15,0"), ("on,16,0", "on,16,1"),
                         ("4,90", "4,91"), ("4,32", "4,0"), ("off,16,4", "on,16,4"),
                         ("100,OUT,on,16,0,127\n100,OUT,on,16,4,90",
                          "100,OUT,on,16,4,90\n100,OUT,on,16,0,127"),
                         ("200,IN,clock,,,\n", ""), ("310,OUT,off,16,0,0\n", "")):
            with self.subTest(old=old), self.assertRaises(ValueError):
                timing.compare(trace(), trace(SCORE.replace(old, new)))

    def test_malformed_and_incomplete_captures(self):
        for old, new in (("us,", "ms,"), ("200,", "99,"), ("200,", "100,"),
                         ("200,", "200.0,"), ("on,16,", "on,0,"), ("4,90", "128,90"),
                         ("4,90", "4,128"), ("IN,clock", "OUT,clock"), ("clock,,,", "clock,,"),
                         ("OUT,on", "IN,on"), ("100,IN,clock,,,\n", "")):
            with self.subTest(old=old), self.assertRaises(ValueError):
                trace(SCORE.replace(old, new))
        for body in ("0,IN,clock,,,\n100,IN,clock,,,", "0,IN,clock,,,\n10,OUT,on,1,36,64"):
            with self.assertRaises(ValueError):
                trace(timing.HEADER + "\n" + body)

    def test_optional_limit_and_read_only_files(self):
        with TemporaryDirectory() as folder, redirect_stdout(StringIO()), redirect_stderr(StringIO()):
            first, second = Path(folder) / "first.csv", Path(folder) / "second.csv"
            first.write_text(SCORE, encoding="utf-8-sig")
            second.write_text(SCORE.replace("200,", "210,").replace("280,", "290,"),
                              encoding="utf-8")
            saved = {p: p.read_bytes() for p in (first, second)}
            args = ["compare", str(first), str(second)]
            self.assertEqual(timing.main(args), 0)
            for limit, status in [(10, 0), (9, 1), (-1, 1)]:
                self.assertEqual(timing.main(args + ["--tolerance-us", str(limit)]), status)
            self.assertEqual(timing.main(["compare", str(first), str(first)]), 1)
            self.assertEqual(saved, {p: p.read_bytes() for p in Path(folder).iterdir()})
