import unittest

from .rolls import Kick, Note, ROLLS, example


class KickTests(unittest.TestCase):
    def test_eight_pass_phrase(self):
        events = list(example(8))
        self.assertEqual(len(events), 40)
        self.assertEqual([(e.index, e.roll) for e in events if e.roll],
                         [(63, "3/1"), (127, "3/1")])
        self.assertEqual([e.index for e in events if e.accent], list(range(0, 128, 16)))
        self.assertEqual([e.step for e in events], [1, 5, 9, 13, 16] * 8)

    def test_default_matches_all_roll_timings(self):
        notes = [Note(i, pitch=36 + i, roll=rate) for i, rate in enumerate(ROLLS, 1)]
        player = Kick(notes, range(1, 7))
        player.transport.start()
        for _ in range(4):
            for original in notes:
                event, = player.advance()
                self.assertEqual((event.pitch, event.roll), (original.pitch, original.roll))

    def test_touch_has_priority_and_does_not_latch(self):
        original = Note(9, pitch=43, accent=True, roll="2/1")
        player = Kick([original], [9])
        player.condition(9, "even")
        player.transport.start()
        for live, expected in [(None, None), ("4/3", "4/3"), ("1/2", "1/2"),
                               (None, "2/1"), (None, None)]:
            event, = player.advance(touch_roll=live)
            self.assertEqual((event.pitch, event.accent, event.roll), (43, True, expected))
        self.assertEqual(original, Note(9, pitch=43, accent=True, roll="2/1"))

    def test_live_roll_cannot_add_notes_in_rests(self):
        player = Kick([Note(1), Note(2)], [1, 3])
        player.transport.start()
        self.assertEqual(player.advance("1/2")[0].roll, "1/2")
        self.assertEqual(player.advance("1/2"), ())
        self.assertIsNone(player.advance()[0].roll)

    def test_pause_restart_and_load(self):
        notes = [Note(12, roll="1/4")]
        player = Kick(notes, [12])
        player.condition(12, "fourth")
        player.transport.start()
        for _ in range(3):
            self.assertIsNone(player.advance()[0].roll)
        player.transport.stop()
        self.assertEqual(player.advance("3/1"), ())
        player.transport.resume()
        self.assertEqual(player.advance()[0].roll, "1/4")
        player.transport.start()
        self.assertIsNone(player.advance()[0].roll)
        player.load(notes, [12])
        self.assertEqual(player.advance()[0].roll, "1/4")

    def test_invalid_inputs_do_not_mutate_or_advance(self):
        player = Kick([Note(1), Note(2, roll="1/1")])
        player.transport.start()
        with self.assertRaises(ValueError):
            player.condition(1, "odd")
        with self.assertRaises(ValueError):
            player.condition(2, "never")
        with self.assertRaises(ValueError):
            player.load([Note(1), Note(1)])
        with self.assertRaises(ValueError):
            Note(2, pitch=128)
        with self.assertRaises(ValueError):
            player.advance("4/4")
        self.assertEqual(player.advance()[0].index, 0)

    def test_touch_across_wrap_then_release_during_recording(self):
        player = Kick([Note(4, roll="1/2"), Note(12, roll="3/1")], [4, 12])
        for step in (4, 12):
            player.condition(step, "fourth")
        player.transport.start()
        with self.assertRaises(ValueError):
            player.advance(recording="off")
        self.assertIsNone(player.advance()[0].roll)
        for step in (12, 4):
            event, = player.advance("4/3", recording=True)
            self.assertEqual((event.step, event.roll), (step, "4/3"))
        with self.assertRaises(ValueError):
            player.load([event])
        event, = player.advance(recording=True)
        self.assertEqual((event.pass_number, event.roll), (2, "3/1"))
        self.assertEqual([player.advance()[0].roll for _ in range(4)],
                         [None, None, "1/2", "3/1"])
