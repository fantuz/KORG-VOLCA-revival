"""Before/after comparisons using invented normalized byte streams."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import midilog, tracecompare


def read(text):
    return midilog.parse(StringIO(text))


def check(after, before=tracecompare.DEMO, **kwargs):
    return tracecompare.compare(read(before), read(after), **kwargs)


class TraceCompareTests(unittest.TestCase):
    def test_demo_peaks_and_inclusive_tolerance(self):
        report = tracecompare.demo(tolerance_us=80)
        self.assertEqual(report["transport"], "matched")
        self.assertEqual(report["transport_counts"], {"start": 1, "stop": 2, "spp": 1, "continue": 1})
        self.assertEqual(report["transport_events"], 5)
        self.assertEqual(report["max_abs_clock_drift_us"], 20)
        self.assertEqual(report["max_abs_note_error_us"], 60)
        self.assertEqual(report["max_abs_transport_error_us"], 80)
        self.assertEqual(report["worst_transport_event"], 3)
        self.assertTrue(report["within_tolerance"])
        self.assertFalse(tracecompare.demo(tolerance_us=79)["within_tolerance"])
        self.assertEqual(report["physical_restore"], "unverified")

    def test_alignment_and_time_before_first_clock(self):
        trace = read(tracecompare.DEMO)
        shifted = tuple(row._replace(us=row.us + 8700) for row in trace)
        self.assertTrue(tracecompare.compare(trace, shifted, tolerance_us=0)["within_tolerance"])
        report = check(tracecompare.DEMO.replace("0,IN,FA", "950,IN,FA"))
        self.assertEqual(report["worst_transport_event"], 1)
        self.assertEqual(report["worst_transport_shift_us"], 950)
        self.assertNotIn("within_tolerance", report)
        for invalid in (-1, True, 1.25):
            with self.assertRaises(ValueError):
                tracecompare.demo(tolerance_us=invalid)

    def test_song_position_completes_after_interleaved_realtime(self):
        altered = tracecompare.DEMO.replace("47000,IN,F8", "47000,IN,F8\n47001,IN,FE\n47002,OUT,FA")
        self.assertTrue(check(altered, tolerance_us=0)["within_tolerance"])
        for byte in ("02", "01"):
            with self.subTest(byte=byte), self.assertRaisesRegex(ValueError, "spp 130"):
                check(tracecompare.DEMO.replace(",IN," + byte, ",IN,00"), tolerance_us=999999)
        moved = tracecompare.DEMO.replace("47000,IN,F8\n47500,IN,01", "47000,IN,01\n47500,IN,F8")
        with self.assertRaisesRegex(ValueError, "clock boundary"):
            check(moved)

    def test_order_and_tied_clock(self):
        base = tracecompare.DEMO.replace("0,IN,FA", "1000,IN,FA")
        with self.assertRaisesRegex(ValueError, "clock boundary"):
            check(base.replace("1000,IN,FA\n1000,IN,F8", "1000,IN,F8\n1000,IN,FA"), base)
        swapped = tracecompare.DEMO.replace("46000,IN,FC", "46000,IN,FB").replace("48000,IN,FB", "48000,IN,FC")
        with self.assertRaisesRegex(ValueError, "command or position"):
            check(swapped)
        with self.assertRaisesRegex(ValueError, "counts"):
            check(tracecompare.DEMO + "70000,IN,FF\n")

    def test_unobserved_transport_and_observed_peaks(self):
        base = midilog.DEMO.replace("0,IN,FA\n", "").replace("46000,IN,FC\n", "")
        result = check(base, base, tolerance_us=0)
        self.assertEqual(result["transport"], "unobserved")
        self.assertIsNone(result["max_abs_transport_error_us"])
        self.assertIsNone(result["worst_transport_event"])
        for original, changed in (("1940", "1941"), ("42667", "42666")):
            with self.subTest(field=original):
                self.assertFalse(check(base.replace(original, changed), base, tolerance_us=0)["within_tolerance"])

    def test_release_count_is_per_channel_and_pitch(self):
        extra = midilog.DEMO.replace("21833,IN,F8", "2000,OUT,24\n2400,OUT,7F\n21833,IN,F8")
        for log in (extra, midilog.DEMO.replace("22773,OUT,00", "22773,OUT,01"),
                    midilog.DEMO.replace("22133,OUT,24", "22133,OUT,25"),
                    midilog.DEMO.replace("22133,OUT,24", "22000,OUT,91\n22133,OUT,24")):
            with self.subTest(log=log), self.assertRaisesRegex(ValueError, "release"):
                check(log, log)
        complete = extra + "47000,OUT,80\n47320,OUT,24\n47640,OUT,1A\n"
        self.assertEqual(check(complete, complete)["out_events"], 4)
        with self.assertRaisesRegex(ValueError, "OUT note"):
            check(complete.replace("OUT,1A", "OUT,00"), complete)

    def test_clock_and_note_requirements(self):
        for log in (midilog.DEMO.replace("1000,IN,F8", "1000,IN,F8\n1000,IN,F8"),
                    midilog.DEMO.replace("1000,IN,F8\n", ""),
                    midilog.DEMO.replace("IN,F8", "IN,FE"), "us,port,byte\n0,IN,F8\n1,IN,F8\n"):
            with self.subTest(log=log), self.assertRaises(ValueError):
                check(log, log)
        with self.assertRaisesRegex(ValueError, "Clock counts"):
            check(tracecompare.DEMO + "70000,IN,F8\n")

    def test_cli_files_are_read_only_and_errors_have_no_partial_report(self):
        with TemporaryDirectory() as folder:
            before, after = (Path(folder) / name for name in ("before.csv", "after.csv"))
            before.write_bytes(midilog.DEMO.encode("ascii"))
            after.write_bytes(midilog.DEMO.replace("22773", "22780").encode("ascii"))
            snapshot = {p: p.read_bytes() for p in Path(folder).iterdir()}
            args = ["compare", str(before), str(after), "--tolerance-us"]
            for limit, status in (("7", 0), ("6", 1)):
                with redirect_stdout(StringIO()) as out:
                    self.assertEqual(tracecompare.main(args + [limit]), status)
                self.assertEqual(json.loads(out.getvalue())["within_tolerance"], status == 0)
            self.assertEqual(snapshot, {p: p.read_bytes() for p in Path(folder).iterdir()})
            after.write_bytes(b"us,port,byte\n0,IN,F2\n")
            for path in (before, after, folder):
                with redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
                    self.assertEqual(tracecompare.main(["compare", str(before), str(path)]), 1)
                self.assertEqual(out.getvalue(), "")
                self.assertIn("Stop.", err.getvalue())


if __name__ == "__main__":
    unittest.main()
