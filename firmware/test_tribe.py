"""Compare a virtual Thumb sequencer against the independent panel renderer."""

from hashlib import sha256
from itertools import cycle
import unittest
from unittest.mock import patch

from monotribe import panel
from . import tribe


class TribeTests(unittest.TestCase):
    def setUp(self):
        self.project = panel.example_project()

    def compare(self, mode, count, start=0):
        project = dict(self.project, mode=mode)
        expected = panel.render(project, count, start)
        actual = tribe.run(project, count, start)
        self.assertEqual(len(actual), len(expected))
        for frame, reference in zip(actual, expected, strict=True):
            self.assertEqual(frame, reference)
        return actual

    def test_reviewed_program_and_raw_score_layout(self):
        code = tribe.assemble()
        self.assertEqual(len(code), 314)
        self.assertEqual(sha256(code).hexdigest(),
                         "c80e2fbcadca6099711a112f011312d4a970ac64dfde2d74a5b2fdf7d088eda2")
        self.project["a"]["synth"][0].update(note=0, half=None, gate=23, tie=True, volume=127)
        self.project["b"]["hat"][7].update(active=False, level=43, half=7, roll=3)
        for mode_id, mode in enumerate(("a", "b", "link", "both")):
            data = tribe.score(dict(self.project, mode=mode), 16, 0xABCD)
            self.assertEqual(len(data), 4 + 2 * 4 * 8 * 8)
            self.assertEqual(data[:4], bytes([mode_id, 16, 0xCD, 0xAB]))
            self.assertEqual(data[4:12], bytes([1, 0, 255, 23, 1, 127, 0, 0]))
            self.assertEqual(data[-8:], bytes([0, 43, 7, 3, 0, 0, 0, 0]))

    def test_every_nonempty_mask_against_independent_physical_pad_order(self):
        # Exercise eight different masks in each run. Every lane sees all
        # its active pads at least twice, including nonconsecutive holes.
        lanes = [(unit, part) for unit in "ab" for part in ("synth", "kick", "snare", "hat")]
        masks = cycle(range(1, 256))
        for _ in range(32):
            orders = {}
            for (unit, part), mask in zip(lanes, masks):
                order = [i + 1 for i in range(8) if mask & (1 << i)]
                orders[unit, part] = order
                for i, pad in enumerate(self.project[unit][part], 1):
                    pad["active"] = i in order
            for frame in self.compare("both", 16, start=65520):
                for part, pad in frame["pads"].items():
                    order = orders[frame["unit"], part]
                    self.assertEqual(pad, order[frame["index"] % len(order)])

    def test_each_gate_with_and_without_a_midpoint_at_pitch_limits(self):
        a, b = (self.project[unit]["synth"] for unit in "ab")
        for gate in range(1, 25):
            a[0].update(note=0, half=127, gate=gate, tie=True, volume=0)
            a[1].update(note=127, half=None, gate=24, tie=True, volume=127)
            b[0].update(note=0, half=None, gate=gate, tie=True, volume=127)
            b[1].update(note=0, half=0, gate=24, tie=True, volume=0)
            first_a, first_b, next_a, next_b = self.compare("both", 2)
            self.assertEqual([n["gate"] for n in first_a["notes"]], [min(12, gate)] * 2)
            self.assertEqual(first_b["notes"][0]["gate"], gate)
            self.assertIs(next_a["notes"][0]["tie"], gate >= 12)
            self.assertIs(next_b["notes"][0]["tie"], gate == 24)
            self.assertIs(next_b["notes"][1]["tie"], False)

    def test_maximum_output_after_skipping_the_first_seven_pads_on_every_lane(self):
        for unit in "ab":
            for part in ("synth", "kick", "snare", "hat"):
                row = self.project[unit][part]
                for i, pad in enumerate(row):
                    pad["active"] = i == 7
                if part == "synth":
                    row[7].update(note=127, half=127, tie=True, gate=24)
                else:
                    row[7].update(level=127, half=127, roll=4)
        both = self.compare("both", 32, start=65504)
        self.assertEqual(len(both), 64)
        for frame in both:
            self.assertEqual(set(frame["pads"].values()), {8})
            self.assertEqual((len(frame["notes"]), len(frame["hits"])), (2, 24))

    def test_rest_midpoint_pitch_change_and_skipped_pads(self):
        row = self.project["a"]["synth"]
        for pad in row:
            pad.update(active=True, note=72, half=None, tie=True, gate=24)
        row[1]["active"] = False
        row[2]["note"] = None
        row[4].update(note=None, half=0)
        row[5]["note"] = 0
        row[7]["tie"] = False
        frames = self.compare("a", 8)
        self.assertEqual([f["pads"]["synth"] for f in frames], [1, 3, 4, 5, 6, 7, 8, 1])
        self.assertEqual([n["tie"] for f in frames for n in f["notes"]],
                         [False, False, False, True, False, False, True])
        self.assertEqual(frames[3]["notes"], [dict(tick=12, pitch=0, gate=12, tie=False)])

    def test_rolls_collide_without_overwriting_other_parts_or_later_rests(self):
        parts = ("kick", "snare", "hat")
        for i, part in enumerate(parts):
            for pad, roll in zip(self.project["b"][part], (4, 1, 2, 3, 4, 4, 4, 4)):
                pad.update(active=True, level=i+1, half=127-i, roll=roll)
            self.project["b"][part][4].update(level=0, half=0)
            self.project["b"][part][5]["level"] = 0
            self.project["b"][part][6]["half"] = 0
        frames = self.compare("b", 32, start=65504)
        self.assertEqual([len(f["hits"]) for f in frames], [24, 6, 12, 18, 0, 12, 12, 24] * 4)
        self.assertEqual(frames[0]["hits"], [
            dict(tick=t, part=part, level=i+1 if t < 12 else 127-i)
            for t in range(0, 24, 3) for i, part in enumerate(parts)])

    def test_positioned_start_and_handoffs_reset_even_matching_held_notes(self):
        for unit in "ab":
            for pad in self.project[unit]["synth"]:
                pad.update(note=60, half=None, tie=True, gate=24)
        linked = self.compare("link", 26, start=65510)
        self.assertEqual([(f["index"], f["unit"]) for f in linked if not f["notes"][0]["tie"]],
                         [(65510, "a"), (65512, "b"), (65520, "a"), (65528, "b")])
        self.assertEqual(linked[-1]["local"], 32767)
        for mode in ("a", "b", "link", "both"):
            frames = self.compare(mode, 1, start=65535)
            self.assertFalse(any(f["notes"][0]["tie"] for f in frames))
        both = self.compare("both", 16, start=65520)
        self.assertEqual(both[::2], self.compare("a", 16, start=65520))
        self.assertEqual(both[1::2], self.compare("b", 16, start=65520))
        self.assertTrue(all(f["notes"][0]["tie"] for f in both[2:]))

    def test_invalid_inputs_never_start_the_cpu(self):
        with patch.object(tribe, "virtual_cpu") as cpu:
            for count, start in ((0, 0), (33, 0), (16, 65521), (1, 65536),
                                 (False, 0), (1, True), (1, -1), (1, 0.5), ("1", 0)):
                with self.assertRaises(ValueError):
                    tribe.run(self.project, count, start)
            with self.assertRaises(ValueError):
                tribe.run(dict(self.project, mode="both"), 33)
            for pad in self.project["b"]["hat"]:
                pad["active"] = False
            with self.assertRaises(ValueError):
                tribe.run(dict(self.project, mode="a"))
            self.project["b"]["hat"][0]["active"] = True
            self.project["b"]["hat"][-1]["roll"] = 0
            with self.assertRaises(ValueError):
                tribe.run(self.project)
            cpu.assert_not_called()

    def test_cross_check_reports_the_first_differing_frame(self):
        frames = tribe.check(self.project, 32, 7)
        frames[1]["volume"] ^= 1
        with patch.object(tribe, "run", return_value=frames):
            with self.assertRaisesRegex(RuntimeError, "Trace mismatch at 8, unit b"):
                tribe.check(self.project, 32, 7)
