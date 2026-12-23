"""Physical pad retention and tick-level playback for the two-unit experiment."""

from itertools import cycle, islice
import json
import unittest

from .panel import example_project, render, validate
from .sequence import PARTS, example
from .synth import Note, example_phrase


class PanelTests(unittest.TestCase):
    def setUp(self):
        self.project = example_project()
        self.a = self.project["a"]
        self.b = self.project["b"]

    def test_round_trip_preserves_disabled_material_without_aliasing(self):
        project = json.loads(json.dumps(self.project))
        self.assertEqual(project, self.project)
        frames = render(project, 16)
        self.assertEqual(project, self.project)
        self.assertEqual(json.loads(json.dumps(frames)), frames)
        frames[0]["notes"][0]["pitch"] = 0
        frames[0]["pads"]["hat"] = 7
        frames[0]["hits"][0]["level"] = 0
        self.assertEqual(project, self.project)
        self.assertEqual(frames[5]["notes"][0]["pitch"], 72)
        project["b"]["hat"][-1]["active"] = True
        project["a"]["synth"][5]["active"] = True
        new = render(project, 16)
        self.assertEqual(new[5]["notes"][0]["pitch"], 67)
        self.assertEqual(new[15]["pads"]["hat"], 8)
        self.assertEqual([(h["tick"], h["level"]) for h in new[15]["hits"]
                          if h["part"] == "hat"], [(0, 78), (6, 78), (12, 48), (18, 48)])
        self.assertEqual(self.project, example_project())

    def test_demo_recovers_the_existing_phrase_and_drum_levels(self):
        self.project["mode"] = "a"
        merged = []
        for frame in render(self.project, 40):
            i = frame["index"]
            at_zero = {h["part"]: h["level"] for h in frame["hits"] if h["tick"] == 0}
            self.assertEqual(tuple(at_zero.get(part, 0) for part in PARTS), example("A").at(i).levels)
            for n in frame["notes"]:
                tick = 24 * i + n["tick"]
                if n["tie"]:
                    previous = merged.pop()
                    self.assertEqual(tick, previous.tick + previous.duration)
                    self.assertEqual(n["pitch"], previous.pitch)
                    merged.append(Note(previous.tick, previous.duration + n["gate"], n["pitch"]))
                else:
                    merged.append(Note(tick, n["gate"], n["pitch"]))
        self.assertEqual(tuple(merged), example_phrase().notes(40))

    def test_arbitrary_active_pad_masks_include_rests_and_skip_holes(self):
        self.project["mode"] = "b"
        for bits in range(1, 256):
            positions = [j for j in range(1, 9) if bits & (1 << (j - 1))]
            for j, pad in enumerate(self.b["hat"], 1):
                pad["active"] = j in positions
            played = render(self.project, 17)
            self.assertEqual([f["pads"]["hat"] for f in played], list(islice(cycle(positions), 17)))
            self.assertEqual([f["pads"]["synth"] for f in played], list(islice(cycle(range(1, 6)), 17)))
            for frame in played:
                if frame["pads"]["hat"] == 2:  # Enabled rest consumes its position.
                    self.assertFalse(any(h["part"] == "hat" for h in frame["hits"]))

    def test_roll_ticks_levels_and_equal_time_order(self):
        for roll, ticks in ((1, [0]), (2, [0, 6]), (3, [0, 4, 8]), (4, [0, 3, 6, 9])):
            for i, part in enumerate(PARTS):
                self.a[part][0].update(level=66+i, half=96+i, roll=roll)
            frame, = render(self.project, 1)
            hits = [(h["tick"], h["part"], h["level"]) for h in frame["hits"]]
            self.assertEqual(hits, [(offset + tick, part, level+i)
                                    for offset, level in ((0, 66), (12, 96))
                                    for tick in ticks for i, part in enumerate(PARTS)])
        self.a["kick"][0].update(level=0, half=127)
        frame, = render(self.project, 1)
        self.assertEqual([h["tick"] for h in frame["hits"] if h["part"] == "kick"],
                         [12, 15, 18, 21])

    def test_full_link_cycle_and_seek_preserve_local_positions(self):
        frames = render(self.project, 561)
        local = {"a": 0, "b": 0}
        for i, frame in enumerate(frames):
            unit = "a" if i % 16 < 8 else "b"
            j = local[unit]
            self.assertEqual((frame["index"], frame["unit"], frame["local"]), (i, unit, j))
            self.assertEqual(frame["pads"], dict(synth=j % 5 + 1, kick=j % 8 + 1,
                                                 snare=j % 8 + 1, hat=j % (8 if unit == "a" else 7) + 1))
            local[unit] += 1
        self.assertEqual(frames[-1], dict(frames[0], index=560, local=280))
        start = 560 * 10**8
        self.assertEqual(render(self.project, 1, start)[0],
                         dict(frames[0], index=start, local=start // 2))
        self.assertEqual(render(self.project, 0, start), [])

    def test_ties_at_positioned_start_both_units_and_handoff(self):
        for unit in (self.a, self.b):
            for pad in unit["synth"]:
                pad.update(note=0, half=None, gate=24, tie=True)
        linked = render(self.project, 13, start=6)
        self.assertEqual([f["index"] for f in linked if not f["notes"][0]["tie"]], [6, 8, 16])
        both = render(dict(self.project, mode="both"), 13, start=6)
        self.assertEqual([f["unit"] for f in both], ["a", "b"] * 13)
        for i, unit in enumerate(("a", "b")):
            solo = render(dict(self.project, mode=unit), 13, start=6)
            self.assertEqual(both[i::2], solo)
            self.assertEqual([f["notes"][0]["tie"] for f in solo], [False] + [True] * 12)

    def test_only_a_touching_gate_can_carry_across_volume_changes(self):
        first, second = self.a["synth"][:2]
        first.update(note=127, half=0, volume=0)
        second.update(note=0, volume=127)
        for gate in range(1, 25):
            first["gate"] = gate
            left, right = render(self.project, 2)
            self.assertEqual((left["volume"], right["volume"]), (0, 127))
            self.assertEqual(left["notes"], [
                dict(tick=0, pitch=127, gate=min(12, gate), tie=False),
                dict(tick=12, pitch=0, gate=min(12, gate), tie=False)])
            self.assertIs(right["notes"][0]["tie"], gate >= 12)
        first.update(note=None, half=1)
        self.assertFalse(render(self.project, 2)[1]["notes"][0]["tie"])
        first["half"] = 0
        self.assertTrue(render(self.project, 2)[1]["notes"][0]["tie"])

    def test_reject_bad_project_and_transport(self):
        for bad in (None, [], {}, dict(self.project, format="other"), dict(self.project, extra=0),
                    dict(self.project, a=None), dict(self.project, mode=[]), dict(self.project, mode="A")):
            with self.assertRaises(ValueError):
                validate(bad)
        for value in (-1, False, 1.0, "1", None):
            with self.assertRaises(ValueError):
                render(self.project, value)
            with self.assertRaises(ValueError):
                render(self.project, 1, value)
        for value in (True, 39, 241, 120.0, "120"):
            with self.assertRaises(ValueError):
                render(dict(self.project, bpm=value), 0)
        for value in (40, 240):
            validate(dict(self.project, bpm=value))

    def test_reject_bad_settings_even_on_hidden_pads_of_idle_unit(self):
        self.project["mode"] = "a"
        for part in ("synth", *PARTS):
            row = self.b[part]
            for value in (None, tuple(row), row[1:], row + [row[0]],
                          [dict(p, active=False) for p in row], row[:-1] + [{}]):
                with self.assertRaises(ValueError):
                    validate(dict(self.project, b=dict(self.b, **{part: value})))
        for obj, changes in (
            (self.b["tone"], dict(wave="pulse", env=None, cutoff=10001, extra="x")),
            (self.b["tone"], dict(cutoff=99)),
            (self.b["synth"][-1], dict(gate=25, active=1, note=False, half=128, volume=-1, tie=0)),
            (self.b["hat"][-1], dict(level=True, half=128, roll=0, active=0, extra=None)),
            (self.b["hat"][-1], dict(level=-1, half=0.5, roll=5)),
            (self.b["hat"][-1], dict(roll=True)),
        ):
            for key, value in changes.items():
                original = obj.copy()
                obj[key] = value
                with self.assertRaises(ValueError):
                    render(self.project, 0)
                obj.clear()
                obj.update(original)
