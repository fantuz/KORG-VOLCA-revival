"""Invented traces only. No external MIDI, instrument, or analyzer access."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from . import midilog, timing


def parse(body):
    return midilog.parse(StringIO(midilog.HEADER + "\n" + body))


def sequence(hex_bytes):
    return parse("".join(f"{i},IN,{b}\n" for i, b in enumerate(hex_bytes.split())))


def events(rows):
    return timing.parse(StringIO(midilog.timing_csv(rows)))


class MidiLogTests(unittest.TestCase):
    def test_demo_is_usable_with_timing_comparison(self):
        trace = events(midilog.parse(StringIO(midilog.DEMO)))
        self.assertEqual(trace, ([1000, 21833, 42667], [
            (1940, "on", 1, 36, 100), (22773, "off", 1, 36, 0)]))
        other = events(midilog.parse(StringIO(midilog.DEMO.replace("22773", "22833"))))
        report = timing.compare(trace, other)
        self.assertEqual(report["worst_event_shift_us"], 60)
        self.assertEqual(report["physical_restore"], "unverified")

    def test_input_only_seek_clock_interleave_and_immutable_order(self):
        rows = parse("0,IN,f2\r\n0,IN,00\r\n0,IN,F8\r\n2,IN,7f\r\n3,IN,fb")
        self.assertIsInstance(rows, tuple)
        self.assertEqual(rows[0], midilog.Row(0, "IN", 0xF2))
        self.assertEqual(bytes(r.byte for r in rows), bytes.fromhex("F2 00 F8 7F FB"))
        with self.assertRaises(AttributeError):
            rows[0].us = 6
        with self.assertRaises(ValueError):
            midilog.timing_csv(rows)

    def test_ports_track_running_status_independently(self):
        rows = parse("""0,IN,F8
0,IN,C0
0,OUT,9F
1,OUT,7F
2,IN,21
3,OUT,FE
4,IN,30
5,IN,F8
6,OUT,41
6,OUT,00
6,OUT,7F
7,OUT,8F
8,OUT,7F
9,OUT,1A
9,OUT,00
9,OUT,00
""")
        self.assertEqual(events(rows), ([0, 5], [
            (6, "on", 16, 127, 65), (6, "on", 16, 0, 127),
            (9, "off", 16, 127, 26), (9, "off", 16, 0, 0)]))
        with self.assertRaises(ValueError):
            parse("0,OUT,91\n0,IN,25\n0,OUT,41\n0,OUT,42")

    def test_viewer_can_read_notes_without_a_clock(self):
        self.assertEqual(list(midilog.notes(sequence("FA F8 F8 FC"))), [])
        rows = parse("0,OUT,91\n1,OUT,20\n2,OUT,40\n3,OUT,20\n4,OUT,00")
        self.assertEqual(list(midilog.notes(rows)), [
            (2, "on", 2, 32, 64), (4, "off", 2, 32, 0)])

    def test_realtime_and_unrelated_messages(self):
        for b in "F8 FA FB FC FE FF".split():
            with self.subTest(status=b):
                sequence(f"90 {b} 40 {b} 01 {b} 41 {b} 02")
        for b in ("A0 10 00", "B0 10 00", "C0 10", "D0 10", "E0 10 00",
                  "F1 10", "F2 00 10", "F3 10", "F6"):
            prefix = "".join(f"0,OUT,{value}\n" for value in b.split())
            rows = parse(prefix + "0,IN,F8\n1,OUT,90\n2,OUT,00\n3,OUT,01\n4,IN,F8")
            self.assertEqual(events(rows), ([0, 4], [(3, "on", 1, 0, 1)]))

    def test_bad_status_and_truncation(self):
        for bad in ("40 7F", "F0 01 F7", "F7", "F4", "F5", "F9", "FD",
                    "C0", "F2 01 F8", "90 F8", "90 40 00 42", "B0 01 FE 80 01 70",
                    "90 41 05 F6 42 07", "90 41 05 F2 00 00 42 07", "F1 00 01"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                sequence(bad)

    def test_normalized_fields_and_size_limits(self):
        for bad in ("", "\n", "0,IN,F8\n\n", "0,IN,F8\r", "0,IN,F", "1,IN,0xF8", "1,IN,F8 ",
                    "0,IN,+0", "1,in,FC", "-1,OUT,FE", "1.0,IN,FA", "0,IN,FA,",
                    "2,IN,F8\n1,OUT,FE", "١,IN,F8", "0,IN,Ｆ８", "1,SYNC,F8",
                    "1" * 10_000 + ",IN,F8", f"{midilog.MAX_US+1},IN,F8"):
            with self.subTest(bad=bad[:30]), self.assertRaises(ValueError):
                parse(bad)
        self.assertEqual(parse(f"{midilog.MAX_US},IN,FC")[0].us, midilog.MAX_US)
        with patch.object(midilog, "MAX_ROWS", 2):
            self.assertEqual(len(sequence("FA FC")), 2)
            with self.assertRaises(ValueError):
                sequence("FA F8 FC")
        with self.assertRaises(ValueError):
            midilog.parse(StringIO("us,port,value\n0,IN,F8"))

    def test_invalid_timing_projection(self):
        for data in (midilog.DEMO.replace("21833", "1000"),
                     midilog.DEMO.replace("1000,IN,F8\n", ""),
                     midilog.DEMO.replace("IN,F8", "IN,FE")):
            with self.assertRaises(ValueError):
                midilog.timing_csv(midilog.parse(StringIO(data)))

    def test_cli_writes_only_after_full_validation(self):
        with TemporaryDirectory() as folder:
            path = Path(folder) / "input.csv"
            for content, status in ((midilog.DEMO.encode("ascii"), 0),
                                    (midilog.DEMO.encode("ascii") + b"46001,OUT,90", 1),
                                    (b"us,port,byte\n0,IN,\xff\n", 1)):
                path.write_bytes(content)
                with redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
                    self.assertEqual(midilog.main(["convert", str(path)]), status)
                if status:
                    self.assertEqual(out.getvalue(), "")
                    self.assertIn("Stop.", err.getvalue())
                else:
                    self.assertEqual(out.getvalue(), midilog.timing_csv(midilog.parse(StringIO(midilog.DEMO))))
                    self.assertEqual(err.getvalue(), "")
                self.assertEqual(list(path.parent.iterdir()), [path])
                self.assertEqual(path.read_bytes(), content)
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(midilog.main(["demo", "--raw"]), 0)
        self.assertEqual(out.getvalue(), midilog.DEMO)
