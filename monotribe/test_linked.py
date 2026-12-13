"""Synthetic two-unit handoffs. No clock or instrument required."""

import unittest

from .linked import Linked, phase
from .sequence import example
from .synth import Note, Phrase, Step, example_phrase


class LinkedTests(unittest.TestCase):
    def setUp(self):
        self.pair = Linked(example("A"), example_phrase(), example("B"), example_phrase())

    def test_return_after_35_pairs_of_turns(self):
        pair = self.pair
        self.assertEqual(pair.cycle, 560)
        counters = {"A": 0, "B": 0}
        returns = []
        for i, turn in enumerate(pair.render(2 * pair.cycle)):
            unit = "AB"[i % 2]
            self.assertEqual((turn.start, turn.unit), (8*i, unit))
            if unit == "A" and not (counters["A"] % 40 or counters["B"] % 280):
                returns.append(turn.start)
            for j, frame in enumerate(turn.take.drums):
                step = counters[unit]
                self.assertEqual(phase(8*i+j), (unit, step))
                self.assertEqual(frame, example(unit).at(step))
                self.assertEqual(turn.take.synth_steps[j], step % 5 + 1)
                counters[unit] += 1
        self.assertEqual(returns, [0, 560])
        self.assertEqual(counters, {"A": 560, "B": 560})

    def test_mid_turn_start_and_late_seek(self):
        for base in (0, 16, 16 * 100000000):
            turns = self.pair.render(12, start=base+6)
            self.assertEqual([t.unit for t in turns], ["A", "B", "A"])
            self.assertEqual([len(t.take.drums) for t in turns], [2, 8, 2])
            self.assertEqual([t.take.drums[0].index for t in turns],
                             [base//2+6, base//2, base//2+8])
        self.assertEqual(self.pair.render(0), ())

    def test_ties_end_at_handoff_and_positioned_start(self):
        held = Phrase((Step(60, 24, tie=True),))
        pair = Linked(example("A"), held, example("B"), held)
        self.assertEqual(pair.cycle, 112)
        turns = pair.render(10, start=7)
        self.assertEqual([t.take.notes for t in turns],
                         [(Note(0, 24, 60),), (Note(0, 192, 60),), (Note(0, 24, 60),)])

    def test_midpoints_on_either_side_of_handoff(self):
        pair = Linked(example("A"), Phrase((Step(None, 24, half=60),)),
                      example("B"), Phrase((Step(72, 6, half=75),)))
        a, b = pair.render(2, start=7)
        self.assertEqual(a.take.notes, (Note(12, 12, 60),))
        self.assertEqual(b.take.notes, (Note(0, 6, 72), Note(12, 6, 75)))

    def test_invalid_inputs(self):
        for bad in (-1, 1.5, True, None):
            with self.assertRaises(ValueError):
                phase(bad)
            with self.assertRaises(ValueError):
                self.pair.render(bad)
            with self.assertRaises(ValueError):
                self.pair.render(0, bad)
        with self.assertRaises(ValueError):
            Linked(example("A"), None, example("B"), example_phrase())
