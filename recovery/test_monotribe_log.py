"""Invented traces only."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import monotribe_log as log


def directions(sequence):
    lines = ["us,port,byte"]
    for us, token in enumerate(sequence.split()):
        port = "OUT" if token.startswith(">") else "IN"
        lines.append(f"{us},{port},{token.lstrip('>')}")
    return log.inspect(StringIO("\n".join(lines)))["ports"]


class MonotribeLogTests(unittest.TestCase):
    def test_demo(self):
        data = log.inspect(StringIO(log.DEMO))
        self.assertEqual(data["physical_restore"], "unverified")
        incoming, outgoing = data["ports"]["IN"], data["ports"]["OUT"]
        self.assertEqual(incoming["clock_intervals"], {
            "count": 3, "median_us": 20000, "max_us": 120000, "over_three_medians": 1})
        self.assertEqual(incoming["last_transport"], "stop")
        channel = incoming["channels"]["1"]
        self.assertEqual(channel["pitch_bend"]["max"], 8192)
        self.assertEqual(set(channel["cc"]), {"7", "11"})
        drum = outgoing["channels"]["10"]["notes"]
        self.assertEqual(drum["40"]["held_at_end"], 0)
        self.assertEqual(drum["38"]["held_at_end"], 1)

    def test_independent_status_releases_and_overlapping_pitches(self):
        result = directions("99 26 >99 F8 >26 >00 7F 26 44 >28 >12 26 00 89 28 00")
        channel = result["IN"]["channels"]["10"]
        self.assertEqual(channel["notes"]["38"], {
            "on": 2, "off": 1, "held_at_end": 1, "unmatched_off": 0})
        self.assertEqual(channel["notes"]["40"]["unmatched_off"], 1)
        other = result["OUT"]["channels"]["10"]
        self.assertEqual(other["notes"]["38"]["unmatched_off"], 1)
        self.assertEqual(other["notes"]["40"]["held_at_end"], 1)
        self.assertIsNone(other["pitch_bend"])

    def test_common_realtime_bend_and_running_status(self):
        result = directions("C0 00 20 D0 00 F2 00 01 BF 01 FE 7F 01 00 01 11 "
                            "EF 00 00 7F FA 7F FB F8 F8 FC F8 FF F8")["IN"]
        self.assertEqual(result["channels"]["1"]["other_messages"], 3)
        end = result["channels"]["16"]
        self.assertEqual(end["cc"]["1"], {"count": 3, "min": 0, "max": 127})
        self.assertEqual(end["pitch_bend"], {"count": 2, "min": 0, "max": 16383})
        self.assertEqual(result["clock_intervals"]["count"], 1)
        self.assertIsNone(result["clock_intervals"]["over_three_medians"])
        self.assertEqual(result["last_transport"], "reset")
        self.assertEqual(result["realtime"]["continue"], 1)
        self.assertEqual(result["realtime"]["active_sensing"], 1)

    def test_no_partial_report_or_file_changes(self):
        with TemporaryDirectory() as folder:
            path = Path(folder) / "trace.csv"
            for tail in ("", "180000,IN,F0\n", "180000,IN,90", "1,OUT,F8"):
                content = (log.DEMO + tail).encode("ascii")
                path.write_bytes(content)
                with redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
                    status = log.main(["inspect", str(path)])
                if tail:
                    self.assertEqual(status, 1)
                    self.assertEqual(out.getvalue(), "")
                    self.assertIn("Stop.", err.getvalue())
                else:
                    self.assertEqual(status, 0)
                    self.assertEqual(json.loads(out.getvalue()), log.inspect(StringIO(log.DEMO)))
                self.assertEqual(path.read_bytes(), content)
                self.assertEqual(list(path.parent.iterdir()), [path])
