import unittest

from .conditions import Beats, Hit, NOTES, example


class BeatsTests(unittest.TestCase):
    def test_eight_pass_phrase(self):
        events = list(example(8))
        self.assertEqual(len(events), 46)
        for n in range(1, 9):
            sounding = [e for e in events if e.pass_number == n]
            expected = [(step, "kick") for step in (1, 5, 9, 13)]
            expected.append((11, "open_hat") if n % 2 else (13, "clap"))
            if n in (4, 8):
                expected.extend((s, "snare") for s in (14, 15, 16))
            self.assertCountEqual([(e.step, e.part) for e in sounding], expected)
            for event in sounding:
                self.assertEqual(event.index, (n - 1) * 16 + event.step - 1)

    def test_no_rules_pass_all_parts(self):
        player = Beats([Hit(3, part) for part in NOTES], [3])
        player.transport.start()
        for _ in range(4):
            self.assertCountEqual([e.note for e in player.advance()],
                                  [36, 38, 43, 50, 42, 46, 39, 75, 67, 49])

    def test_gate_is_per_hit_and_precedes_stutter(self):
        pattern = (Hit(2, "snare", (50, 63)), Hit(4, "snare", (10, 12)), Hit(4, "kick"))
        player = Beats(pattern, [2, 4])
        player.condition("snare", 4, "even")
        player.transport.start()
        for n in range(1, 5):
            self.assertEqual(player.advance()[0].stutter, (50, 63))
            events = player.advance()
            self.assertEqual([e.note for e in events], [38, 36] if n % 2 == 0 else [36])
            self.assertEqual([e.stutter for e in events if e.part == "snare"],
                             [(10, 12)] if n % 2 == 0 else [])
        self.assertEqual(pattern[1], Hit(4, "snare", (10, 12)))

    def test_active_rests_pause_restart_and_load(self):
        pattern = (Hit(1, "clap"), Hit(16, "snare"))
        player = Beats(pattern, [4, 16])
        player.condition("snare", 16, "even")
        player.transport.start()
        self.assertEqual([player.advance() for _ in range(3)], [(), (), ()])
        player.transport.stop()
        self.assertEqual(player.advance(), ())
        player.transport.resume()
        self.assertEqual(player.advance()[0].index, 3)
        player.transport.start()
        self.assertEqual([player.advance(), player.advance()], [(), ()])
        player.load(pattern, [16])
        hit, = player.advance()
        self.assertEqual((hit.note, hit.pass_number, hit.index), (38, 1, 0))

    def test_bad_edits_leave_pattern_intact(self):
        player = Beats([Hit(1, "crash")])
        with self.assertRaises(ValueError):
            player.condition("crash", 1, "fifth")
        with self.assertRaises(ValueError):
            player.condition("snare", 1, "odd")
        with self.assertRaises(ValueError):
            player.load([Hit(1, "clap"), Hit(1, "clap")])
        with self.assertRaises(ValueError):
            Hit(2, "triangle")
        with self.assertRaises(ValueError):
            Hit(4, "kick", (43, 128))
        player.transport.start()
        self.assertEqual(player.advance()[0].part, "crash")

    def test_recording_hears_original_hits_without_resetting_phase(self):
        player = Beats([Hit(5, "snare", (70, 123))], [5])
        player.condition("snare", 5, "fourth")
        player.transport.start()
        with self.assertRaises(ValueError):
            player.advance(recording="off")
        self.assertEqual(player.advance(), ())
        event, = player.advance(recording=True)
        self.assertEqual((event.pass_number, event.stutter), (2, (70, 123)))
        with self.assertRaises(ValueError):
            player.load([event])
        self.assertEqual(player.advance(), ())
        self.assertEqual(player.advance()[0].pass_number, 4)
