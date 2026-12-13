"""Independent MIDI fixtures, loss reporting and Studio interchange."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest

from . import daw, daw_fixtures


def studio(script, raw=b""):
    return subprocess.run(["node", "-e", "require('./project.js');require('./midi.js');" + script],
                          cwd=Path(__file__).parent, input=raw, capture_output=True,
                          timeout=30, check=True).stdout


class DawTests(unittest.TestCase):
    def test_independent_tracks_ppq_running_status_and_overlap(self):
        a = daw.parse(daw_fixtures.meter(1))
        b = daw.parse(daw_fixtures.meter(0))
        self.assertEqual((a.ppq, b.ppq, a.end, b.end), (480, 960, 18240, 36480))
        result = daw.compare(a, b)
        self.assertTrue(result["match"])
        self.assertEqual(result["common_ppq"], 960)
        self.assertEqual(result["notes"]["paired"], 96)
        self.assertEqual(result["controllers"]["paired"], 24)
        self.assertEqual((a.overlaps, len(a.markers), len(a.tempos), len(a.meters)), (12, 12, 3, 3))
        self.assertEqual(a.notes[:2], [(0, 36, 37, 193, 112), (0, 36, 151, 166, 75)])

    def test_source_maps_and_studio_import_loss_report(self):
        for fmt in (0, 1):
            data = daw_fixtures.meter(fmt)
            song = daw.parse(data)
            info, first, tail = json.loads(studio("""
              const raw=require('node:fs').readFileSync(0)
              const a=MidiFile.decode(raw), b=MidiFile.decode(raw,{startBar:9})
              console.log(JSON.stringify([MidiFile.inspect(raw),a.report,b.report]))
            """, data))
            self.assertEqual([m["tick"] for m in info["meters"]], [n[0] for n in song.meters])
            self.assertEqual([m["tick"] for m in info["tempos"]], [n[0] for n in song.tempos])
            self.assertEqual([m["meter"] for m in info["meters"]], ["4/4", "3/4", "5/8"])
            self.assertEqual([m["bpm"] for m in info["tempos"]], [120, 100, 125])
            self.assertEqual(info["bars"], 12)
            self.assertEqual(first["endBar"], 8)
            self.assertEqual(first["sourceNotes"], len(song.notes))
            self.assertEqual(first["ignoredControls"], len(song.controllers) // 3)
            self.assertEqual(first["importedNotes"] + tail["importedNotes"], len(song.notes))
            self.assertEqual(first["droppedNotes"], 32)
            self.assertGreater(first["quantizedNotes"], 0)

    def test_six_studio_encodings_have_same_musical_events(self):
        before = daw.parse(daw_fixtures.studio(False))
        for fmt in (0, 1):
            for ppq in (96, 480, 960):
                after = daw.parse(studio(f"""
                  const p=Score.make(true)
                  p.chaining=true
                  process.stdout.write(MidiFile.encode(p,{{embed:false,format:{fmt},ppq:{ppq}}}))
                """))
                with self.subTest(fmt=fmt, ppq=ppq):
                    self.assertEqual((after.format, after.ppq), (fmt, ppq))
                    self.assertTrue(daw.compare(before, after)["match"])

    def test_substituted_pitch_gate_velocity_timing_and_map_changes(self):
        a = daw.parse(daw_fixtures.meter(1))
        b = deepcopy(a)
        b.notes[0] = (0, 36, 39, 184, 111)
        b.notes[2] = (0, 100, *b.notes[2][2:])
        b.controllers[0] = (3, 74, 4, 127)
        b.tempos.pop()
        b.meters.pop()
        b.markers.pop()
        result = daw.compare(a, b)
        self.assertFalse(result["events_match"])
        n = result["notes"]
        self.assertEqual((n["removed"], n["added"]), (1, 1))
        self.assertEqual((n["max_shift_ticks"], n["max_gate_shift_ticks"]), (2, 9))
        self.assertEqual(n["velocities_changed"], 1)
        cc = result["controllers"]
        self.assertEqual((cc["max_shift_ticks"], cc["values_changed"]), (4, 1))
        for category in ("tempos", "meters", "markers"):
            self.assertEqual(result[category], {"removed": 1, "added": 0})

    def test_musical_match_is_distinct_from_snapshot_retention(self):
        raw = daw_fixtures.studio(True)
        original = daw.parse(raw)
        self.assertEqual(daw.describe(original)["snapshot"], "raw_crc_match")
        plain = daw.parse(daw_fixtures.studio(False))
        result = daw.compare(original, plain)
        self.assertTrue(result["events_match"])
        self.assertFalse(result["match"])
        self.assertEqual(result["snapshot"], "removed")
        changed = daw.parse(raw.replace(b'"artist":""', b'"art1st":""', 1))
        report = daw.compare(original, changed)
        self.assertEqual(report["returned"]["snapshot"], "raw_crc_differs")
        self.assertEqual(report["snapshot"], "changed")
        self.assertNotIn("Night Transit", json.dumps(report))

    def test_malformed_chunks_and_missing_releases(self):
        raw = daw_fixtures.meter(0)
        for bad in (b"", raw[:-1], raw + b"x", raw[:12] + b"\x80\x00" + raw[14:],
                    raw[:22] + b"\x00\x01\x00" + raw[25:],
                    raw[:22] + b"\x80" * 4 + raw[26:]):
            with self.assertRaises(ValueError):
                daw.parse(bad)
        header = b"MThd\0\0\0\6\0\0\0\1\0\x60MTrk\0\0\0\10"
        for status, count in ((144, "unreleased"), (128, "orphan_releases")):
            data = header + bytes([0, status, 60, 90, 0, 255, 47, 0])
            song = daw.parse(data)
            self.assertEqual(daw.describe(song)[count], 1)
            self.assertFalse(daw.compare(song, song)["match"])

    def test_cli_comparison_status_and_protected_fixtures(self):
        with TemporaryDirectory() as tmp, redirect_stderr(StringIO()), redirect_stdout(StringIO()):
            folder = Path(tmp)
            self.assertEqual(daw.main(["fixtures", tmp]), 0)
            command = ["compare", str(folder / "meter-type0.mid"), str(folder / "meter-type1.mid")]
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(daw.main([*command, "--daw", "Synthetic", "--version", "1"]), 0)
            self.assertEqual(json.loads(out.getvalue())["daw"], "Synthetic")
            self.assertEqual(daw.main(["compare", str(folder / "night-project.mid"),
                                       str(folder / "night-sequence.mid")]), 1)
            existing = folder / "meter-type0.mid"
            existing.write_bytes(b"keep me")
            self.assertEqual(daw.main(command), 2)
            self.assertEqual(daw.main(["fixtures", tmp]), 2)
            self.assertEqual(existing.read_bytes(), b"keep me")
