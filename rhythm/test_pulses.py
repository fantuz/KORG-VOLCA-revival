"""Offline drum scheduling with synthetic MIDI clocks."""

import unittest

from beats.conditions import Beats, Hit
from kick.rolls import Kick, Note
from .midi import CLOCK, CONTINUE, START, STOP, pointer
from .pulses import DrumClock


def run(clock, ticks=6, **controls):
    return [p for _ in range(ticks) for p in clock.receive(CLOCK, **controls)]


class PulseTests(unittest.TestCase):
    def test_filter_before_repeats_and_preserve_per_part_gain(self):
        player = Beats([Hit(4, "kick"), Hit(4, "snare", (48, 92)),
                        Hit(4, "clap", (96, 127))], [4])
        player.condition("snare", 4, "even")
        clock = DrumClock(player)
        clock.receive(START)
        self.assertEqual([(p.event.part, p.offset) for p in run(clock)],
                         [("kick", 0), ("clap", 0), ("clap", 3)])
        snare = [p for p in run(clock) if p.event.part == "snare"]
        self.assertEqual([p.offset for p in snare], [0, 2, 4])
        self.assertEqual([p.gain for p in snare], [1.0, 92/127, (92/127)**2])
        self.assertTrue(all(p.event.pass_number == 2 for p in snare))
        self.assertEqual(len(run(clock, recording=True)), 6)

    def test_roll_keeps_hit_and_live_control_is_sampled_on_boundary(self):
        player = Kick([Note(1, 43, accent=True, roll="3/1")], [1])
        player.condition(1, "fourth")
        clock = DrumClock(player)
        clock.receive(START)
        events = run(clock) + run(clock, 1, touch_roll="2/1") + run(clock, 5)
        events += run(clock, recording=True) + run(clock) + run(clock)
        self.assertEqual([(p.event.pass_number, p.offset) for p in events],
                         [(1, 0), (2, 0), (2, 3), (3, 0), (3, 2), (3, 4),
                          (4, 0), (4, 2), (4, 4), (5, 0)])
        self.assertTrue(all(p.event.accent and p.event.pitch == 43 for p in events))

    def test_stop_cancels_all_remaining_repeats_even_after_continue(self):
        for player in (Kick([Note(1, roll="3/1")], [1]),
                       Beats([Hit(1, "clap", (48, 64))], [1])):
            clock = DrumClock(player)
            for phase in range(1, 7):
                clock.receive(START)
                self.assertEqual([p.offset for p in run(clock, phase)], list(range(0, phase, 2)))
                self.assertFalse(clock.receive(STOP))
                self.assertFalse(run(clock))
                clock.receive(CONTINUE)
                self.assertFalse(run(clock, 6 - phase))
                self.assertEqual([p.offset for p in run(clock)], [0, 2, 4])
                clock.receive(STOP)

    def test_fourth_pass_seek_active_rest_and_interleaved_bytes(self):
        player = Kick([Note(16, roll="2/1")], [2, 5, 16])
        player.condition(16, "fourth")
        clock = DrumClock(player)
        for byte in pointer(11) + bytes([CONTINUE]):
            self.assertFalse(clock.receive(byte))
        first, = run(clock, 1)
        self.assertEqual((first.event.pass_number, first.event.step, first.offset), (4, 16, 0))
        for byte in (0x90, 42, 0xFE, 100):
            self.assertFalse(clock.receive(byte))
        self.assertEqual([p.offset for p in run(clock, 5)], [3])
        self.assertFalse(run(clock, 12, touch_roll="3/1"))

    def test_edit_active_keeps_current_hit_then_skips_to_next_enabled_step(self):
        for player in (Kick([Note(2, roll="3/1"), Note(5), Note(16)], [2, 5, 16]),
                       Beats([Hit(2, "clap", (48, 92)), Hit(5, "kick"), Hit(16, "snare")],
                             [2, 5, 16])):
            clock = DrumClock(player)
            clock.receive(START)
            self.assertEqual(run(clock, 1)[0].event.step, 2)
            player.transport.edit_active([16])
            self.assertEqual([p.offset for p in run(clock, 5)], [2, 4])
            self.assertEqual([(p.event.step, p.event.pass_number) for p in run(clock, 12)],
                             [(16, 1), (16, 2)])

    def test_zero_depth_and_unmodeled_labels_keep_only_original_hit(self):
        beat = DrumClock(Beats([Hit(1, "clap", (48, 0)), Hit(1, "snare", (49, 92))]))
        beat.receive(START)
        with self.assertRaises(ValueError):
            beat.receive(CLOCK, touch_roll="2/1")
        self.assertEqual([(p.offset, p.modeled) for p in run(beat)], [(0, True), (0, False)])
        kick = DrumClock(Kick([Note(1, roll="1/2")]))
        kick.receive(START)
        with self.assertRaises(ValueError):
            kick.receive(CLOCK, recording=1)
        pulse, = run(kick)
        self.assertFalse(pulse.modeled)
