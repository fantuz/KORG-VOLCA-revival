"""Check the Monotribe experiment with a separate, sequential loop player."""

from itertools import cycle, product
import json
import unittest

from .sequence import Pattern, Sequencer, example


class MonotribeTests(unittest.TestCase):
    def test_rest_vs_omitted_step_over_56_positions(self):
        a, b = example("A"), example("B")
        self.assertEqual((a.cycle, b.cycle), (8, 56))
        self.assertEqual(a.hat, b.hat + (0,))
        self.assertEqual(a.at(7).levels[2], 0)
        self.assertEqual(b.at(7).levels[2], 68)
        for index in range(56):
            self.assertEqual(a.at(index).levels[:2], b.at(index).levels[:2])
            if index < 7:
                self.assertEqual(a.at(index), b.at(index))
        self.assertEqual([sum(p.at(i).levels[2] > 0 for i in range(56))
                          for p in (a, b)], [35, 40])
        self.assertEqual([b.at(i).steps[2] for i in range(0, 57, 8)],
                         [1, 2, 3, 4, 5, 6, 7, 1])
        self.assertEqual(b.at(56).steps, (1, 1, 1))

    def test_every_length_combination_against_three_independent_loops(self):
        for sizes in product(range(1, 9), repeat=3):
            parts = [tuple(range(1, n + 1)) for n in sizes]
            pattern = Pattern(*parts)
            reference = zip(*(cycle(part) for part in parts))
            visited = set()
            for index in range(pattern.cycle):
                steps = next(reference)
                self.assertNotIn(steps, visited)
                visited.add(steps)
                self.assertEqual(pattern.at(index).levels, steps)
                self.assertEqual(pattern.at(index).steps, steps)
            self.assertEqual(next(reference), (1, 1, 1))
            self.assertEqual(pattern.at(pattern.cycle).steps, (1, 1, 1))

    def test_two_aliases_can_share_music_and_play_independently(self):
        pattern = example("B")
        a, b = Sequencer("A", pattern), Sequencer("B", pattern)
        self.assertEqual((a.alias, b.alias), ("A", "B"))
        a.start()
        a.mute("hat")
        a.mute("kick")
        self.assertIsNone(b.advance())
        b.start()
        for index in range(9):
            muted = a.advance()
            normal = b.advance()
            self.assertEqual(muted.steps, normal.steps)
            self.assertEqual(normal, pattern.at(index))
            self.assertEqual(muted.levels, (0, normal.levels[1], 0))
        a.mute("hat", False)
        b.stop()
        self.assertEqual(a.advance().levels[2], 108)
        self.assertIsNone(b.advance())
        a.start()
        self.assertEqual(a.advance().levels, (0, 0, 68))

    def test_stop_resume_seek_and_fresh_start(self):
        player = Sequencer("B", example("B"))
        player.seek(55)
        self.assertIsNone(player.advance())
        player.resume()
        self.assertEqual(player.advance().steps, (8, 8, 7))
        player.stop()
        self.assertIsNone(player.advance())
        player.resume()
        self.assertEqual(player.advance(), example("B").at(56))
        player.seek(56 * 10**12 + 8)
        self.assertEqual(player.advance().steps, (1, 1, 2))
        player.start()
        self.assertEqual(player.advance().index, 0)

    def test_edited_json_round_trip_keeps_original_and_copy_independent(self):
        a = example("A")
        edited = a.to_dict()
        edited["hat"].pop()
        b = Pattern.from_dict(edited)
        edited["kick"][0] = 0
        self.assertEqual(b, example("B"))
        self.assertEqual(a, example("A"))
        for pattern in (a, b):
            data = json.loads(json.dumps(pattern.to_dict()))
            self.assertEqual(Pattern.from_dict(data), pattern)

    def test_reject_incomplete_or_invalid_drum_rows(self):
        valid = {"kick": [127], "snare": [1], "hat": [0]}
        self.assertEqual(Pattern.from_dict(valid).cycle, 1)
        for value in (None, {}, [[1]], "1", (1,), [], [1] * 9,
                      [True], [2.0], [-1], [128], [None]):
            with self.assertRaises(ValueError):
                Pattern.from_dict(dict(valid, kick=value))
        for data in ([], None, dict(valid, synth=[0]), {"hat": [12]}):
            with self.assertRaises(ValueError):
                Pattern.from_dict(data)

    def test_reject_invalid_controls_without_moving_or_muting(self):
        pattern = example("A")
        with self.assertRaises(ValueError):
            Sequencer(" ", pattern)
        with self.assertRaises(ValueError):
            Sequencer("A", pattern.to_dict())
        with self.assertRaises(ValueError):
            example("C")
        player = Sequencer("A", pattern)
        player.start()
        for invalid in (-1, True, 2.0, "1"):
            with self.assertRaises(ValueError):
                player.seek(invalid)
            with self.assertRaises(ValueError):
                pattern.at(invalid)
        with self.assertRaises(ValueError):
            player.mute("synth")
        with self.assertRaises(ValueError):
            player.mute("kick", 1)
        self.assertEqual(player.advance(), pattern.at(0))
