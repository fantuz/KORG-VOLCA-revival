"""Compare original Thumb programs on a virtual CPU. No vendor files or device."""

from contextlib import redirect_stdout
from hashlib import sha256
from io import StringIO
import json
import unittest

from rhythm.midi import CLOCK, CONTINUE, START, STOP, pointer
from . import keys_variant
from .lab import assemble
from .performance import Keys, Motion, Play


def interpolate(anchors, tick):
    index, phase = divmod(tick, 24)
    first, last = anchors[index], anchors[(index + 1) % len(anchors)]
    return (first * (24 - phase) + last * phase + 12) // 24


class KeysVariantTests(unittest.TestCase):
    def test_default_unchanged_and_hold_is_separate_code(self):
        phase = Keys({}).code
        hold = Keys({}, resume="hold").code
        self.assertEqual(phase, Keys({}, resume="phase").code)
        self.assertEqual((len(phase), len(hold)), (786, 808))
        self.assertEqual(sha256(phase).hexdigest(),
                         "5e15aa365ec01ee03e611566df40c4ac0ccf4baaaddc83eee1166fe43e9d91b5")
        self.assertEqual(sha256(hold).hexdigest(),
                         "45d3fd2404fd1b28d09a995c3c27e8699282390fea340ba2b255550c417d24d8")
        for model, options in (("bass", dict(performance=True)), ("keys", dict(midi=True)),
                               ("keys", {})):
            with self.assertRaises(ValueError):
                assemble(model, resume="hold", **options)
        with self.assertRaises(ValueError):
            Keys({}, resume="other")
        with self.assertRaises(ValueError):
            keys_variant.compare(3)

    def test_demo_seek_tied_chords_all_ticks_and_both_controls(self):
        with redirect_stdout(StringIO()) as output:
            keys_variant.main(["--trace"])
        runs = json.loads(output.getvalue())
        self.assertEqual([r["divisor"] for r in runs], [1, 2, 4])
        for run in runs:
            divisor = run["divisor"]
            with self.subTest(divisor=divisor):
                self.assertEqual(run["controls"], [[0, "Position 5", 30], [0, "Continue", 30],
                                                   [3, "Stop", 33], [3, "Continue", 33],
                                                   [48, "Stop", 78]])
                phase, hold = run["phase"], run["hold"]
                self.assertEqual(phase["notes"], hold["notes"])
                # A tie after Stop starts all voices again, even common pitch 48.
                # At clock 6 the same chord links through its previous gate expiry.
                expected = []
                for clock, pitches, velocity in (
                    (0, (48, 52, 55), 100), (3, (48, 52, 55), 0),
                    (3, (48, 53, 57), 100), (9, (48, 53, 57), 0),
                ):
                    expected.extend([clock, 0, p, velocity] for p in pitches)
                self.assertEqual(phase["notes"][:12], expected)
                self.assertEqual(len(phase["notes"]), 32 if divisor == 1 else 22)
                changed = {1: range(12, 24), 2: range(12), 4: range(18)}[divisor]
                self.assertEqual(run["changed"], list(changed))
                self.assertEqual(len(phase["motion"]), 192 // divisor)
                anchors = [run["anchors"][name] for name in ("cutoff", "delay_time")]
                for index, (left, right) in enumerate(zip(phase["motion"], hold["motion"], strict=True)):
                    clock, sub = divmod(index * divisor, 4)
                    tick = (120 // divisor + index) % 192
                    self.assertEqual(left, [clock, sub, tick, *(interpolate(a, tick) for a in anchors)])
                    sample = tick - tick % 24 if index in changed else tick
                    self.assertEqual(right, [clock, sub, tick, *(interpolate(a, sample) for a in anchors)])

    def test_every_resume_phase_releases_hold_on_loop_wrap(self):
        anchors = (5, 60, 125)
        for divisor in (1, 2, 4):
            player = Keys({}, steps=3, divisor=divisor, smooth=True, cutoff=anchors, resume="hold")
            for pause in range(6 * divisor):
                with self.subTest(divisor=divisor, pause=pause):
                    # High and low position bytes select the last step in this loop.
                    for byte in pointer(3002 * divisor) + bytes([CONTINUE] + [CLOCK] * pause):
                        player.receive(byte)
                    player.receive(STOP)
                    player.receive(CONTINUE)
                    start = 48 + pause * 4 // divisor
                    for clock in range(6 * divisor + 1):
                        result = player.receive(CLOCK)
                        for sub, sample in zip(range(0, 4, divisor), result.motion, strict=True):
                            elapsed = (4 * clock + sub) // divisor
                            tick = (start + elapsed) % 72
                            expected = 125 if pause and tick >= 48 else interpolate(anchors, tick)
                            self.assertEqual(sample, Motion(sub, tick, expected, None))
                    player.receive(STOP)

    def test_timeout_and_ignored_commands_preserve_clock_and_gates(self):
        player = Keys({0: Play((60,), 24)}, steps=2, smooth=True, delay_time=(0, 120),
                      resume="hold", timeout_us=100)
        player.receive(START, at_us=0)
        player.receive(CLOCK, at_us=10)
        for byte in pointer(1) + bytes([CONTINUE]):
            player.receive(byte, at_us=30)
        self.assertEqual(player.receive(CLOCK, at_us=40).motion[0], Motion(0, 4, None, 20))
        release = player.poll(140)
        self.assertTrue(release.timed_out)
        self.assertEqual([(n.pitch, n.velocity) for n in release.notes], [(60, 0)])
        player.receive(CONTINUE, at_us=150)
        resumed = player.receive(CLOCK, at_us=160)
        self.assertEqual(resumed.motion[0], Motion(0, 8, None, 0))
        self.assertFalse(resumed.notes)
        player.receive(STOP, at_us=170)
        player.receive(START, at_us=180)
        self.assertEqual(player.receive(CLOCK, at_us=190).motion[-1], Motion(3, 3, None, 15))

    def test_stepped_motion_late_attack_and_rest_are_unchanged(self):
        for divisor in (1, 2, 4):
            config = dict(steps=2, cutoff=(12, 120), divisor=divisor)
            events = {13: Play((44, 49), 24), 15: "rest"}
            a, b = Keys(events, **config), Keys(events, **config, resume="hold")
            trace = pointer(1) + bytes([CONTINUE] + [CLOCK] * 48 + [STOP])
            for byte in trace:
                self.assertEqual(a.receive(byte), b.receive(byte))
                self.assertEqual(a.held, b.held)

    def test_holding_motion_never_rewinds_a_flux_gate(self):
        for divisor in (1, 2, 4):
            # Resume one clock into a step. The prior attack stays silent.
            start = 4 // divisor
            events = {0: Play((48,), 24), start + 1: Play((55,), 3)}
            player = Keys(events, steps=2, cutoff=(8, 104), smooth=True,
                          divisor=divisor, resume="hold")
            for byte in (START, CLOCK, STOP, CONTINUE):
                player.receive(byte)
            notes = []
            for clock in range(5):
                result = player.receive(CLOCK)
                self.assertEqual({m.cutoff for m in result.motion}, {8})
                notes.extend((4 * clock + n.sub, n.pitch, n.velocity) for n in result.notes)
            self.assertEqual(notes, [(divisor, 55, 100), (4 * divisor, 55, 0)])
