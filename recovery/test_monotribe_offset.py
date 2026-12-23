"""Synthetic captures only. Never open a MIDI port."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import midilog, monotribe_offset as offset


def log(delays=0, keys=range(48, 56), port="OUT", spacing=180_000):
    """Running status, zero-velocity releases and interleaved clock bytes."""
    lines = [midilog.HEADER]
    for n, key in enumerate(keys):
        delay = delays if isinstance(delays, int) else delays[n]
        base = 200_000 + spacing*n + delay
        if not n:
            lines.append(f"{base},{port},92")
        for t, value in ((320, key), (640, 0xF8), (960, 95), (40_320, key), (40_640, 0)):
            lines.append(f"{base+t},{port},{value:02X}")
    return "\n".join(lines)+"\n"


def compare(a, b, **kwargs):
    return offset.compare(StringIO(a), StringIO(b), same_timebase=True, **kwargs)


def run(*args):
    out, err = StringIO(), StringIO()
    with redirect_stdout(out), redirect_stderr(err):
        result = offset.main(args)
    return result, out.getvalue(), err.getvalue()


class MonotribeOffsetTests(unittest.TestCase):
    def test_direction_completion_running_status_and_absolute_time(self):
        for us, ms in ((3_750, -4), (-3_500, 4), (-100_000, 100), (50_000, -50), (0, 0)):
            with self.subTest(us=us):
                report = compare(log(), log(us, port="IN"), observed_port="IN")
                self.assertEqual(report["matched_events"], 16)
                self.assertEqual(report["median_us"], us)
                self.assertEqual(report["suggested_offset_ms"], ms)
                self.assertEqual(report["reasons"], [])
                self.assertEqual(report["physical_restore"], "unverified")
        # Move the initial status byte only. Completion times stay unchanged.
        first = log().replace("200000,OUT,92", "180000,OUT,92")
        self.assertEqual(compare(first, log())["median_us"], 0)

    def test_jitter_and_robust_center_keep_the_outlier_visible(self):
        delays = [4000, 4100, 3900, 4000, 3900, 4100, 4000, 12800]
        result = compare(log(), log(delays))
        self.assertEqual(result["median_us"], 4000)
        self.assertEqual(result["jitter_mad_us"], 100)
        self.assertEqual(result["p95_abs_deviation_us"], 8800)
        self.assertEqual(result["max_abs_deviation_us"], 8800)
        self.assertEqual(result["outliers"], 2)
        self.assertIn("timing_outliers", result["reasons"])
        self.assertIsNone(result["suggested_offset_ms"])

    def test_insufficient_or_unreliable_probes_never_suggest_a_clamped_value(self):
        for a, b, reason in [
            (log(), log(50_001), "outside_offset_range"),
            (log(), log(-100_001), "outside_offset_range"),
            (log(), log([-1200, 1200]*4), "unstable_jitter"),
            (log(), log([300*i for i in range(8)]), "timing_drift"),
            (log(keys=[48, 49]), log(keys=[48, 49]), "too_few_probes"),
            (log(spacing=50_000), log(spacing=50_000), "passage_too_short"),
        ]:
            with self.subTest(reason=reason):
                report = compare(a, b)
                self.assertIn(reason, report["reasons"])
                self.assertIsNone(report["suggested_offset_ms"])

    def test_ambiguous_or_changed_streams_produce_no_alignment(self):
        repeated = log(keys=[48, 49]*4)
        tied = log().replace("200960,OUT,5F", "240640,OUT,5F")
        tied = tied.replace("240320,OUT,30", "240640,OUT,30")
        held = "\n".join(log().splitlines()[:-2])
        release = log().replace("OUT,5F", "OUT,00", 1)
        for a, b, reason in [
            (log(), log(keys=range(48, 55)), "event_count_mismatch"),
            (log(), log(keys=reversed(range(48, 56))), "event_or_order_mismatch"),
            (log(), log().replace(",5F", ",58", 1), "event_or_order_mismatch"),
            (log(), log().replace("200640,OUT,F8\n", ""), "wire_stream_mismatch"),
            (log(), log(port="IN"), "no_note_matches"),
            (repeated, repeated, "repeated_probe_key"),
            (tied, tied, "simultaneous_note_timestamps"),
            (held, held, "incomplete_probe"),
            (release, release, "unmatched_release"),
        ]:
            with self.subTest(reason=reason):
                report = compare(a, b)
                self.assertEqual(report["reasons"], [reason])
                self.assertIsNone(report["suggested_offset_ms"])
                self.assertIsNone(report["median_us"])

    def test_validate_unselected_direction_and_require_an_explicit_clock_assertion(self):
        with self.assertRaises(ValueError):
            compare(log(), log()+"2400000,IN,90\n")
        with self.assertRaises(ValueError):
            compare(log(), log(), observed_port="A")
        report = offset.compare(StringIO(log()), StringIO(log(4000)))
        self.assertEqual(report["reasons"], ["shared_timebase_unconfirmed"])
        self.assertIsNone(report["suggested_offset_ms"])

    def test_cli_distinguishes_demo_abstention_and_parse_failure_without_writes(self):
        code, stdout, stderr = run("demo")
        self.assertEqual((code, stderr), (0, ""))
        data = json.loads(stdout)
        self.assertTrue(data["synthetic"])
        self.assertEqual(data["suggested_offset_ms"], -4)
        with TemporaryDirectory() as directory:
            a, b = (Path(directory)/name for name in ("a.csv", "b.csv"))
            a.write_text(log(), encoding="ascii")
            b.write_text(log(7000), encoding="ascii")
            args = ("compare", str(a), str(b))
            self.assertEqual(run(*args)[0], 2)
            code, out, err = run(*args, "--same-timebase")
            self.assertEqual((code, err), (0, ""))
            self.assertEqual(json.loads(out)["suggested_offset_ms"], -7)
            self.assertEqual(b.read_text(encoding="ascii"), log(7000))
            self.assertEqual(set(Path(directory).iterdir()), {a, b})
            self.assertEqual(run("compare", str(a), str(a))[0], 1)
            b.write_text("invalid", encoding="ascii")
            code, out, err = run(*args, "--same-timebase")
            self.assertEqual((code, out), (1, ""))
            self.assertIn("header", err)


if __name__ == "__main__":
    unittest.main()
