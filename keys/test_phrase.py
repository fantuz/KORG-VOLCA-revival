import unittest

from .phrase import Frame, PhrasePlayer, example


C = (48, 52, 55)
F = (53, 57, 60)


class PhraseTests(unittest.TestCase):
    def test_intentional_shift_overrides_voicing_and_returns_to_written_register(self):
        p = PhrasePlayer(nearest=True)
        p.play(Frame(0, C))
        p.hold(12)
        raised = p.play(Frame(19, C, tie=True))
        self.assertEqual(raised.pitches, (60, 64, 67))
        self.assertEqual(len(raised.events), 6)
        p.lift()
        self.assertEqual(p.play(Frame(26)).pitches, raised.pitches)
        self.assertEqual(p.play(Frame(37, C)).pitches, C)
        self.assertEqual(p.play(Frame(45, F)).pitches, (48, 53, 57))

    def test_shift_limits_and_recording_clear(self):
        p = PhrasePlayer(nearest=True)
        p.hold(7)
        high = (116, 120, 123)
        self.assertEqual(p.play(Frame(1, high)).pitches, high)
        self.assertEqual(p.play(Frame(2, C)).pitches, (55, 59, 62))
        self.assertEqual(p.play(Frame(3, C), recording=True).pitches, C)
        p.hold(-5)
        self.assertEqual(p.play(Frame(4, F), recording=True).pitches, F)
        self.assertEqual(p.play(Frame(5, C)).pitches, C)
        p.hold(5)
        p.stop(6)
        self.assertEqual(p.play(Frame(7, F)).pitches, F)

    def test_opt_in_and_exact_pitch_ties(self):
        plain = PhrasePlayer()
        near = PhrasePlayer(nearest=True)
        for player, expected, count in ((plain, F, 6), (near, (48, 53, 57), 4)):
            player.play(Frame(3, C))
            row = player.play(Frame(99, F, tie=True))
            self.assertEqual(row.pitches, expected)
            self.assertEqual(len(row.events), count)
            self.assertEqual([e.action for e in row.events],
                             ["off"] * (count // 2) + ["on"] * (count // 2))
            self.assertEqual({e.tick for e in row.events}, {99})

    def test_held_notes_across_loop_and_motion(self):
        rows = list(example())
        self.assertEqual([r.tick for r in rows], [3, 29, 37, 71, 99, 125, 133, 167, 192])
        self.assertEqual(rows[1].motion, (("cutoff", 64),))
        self.assertEqual(rows[1].events, ())
        self.assertEqual(rows[1].pitches, C)
        self.assertEqual(rows[3].pitches, (48, 52, 57))
        self.assertEqual([(e.action, e.pitch) for e in rows[4].events],
                         [("off", 57), ("on", 55)])
        # C stays on the same voice and token for both passes, including wrap.
        root = [e for row in rows for e in row.events if e.pitch == 48]
        self.assertEqual([(e.tick, e.action, e.voice, e.token) for e in root],
                         [(3, "on", 1, 1), (192, "off", 1, 1)])

    def test_repeated_pitches_match_only_once(self):
        p = PhrasePlayer(nearest=True)
        initial = p.play(Frame(0, (51, 51, 55)))
        row = p.play(Frame(9, (51, 55), tie=True))
        self.assertEqual([e.token for e in row.events], [initial.events[1].token])
        self.assertEqual(p.play(Frame(10, (51, 55), tie=True)).events, ())
        self.assertEqual(len(p.play(Frame(11, (51, 55))).events), 4)

    def test_rest_and_stop_forget_voicing(self):
        p = PhrasePlayer(nearest=True)
        p.play(Frame(0, C))
        rest = p.play(Frame(1, (), tie=True))
        self.assertEqual([e.action for e in rest.events], ["off"] * 3)
        self.assertEqual(p.play(Frame(2, F)).pitches, F)
        self.assertEqual(len(p.stop(3)), 3)
        self.assertEqual(p.stop(3), ())
        self.assertEqual(p.play(Frame(4, C, tie=True)).pitches, C)

    def test_recording_passes_written_notes_and_motion(self):
        p = PhrasePlayer(nearest=True)
        p.play(Frame(1, C))
        p.play(Frame(11, F, tie=True))
        incoming = Frame(17, F, tie=True, motion=(("attack", 12), ("cutoff", 87)))
        row = p.play(incoming, recording=True)
        self.assertEqual([e.action for e in row.events], ["off"] * 3 + ["on"] * 3)
        self.assertEqual(row.pitches, F)
        self.assertEqual((row.motion, row.tick), (incoming.motion, 17))
        self.assertEqual(p.play(Frame(27, C), recording=True).pitches, C)
        self.assertEqual(len(p.play(Frame(29)).events), 3)
        self.assertEqual(p.play(Frame(30, F)).pitches, F)

    def test_edge_notes_and_wide_voicings(self):
        for notes in ((0, 3, 7), (120, 124, 127), (12, 24, 28), (12, 30, 43)):
            p = PhrasePlayer(nearest=True)
            p.play(Frame(0, C))
            row = p.play(Frame(1, notes))
            self.assertEqual(sorted(n % 12 for n in notes), sorted(n % 12 for n in row.pitches))
            self.assertTrue(all(0 <= n <= 127 for n in row.pitches))
            if max(notes) - min(notes) >= 12:
                self.assertEqual(row.pitches, notes)

    def test_invalid_input_cannot_lose_a_gate(self):
        p = PhrasePlayer(nearest=True)
        p.play(Frame(100, C))
        p.play(Frame(103, motion=(("cutoff", 2),)))
        for bad in (Frame(1, F), Frame(124, (300,)), Frame(124, (1, 2, 3, 4))):
            with self.assertRaises(ValueError):
                p.play(bad, recording=True)
        with self.assertRaises(ValueError):
            p.stop(102)
        self.assertEqual(p.play(Frame(104, C, tie=True)).events, ())
        self.assertEqual(len(p.stop(105)), 3)
