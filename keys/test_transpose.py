import unittest

from .transpose import Event, MomentaryTranspose, example


class KeysTransposeTests(unittest.TestCase):
    def setUp(self):
        self.player = MomentaryTranspose()

    def test_three_pass_example(self):
        events = list(example())
        self.assertEqual([event.tick for event in events[::3]], [3, 81, 99, 177, 195, 273])
        self.assertEqual([event.pitch for event in events],
                         [48, 52, 55] * 2 + [55, 59, 62] * 2 + [48, 52, 55] * 2)

    def test_shift_applies_only_to_new_attacks(self):
        p = self.player
        a, = p.attack(0, [62])
        p.hold(-5)
        b, = p.attack(7, [67])
        p.lift()
        self.assertEqual((a.pitch, b.pitch), (62, 62))
        self.assertNotEqual(a.voice, b.voice)
        self.assertEqual(p.release(18, b.token), (Event(18, "off", b.voice, 62, b.token),))
        self.assertEqual(p.release(23, a.token), (Event(23, "off", a.voice, 62, a.token),))

    def test_chord_boundaries_and_phrase_immutability(self):
        for shift in range(-12, 13):
            for root in range(121):
                phrase = [root, root + 4, root + 7]
                p = MomentaryTranspose()
                p.hold(shift)
                chord = p.attack(0, phrase)
                effective = shift if 0 <= root + shift <= 120 else 0
                self.assertEqual(phrase, [root, root + 4, root + 7])
                self.assertEqual([e.pitch for e in chord], [n + effective for n in phrase])

    def test_voice_reuse_and_late_release(self):
        p = self.player
        original = p.attack(1, [48, 52, 55])
        off, new = p.attack(8, [60])
        self.assertEqual(off, Event(8, "off", 1, 48, original[0].token))
        self.assertEqual((new.voice, new.action), (1, "on"))
        self.assertEqual(p.release(11, original[0].token), ())
        self.assertEqual([e.pitch for e in p.stop(15)], [52, 55, 60])

    def test_stop_flushes_shift_and_stale_tokens(self):
        p = self.player
        p.hold(12)
        old = p.attack(0, [36, 43])
        self.assertEqual([e.pitch for e in p.stop(1)], [48, 55])
        self.assertEqual(p.stop(1), ())
        new, = p.attack(2, [36])
        self.assertEqual(new.pitch, 36)
        self.assertEqual(p.release(5, old[0].token), ())
        self.assertEqual(p.stop(6)[0].token, new.token)

    def test_invalid_events_do_not_displace_sounding_notes(self):
        p = self.player
        original = p.attack(1, [48, 52, 55])
        for bad in ([], [1, 2, 3, 4], [128], [True], [2.3]):
            with self.assertRaises(ValueError):
                p.attack(10, bad)
        for shift in (-13, 13, 1.2, False):
            with self.assertRaises(ValueError):
                p.hold(shift)
        with self.assertRaises(ValueError):
            p.stop(0)
        self.assertEqual([e.token for e in p.stop(2)], [e.token for e in original])
