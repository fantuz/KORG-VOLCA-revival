"""Timing, editing and independent loop lengths for the synth reference."""

from itertools import cycle
import json
import unittest

from .sequence import Pattern, example
from .synth import Note, Phrase, Step, example_phrase


class SynthTests(unittest.TestCase):
    def test_example_and_detached_json_copy(self):
        phrase = example_phrase()
        data = phrase.to_list()
        clone = Phrase.from_list(json.loads(json.dumps(data)))
        data[0]["note"] = None
        self.assertEqual(phrase, clone)
        self.assertEqual(phrase.notes(5), (
            Note(0, 32, 72), Note(60, 9, 67), Note(72, 8, 70), Note(84, 8, 75)))

    def test_phase_returns_with_either_drum_pattern(self):
        phrase = example_phrase()
        for unit, length in (("A", 40), ("B", 280)):
            drums = example(unit)
            take = phrase.with_drums(drums, length + 1)
            self.assertEqual(take.cycle, length)
            self.assertEqual(take.notes, phrase.notes(length + 1))
            expected = cycle((1, 2, 3, 4, 5))
            together = []
            for frame, synth in zip(take.drums, take.synth_steps, strict=True):
                self.assertEqual(synth, next(expected))
                if frame.steps == (1, 1, 1) and synth == 1:
                    together.append(frame.index)
            self.assertEqual(together, [0, length])
            positioned = phrase.with_drums(drums, 3, start=length - 2)
            self.assertEqual(positioned.drums, take.drums[-3:])
            self.assertEqual(positioned.synth_steps, (4, 5, 1))
            self.assertEqual(positioned.notes[-1], Note(48, 24, 72))
            self.assertEqual(Pattern.from_dict(drums.to_dict()), drums)

    def test_all_gate_lengths_preserve_rests_and_midpoint(self):
        for gate in range(1, 25):
            phrase = Phrase((Step(None, gate), Step(0, gate), Step(127, gate, half=0),
                             Step(None, gate, tie=True, half=1)))
            short = min(gate, 12)
            self.assertEqual(phrase.notes(4), (
                Note(24, gate, 0), Note(48, short, 127),
                Note(60, short, 0), Note(84, short, 1)))

    def test_tie_requires_same_pitch_without_gap(self):
        phrase = Phrase((Step(51, 23), Step(51, 24, tie=True),
                         Step(52, 24, tie=True), Step(None, 8), Step(52, 24, tie=True),
                         Step(52, 24), Step(52, 6, tie=True)))
        self.assertEqual(phrase.notes(7), (
            Note(0, 23, 51), Note(24, 24, 51), Note(48, 24, 52),
            Note(96, 24, 52), Note(120, 30, 52)))

    def test_midpoint_reattacks_and_can_carry_into_next_main(self):
        phrase = Phrase((Step(60, 24, tie=True, half=60), Step(60, 24, tie=True)))
        self.assertEqual(phrase.notes(3), (
            Note(0, 12, 60), Note(12, 48, 60), Note(60, 12, 60)))
        self.assertEqual(phrase.notes(2, start=1), (Note(0, 36, 60), Note(36, 12, 60)))

    def test_full_tie_chain_has_defined_start_and_end(self):
        phrase = Phrase((Step(72, 24, tie=True),))
        self.assertEqual(phrase.notes(64, start=10**12), (Note(0, 1536, 72),))
        self.assertEqual(phrase.notes(0), ())
        self.assertEqual(example_phrase().notes(1, start=1), (Note(0, 8, 72),))

    def test_invalid_rows_and_lengths(self):
        row = example_phrase().to_list()[0]
        for data in (None, (row,), [], [row] * 9, [None], [{}], [dict(row, level=89)]):
            with self.assertRaises(ValueError):
                Phrase.from_list(data)
        for field, values in (("note", (-1, True, 1.0, 128)),
                              ("half", (127.0, False, -1, "72", 128)),
                              ("gate", (0, 25, 0.5, None, True)),
                              ("tie", (None, 1, "false"))):
            for value in values:
                with self.assertRaises(ValueError):
                    Phrase.from_list([{**row, field: value}])
        for invalid in (-1, True, "1", 2.0):
            with self.assertRaises(ValueError):
                example_phrase().notes(invalid)
            with self.assertRaises(ValueError):
                example_phrase().notes(1, start=invalid)
        with self.assertRaises(ValueError):
            example_phrase().with_drums({}, 4)
