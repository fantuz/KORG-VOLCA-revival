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


def glide_value(start, end, elapsed, duration):
    return int(start + (end - start) * elapsed / duration + 0.5)


class KeysVariantTests(unittest.TestCase):
    def test_all_passages_transport_and_interrupted_motion_against_reference(self):
        # Destinations in absolute MIDI clocks, independent of the receiver state.
        paths = {"single": {3: 33}, "repeat": {1: 31, 2: 32, 3: 33},
                 "seek": {3: 98298, 6: 49182}, "last": {17: 47}, "loss": {3: 33}}
        with redirect_stdout(StringIO()) as output:
            keys_variant.main(["--case", "all", "--trace"])
        runs = json.loads(output.getvalue())
        self.assertEqual(len(runs), 15)
        self.assertEqual({(r["case"], r["divisor"]) for r in runs},
                         {(name, d) for name in paths for d in (1, 2, 4)})
        for run in runs:
            case, divisor = run["case"], run["divisor"]
            with self.subTest(case=case, divisor=divisor):
                path = {0: 30, **paths[case]}
                self.assertEqual([(c, pos) for c, action, pos in run["controls"] if action == "Continue"],
                                 list(path.items()))
                self.assertEqual(run["phase"]["notes"], run["glide"]["notes"])
                self.assertEqual(run["phase"]["notes"], run["hold"]["notes"])
                lanes = [keys_variant.CUTOFF, keys_variant.DELAY]
                emitted = None
                for i, row in enumerate(run["glide"]["motion"]):
                    clock, sub = divmod(i * divisor, 4)
                    if clock in path and sub == 0:
                        position, origin = path[clock], clock
                    tick = ((position + clock - origin) * 4 + sub) // divisor % 192
                    step, within = divmod(tick, 24)
                    if not within or (clock in path and sub == 0):
                        start = emitted if within and emitted else [a[step] for a in lanes]
                        target = [a[(step + 1) % 8] for a in lanes]
                        begin, duration = i, 24 - within
                    emitted = [glide_value(x, y, i-begin, duration) for x, y in zip(start, target)]
                    self.assertEqual(row, [clock, sub, tick, *emitted])
                    if clock == max(path) and not sub:
                        expected = [i, i + (-tick % 24)]
                        self.assertEqual(run["resume_window"], expected)
                first, last = run["resume_window"]
                for mode in keys_variant.MODES:
                    trace = run[mode]
                    rows = trace["motion"][first-1:last+1]
                    jumps = [max(abs(a[3]-b[3]), abs(a[4]-b[4])) for a, b in zip(rows, rows[1:])]
                    self.assertEqual(trace["entry_jump"], jumps[0])
                    self.assertEqual(trace["peak_jump"], max(jumps))
                    self.assertEqual(trace["later_jump"], max(jumps[1:], default=None))
                    index = first + 1 + jumps[1:].index(max(jumps[1:])) if last > first else None
                    self.assertEqual(trace["later_index"], index)
                if last > first:
                    self.assertEqual(run["glide"]["entry_jump"], 0)

    def test_one_interval_vs_seek_onto_boundary_and_long_seek_inside_step(self):
        last = keys_variant.compare(4, "last")
        self.assertEqual(last["resume_window"], [17, 18])
        self.assertEqual(last["glide"]["later_index"], 18)
        self.assertEqual((last["glide"]["entry_jump"], last["glide"]["later_jump"]), (0, 10))
        self.assertEqual(last["hold"]["later_jump"], 90)
        aligned = keys_variant.compare(1, "seek")
        self.assertEqual(aligned["resume_window"], [24, 24])
        for mode in keys_variant.MODES:
            self.assertEqual(aligned[mode]["entry_jump"], 58)
            self.assertIsNone(aligned[mode]["later_jump"])
            self.assertIsNone(aligned[mode]["later_index"])
        seek = keys_variant.compare(4, "seek")
        self.assertEqual([(seek[m]["entry_jump"], seek[m]["later_jump"]) for m in keys_variant.MODES],
                         [(63, 4), (30, 90), (0, 3)])
        with self.assertRaises(ValueError):
            keys_variant.compare(1, "unknown")

    def test_timeout_releases_at_deadline_and_stray_clock_does_not_advance(self):
        for d in (1, 2, 4):
            loss, single = keys_variant.compare(d, "loss"), keys_variant.compare(d)
            self.assertEqual(loss["gap"], dict(clock=3, expiry=14, stray=15, resume=16))
            self.assertEqual(loss["controls"][2:5],
                             [[3, "Timeout", 33], [3, "Ignored clock", 33], [3, "Continue", 33]])
            for mode in keys_variant.MODES:
                self.assertEqual(loss[mode], single[mode])
                self.assertEqual(loss[mode]["notes"][3:6], [[3, 0, p, 0] for p in (48, 52, 55)])

    def test_default_and_hold_unchanged_and_glide_is_separate_code(self):
        phase = Keys({}).code
        hold = Keys({}, resume="hold").code
        glide = Keys({}, resume="glide").code
        self.assertEqual(phase, Keys({}, resume="phase").code)
        self.assertEqual((len(phase), len(hold), len(glide)), (786, 808, 860))
        self.assertEqual(sha256(phase).hexdigest(),
                         "5e15aa365ec01ee03e611566df40c4ac0ccf4baaaddc83eee1166fe43e9d91b5")
        self.assertEqual(sha256(hold).hexdigest(),
                         "45d3fd2404fd1b28d09a995c3c27e8699282390fea340ba2b255550c417d24d8")
        self.assertEqual(sha256(glide).hexdigest(),
                         "1a538eee07ca7710afe2dae96fdb1e75563fed88a3a1a244e0ab3bfbcbb7efdd")
        for model, options in (("bass", dict(performance=True)), ("keys", dict(midi=True)),
                               ("keys", {})):
            for mode in ("hold", "glide"):
                with self.assertRaises(ValueError):
                    assemble(model, resume=mode, **options)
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
                self.assertEqual(phase["notes"], run["glide"]["notes"])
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
                self.assertEqual(run["glide_changed"], list(range(12, 23) if divisor == 1 else changed))
                peaks = [keys_variant.peak_change(run[mode]["motion"]) for mode in keys_variant.MODES]
                self.assertEqual(peaks, {1: [3, 72, 4], 2: [4, 96, 10], 4: [4, 90, 6]}[divisor])
                self.assertEqual(len(phase["motion"]), 192 // divisor)
                anchors = [run["anchors"][name] for name in ("cutoff", "delay_time")]
                values = None
                rows = zip(phase["motion"], hold["motion"], run["glide"]["motion"], strict=True)
                for index, (left, right, glide) in enumerate(rows):
                    clock, sub = divmod(index * divisor, 4)
                    tick = (120 // divisor + index) % 192
                    self.assertEqual(left, [clock, sub, tick, *(interpolate(a, tick) for a in anchors)])
                    sample = tick - tick % 24 if index in changed else tick
                    self.assertEqual(right, [clock, sub, tick, *(interpolate(a, sample) for a in anchors)])
                    step, within = divmod(tick, 24)
                    if within == 0 or index in (0, 12 // divisor):
                        origin = values if within and values else [a[step] for a in anchors]
                        target = [a[(step + 1) % 8] for a in anchors]
                        start, duration = index, 24 - within
                    values = [glide_value(x, y, index - start, duration) for x, y in zip(origin, target)]
                    self.assertEqual(glide, [clock, sub, tick, *values])

    def test_every_resume_phase_rejoins_normal_motion_on_loop_wrap(self):
        anchors = (5, 60, 125)
        for divisor in (1, 2, 4):
            pair = [Keys({}, steps=3, divisor=divisor, smooth=True, cutoff=anchors, resume=mode)
                    for mode in ("hold", "glide")]
            for pause in range(6 * divisor):
                with self.subTest(divisor=divisor, pause=pause):
                    # High and low position bytes select the last step in this loop.
                    data = pointer(3002 * divisor) + bytes([CONTINUE] + [CLOCK] * pause + [STOP, CONTINUE])
                    for player in pair:
                        for byte in data:
                            player.receive(byte)
                    start = 48 + pause * 4 // divisor
                    for clock in range(6 * divisor + 1):
                        hold, glide = [p.receive(CLOCK).motion for p in pair]
                        for sub, fixed, ramp in zip(range(0, 4, divisor), hold, glide, strict=True):
                            elapsed = (4 * clock + sub) // divisor
                            tick = (start + elapsed) % 72
                            a = b = interpolate(anchors, tick)
                            if pause and tick >= 48:
                                a = 125
                                b = glide_value(interpolate(anchors, start - 1), 5, elapsed, 72 - start)
                            self.assertEqual(fixed, Motion(sub, tick, a, None))
                            self.assertEqual(ramp, Motion(sub, tick, b, None))
                    for player in pair:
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
            events = {13: Play((44, 49), 24), 15: "rest"}
            for config in (dict(cutoff=(12, 120)), dict(smooth=True)):
                players = [Keys(events, steps=2, divisor=divisor, resume=mode, **config)
                           for mode in ("phase", "hold", "glide")]
                trace = pointer(1) + bytes([CONTINUE, CLOCK, STOP, CONTINUE] + [CLOCK] * 48 + [STOP])
                for byte in trace:
                    a, b, c = [p.receive(byte) for p in players]
                    self.assertEqual(a, b)
                    self.assertEqual(a, c)
                    self.assertEqual(len({p.held for p in players}), 1)

    def test_glide_warm_seek_repeated_stop_timeout_and_ties(self):
        events = {0: Play((48,), 24)}
        events.update({tick: Play((55,), 2, link=True) for tick in (36, 38, 40, 42)})
        player = Keys(events, steps=3, divisor=2, smooth=True, cutoff=(10, 100, 34),
                      delay_time=(110, 4, 101), resume="glide", timeout_us=100)

        def send(t, *data):
            for byte in data:
                result = player.receive(byte, at_us=t)
            return result

        def notes(result):
            return [(n.pitch, n.velocity) for n in result.notes]

        first = send(0, START, CLOCK)
        self.assertEqual(first.motion[-1], Motion(2, 1, 14, 106))
        self.assertEqual(notes(send(1, STOP)), [(48, 0)])
        # Seek into a different step. Start at the previous output, not its new anchor.
        moved = send(10, *pointer(3), CONTINUE, CLOCK)
        self.assertEqual(moved.motion, (Motion(0, 36, 14, 106), Motion(2, 37, 16, 106)))
        self.assertEqual(notes(moved), [(55, 100)])
        self.assertEqual(notes(send(11, STOP)), [(55, 0)])
        resumed = send(20, CONTINUE, CLOCK)
        self.assertEqual(resumed.motion, (Motion(0, 38, 16, 106), Motion(2, 39, 18, 106)))
        self.assertEqual(notes(resumed), [(55, 100)])
        # Redundant Continue while playing cannot restart either the ramp or the tie.
        linked = send(30, CONTINUE, CLOCK)
        self.assertEqual(linked.motion, (Motion(0, 40, 20, 105), Motion(2, 41, 21, 105)))
        self.assertFalse(linked.notes)
        expired = send(130, CONTINUE)
        self.assertTrue(expired.timed_out)
        self.assertEqual(notes(expired), [(55, 0)])
        restart = send(140, CLOCK)
        self.assertEqual(restart.motion[0], Motion(0, 42, 21, 105))
        self.assertEqual(notes(restart), [(55, 100)])
        self.assertEqual(notes(send(150, CLOCK)), [(55, 0)])
        # A Start with no intervening clock must forget every old sample.
        cold = send(160, STOP, START, STOP, *pointer(3), CONTINUE, CLOCK)
        self.assertEqual(cold.motion[0], Motion(0, 36, 100, 4))

    def test_glide_uses_zero_as_a_real_value_and_keeps_absent_lane_empty(self):
        player = Keys({}, steps=3, divisor=4, smooth=True, delay_time=(0, 127, 51), resume="glide")
        for byte in bytes([START, CLOCK, STOP]) + pointer(5) + bytes([CONTINUE]):
            player.receive(byte)
        self.assertEqual(player.receive(CLOCK).motion, (Motion(0, 30, None, 0),))
        self.assertEqual(player.receive(CLOCK).motion, (Motion(0, 31, None, 3),))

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
