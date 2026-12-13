"""MIDI positioning and actual fourth-pass events, with no host MIDI ports."""

import unittest

from beats.conditions import Beats, Hit
from kick.rolls import Kick, Note
from .midi import CLOCK, CONTINUE, SPP, START, STOP, MidiClock, pointer
from .transport import Position, STEPS


def play(receiver, data):
    return [(offset, result) for offset, byte in enumerate(data)
            if (result := receiver.receive(byte)) is not None]


class MidiTests(unittest.TestCase):
    def test_pointer_bytes(self):
        for index, wire in ((0, "f2 00 00"), (127, "f2 7f 00"), (128, "f2 00 01"),
                            (16383, "f2 7f 7f")):
            self.assertEqual(pointer(index), bytes.fromhex(wire))
        for value in (True, -1, 16384, 1.0):
            with self.assertRaises(ValueError):
                pointer(value)

    def test_clock_boundaries(self):
        for divisor in (1, 2, 4):
            clock = MidiClock(divisor=divisor)
            self.assertEqual(play(clock, [CLOCK, CLOCK, START]), [])
            rows = play(clock, [CLOCK] * 24)
            self.assertEqual([i for i, _ in rows], list(range(0, 24, 6 * divisor)))
            self.assertEqual(rows[0][1], Position(0, 1, 1))
            self.assertEqual(clock.phase, 0)

    def test_stop_continue_fraction_and_start(self):
        for consumed in range(1, 7):
            clock = MidiClock([3, 11])
            play(clock, [START] + [CLOCK] * consumed)
            self.assertEqual(play(clock, [STOP, STOP, CLOCK, CLOCK, CONTINUE]), [])
            self.assertEqual(play(clock, [CLOCK] * (7 - consumed)),
                             [(6 - consumed, Position(1, 1, 11))])
            self.assertEqual(play(clock, [STOP, START, CLOCK]), [(2, Position(0, 1, 3))])

    def test_interleaved_bytes_and_cancelled_seek(self):
        clock = MidiClock()
        self.assertEqual(play(clock, [SPP, 1, CLOCK, 0xFE, 1, CONTINUE, CLOCK]),
                         [(6, Position(129, 9, 2))])
        self.assertEqual(play(clock, [START, CONTINUE, SPP, 0, 0] + [CLOCK] * 6),
                         [(10, Position(130, 9, 3))])
        data = [STOP, SPP, 2, 0x90, 40, 100, 0, 0, CONTINUE] + [CLOCK] * 6
        self.assertEqual(play(clock, data), [(14, Position(131, 9, 4))])

    def test_divided_seek_preserves_unplayed_fraction(self):
        clock = MidiClock(divisor=4)
        self.assertEqual(play(clock, pointer(7) + bytes([CONTINUE] + [CLOCK] * 7)),
                         [(10, Position(2, 1, 3))])

    def test_fourth_pass_snare_and_roll_after_locate(self):
        for active, cases in (
            (STEPS, [(0, 1, 1), (47, 3, 16), (48, 4, 1), (61, 4, 14), (63, 4, 16), (64, 5, 1)]),
            ((2, 5, 16), [(8, 3, 16), (9, 4, 2), (11, 4, 16), (12, 5, 2)]),
        ):
            beats = Beats([Hit(n, "snare") for n in (14, 15, 16)], active)
            for n in (14, 15, 16):
                beats.condition("snare", n, "fourth")
            kick = Kick([Note(n, roll="3/1" if n == 16 else None) for n in active], active)
            kick.condition(16, "fourth")
            drum, bass_drum = MidiClock(player=beats), MidiClock(player=kick)
            for index, loop, step in cases:
                data = bytes([STOP]) + pointer(index) + bytes([CONTINUE, CLOCK])
                with self.subTest(steps=active, index=index):
                    hits = play(drum, data)[0][1]
                    hit, = play(bass_drum, data)[0][1]
                    self.assertEqual((hit.index, hit.pass_number, hit.step), (index, loop, step))
                    self.assertEqual(bool(hits), loop == 4 and step >= 14)
                    self.assertEqual(hit.roll, "3/1" if (loop, step) == (4, 16) else None)
            # Play through the first shortened or normal fill without re-seeking.
            data = [STOP, START] + [CLOCK] * (6 * len(active) * 5)
            self.assertEqual([e.index for _, events in play(drum, data) for e in events],
                             [3 * len(active) + i for i, n in enumerate(active) if n >= 14])
            self.assertEqual([e.index for _, events in play(bass_drum, data) for e in events if e.roll],
                             [4 * len(active) - 1])

    def test_internal_and_invalid_inputs(self):
        clock = MidiClock(source="internal")
        self.assertEqual(play(clock, pointer(61) + bytes([START, CLOCK, STOP, CONTINUE, CLOCK])), [])
        self.assertFalse(clock.running)
        for value in (256, -1, True, "FA"):
            with self.assertRaises(ValueError):
                clock.receive(value)
        for options in (dict(source="external"), dict(divisor=True), dict(divisor=3),
                        dict(active_steps=[]), dict(active_steps=[1], player=Kick())):
            with self.assertRaises(ValueError):
                MidiClock(**options)
        for index in (-1, 1.5, True):
            with self.assertRaises(ValueError):
                clock.transport.seek(index)
