"""Compare original Thumb programs on a virtual CPU. No vendor files or device."""

from contextlib import redirect_stdout
from hashlib import sha256
from io import StringIO
from random import Random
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
                 "seek": {3: 98298, 6: 49182}, "last": {17: 47}, "loss": {3: 33},
                 "aligned": {3: 24}, "steep": {3: 72}}
        with redirect_stdout(StringIO()) as output:
            keys_variant.main(["--case", "all", "--trace"])
        runs = json.loads(output.getvalue())
        self.assertEqual(len(runs), 21)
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
                self.assertEqual(run["phase"]["notes"], run["ramp"]["notes"])
                self.assertEqual(run["phase"]["notes"], run["adaptive"]["notes"])
                lanes = ([keys_variant.STEEP_CUTOFF, keys_variant.STEEP_DELAY] if case == "steep" else
                         [keys_variant.CUTOFF, keys_variant.DELAY])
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
                for mode in keys_variant.ORIGINAL_MODES:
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
                    self.assertEqual(run["ramp"]["motion"], run["glide"]["motion"])
                    self.assertEqual(run["adaptive"]["motion"], run["glide"]["motion"])
                    self.assertEqual(run["adaptive_lanes"], {})
                else:
                    end = first + 8 // divisor
                    self.assertEqual(run["comparison_window"], [first, end])
                    self.assertEqual(run["ramp"]["motion"][end:], run["phase"]["motion"][end:])
                    self.assertEqual(run["ramp"]["entry_jump"], 0)
                for mode in keys_variant.MODES:
                    start, end = run["comparison_window"]
                    trace = run[mode]["motion"]
                    self.assertEqual([start, end], [first, last if last > first else first + 8 // divisor])
                    peak = max(abs(trace[i][k]-trace[i-1][k]) for i in range(start, end+1) for k in (3, 4))
                    self.assertEqual(run["comparison"][mode]["peak_jump"], peak)

    def test_one_interval_vs_seek_onto_boundary_and_long_seek_inside_step(self):
        last = keys_variant.compare(4, "last")
        self.assertEqual(last["resume_window"], [17, 18])
        self.assertEqual(last["glide"]["later_index"], 18)
        self.assertEqual((last["glide"]["entry_jump"], last["glide"]["later_jump"]), (0, 10))
        self.assertEqual(last["hold"]["later_jump"], 90)
        aligned = keys_variant.compare(1, "seek")
        self.assertEqual(aligned["resume_window"], [24, 24])
        for mode in keys_variant.ORIGINAL_MODES:
            self.assertEqual(aligned[mode]["entry_jump"], 58)
            self.assertIsNone(aligned[mode]["later_jump"])
            self.assertIsNone(aligned[mode]["later_index"])
        seek = keys_variant.compare(4, "seek")
        self.assertEqual([(seek[m]["entry_jump"], seek[m]["later_jump"]) for m in keys_variant.ORIGINAL_MODES],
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
        ramp = Keys({}, resume="ramp").code
        self.assertEqual(len(ramp), 978)
        self.assertEqual(sha256(ramp).hexdigest(),
                         "2d3ca61fa5959a38c8591a305fa75dfd22c62f54f1d168308043fd7c001a0251")
        adaptive = Keys({}, resume="adaptive").code
        self.assertEqual(len(adaptive), 1052)
        self.assertEqual(sha256(adaptive).hexdigest(),
                         "1c36cf02edda7096d3c9f6dba8fbd9c2c5dbe3f7ef59f8c2971c219abbd1246a")
        for model, options in (("bass", dict(performance=True)), ("keys", dict(midi=True)),
                               ("keys", {})):
            for mode in ("hold", "glide", "ramp", "adaptive"):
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
                peaks = [keys_variant.peak_change(run[mode]["motion"]) for mode in keys_variant.ORIGINAL_MODES]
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

    def test_ramp_reaches_phase_in_two_clocks_on_every_step_including_wrap(self):
        controls = ((0, 127, 1, 20, 90, 108, 50, 7), (100, 0, 107, 127, 25, 17, 60, 12))
        for d in (1, 2, 4):
            count = 8 // d
            player = Keys({}, steps=8, smooth=True, divisor=d, cutoff=controls[0],
                          delay_time=controls[1], resume="ramp")
            for step in range(8):
                with self.subTest(step=step, ratio=d):
                    for b in (STOP, START, CLOCK, STOP):
                        player.receive(b)
                    start = [interpolate(a, 4 // d - 1) for a in controls]
                    target = [interpolate(a, 24 * step + count) for a in controls]
                    # Use a nonzero high position byte and wrap onto the same score.
                    for b in pointer((8 * 125 + step) * d) + bytes([CONTINUE]):
                        player.receive(b)
                    rows = [m for _ in range(3) for m in player.receive(CLOCK).motion]
                    for k, m in enumerate(rows):
                        expected = ([glide_value(x, y, k, count) for x, y in zip(start, target)]
                                    if k < count else [interpolate(a, step * 24 + k) for a in controls])
                        self.assertEqual([m.tick, m.cutoff, m.delay_time], [step * 24 + k, *expected])

    def test_ramp_requires_a_completed_stopped_seek_and_previous_output(self):
        for d in (1, 2, 4):
            a = (0, 127, 60)
            p = Keys({}, steps=3, divisor=d, smooth=True, delay_time=a, resume="ramp")
            # Cold seek, then a pointer received while playing. A plain stopped
            # Continue exactly on the second boundary must honor its anchor.
            stream = pointer(d) + bytes([CONTINUE, CLOCK]) + pointer(0)
            stream += bytes([CLOCK] * (6 * d - 1) + [STOP, CONTINUE, CLOCK])
            for b in stream:
                for m in p.receive(b).motion:
                    self.assertIsNone(m.cutoff)
                    self.assertEqual(m.delay_time, interpolate(a, m.tick))
            self.assertEqual(p.next_clock, 12 * d + 1)
            # A stopped Start cancels a pending ramp and resets the actual output.
            for b in bytes([STOP]) + pointer(2 * d) + bytes([START]):
                p.receive(b)
            self.assertEqual(p.receive(CLOCK).motion[0], Motion(0, 0, None, 0))

    def test_ramp_interrupted_by_timeout_and_followed_by_another_seek(self):
        p = Keys({0: Play((36,), 24), 24: Play((48,), 24)}, steps=3, divisor=4, smooth=True,
                 cutoff=(0, 120, 0), resume="ramp", timeout_us=100)

        def send(t, *data):
            for b in data:
                event = p.receive(b, at_us=t)
            return event

        send(0, START, CLOCK, STOP, *pointer(4), CONTINUE)
        first = send(5, CLOCK)
        self.assertEqual(first.motion, (Motion(0, 24, 0, None),))
        self.assertEqual(p.held, (48,))
        middle = send(10, CONTINUE, CLOCK)
        self.assertEqual(middle.motion, (Motion(0, 25, 55, None),))
        self.assertEqual([(n.pitch, n.velocity) for n in p.poll(110).notes], [(48, 0)])
        again = send(115, CLOCK, *pointer(0), CONTINUE, CLOCK)
        self.assertEqual(again.motion, (Motion(0, 0, 55, None),))
        self.assertEqual([(n.pitch, n.velocity) for n in again.notes], [(36, 100)])
        self.assertEqual(send(116, CLOCK).motion[0].cutoff, 33)
        self.assertEqual(send(117, CLOCK).motion[0].cutoff, 10)
        self.assertEqual(send(118, CLOCK).motion[0].cutoff, 15)

    def test_long_seek_peak_compared_over_same_two_clocks_and_ordinary_steps_unchanged(self):
        run = keys_variant.compare(1, "seek")
        self.assertEqual(run["comparison_window"], [24, 32])
        self.assertEqual([run["comparison"][mode]["peak_jump"] for mode in keys_variant.MODES],
                         [58, 58, 58, 5, 5])
        self.assertEqual(run["ramp"]["motion"][24][3:], [54, 70])
        self.assertEqual(run["ramp"]["motion"][32][3:], [84, 36])
        self.assertEqual(run["ramp_changed"], list(range(12, 20)) + list(range(24, 32)))
        for d in (1, 2, 4):
            pair = [Keys({}, steps=2, divisor=d, smooth=False, cutoff=(0, 127), resume=mode)
                    for mode in ("phase", "ramp")]
            for b in bytes([START, CLOCK, STOP]) + pointer(d) + bytes([CONTINUE] + [CLOCK] * 16):
                self.assertEqual(pair[0].receive(b), pair[1].receive(b))

    def test_short_ramp_can_increase_the_peak_on_a_rising_curve(self):
        # At quarter speed, only two ticks remain to reach 15 from a prior zero.
        # Keeping zero on entry forces a larger later increment than following Phase.
        stream = bytes([START, CLOCK, STOP]) + pointer(4) + bytes([CONTINUE, CLOCK, CLOCK, CLOCK])
        for mode, expected in (("glide", [0, 5, 10, 15]), ("ramp", [0, 0, 8, 15]),
                               ("adaptive", [0, 5, 10, 15])):
            p = Keys({}, steps=3, divisor=4, smooth=True, cutoff=(0, 5, 125), resume=mode)
            self.assertEqual([m.cutoff for b in stream for m in p.receive(b).motion], expected)

    def test_adaptive_splits_lanes_and_rejoins_on_time(self):
        run = keys_variant.compare(4, "steep")
        self.assertEqual(run["adaptive_lanes"], {
            "cutoff": dict(previous=0, phase_peak=5, ramp_peak=8, selected="phase", rejoin_tick=0),
            "delay_time": dict(previous=0, phase_peak=4, ramp_peak=2, selected="ramp", rejoin_tick=2)})
        self.assertEqual([row[3:] for row in run["adaptive"]["motion"][2:6]],
                         [[0, 0], [5, 0], [10, 2], [15, 4]])
        self.assertEqual(run["adaptive"]["motion"][5:], run["phase"]["motion"][5:])
        self.assertEqual(run["adaptive"]["peak_jump"], 5)
        self.assertEqual(run["ramp"]["peak_jump"], 8)

    def test_adaptive_tie_keeps_the_written_step_even_when_ramp_would_start_lower(self):
        # The next two Phase values after the anchor are 1, 1.
        # Both peaks are one, while only Phase honors the first sample.
        p = Keys({}, steps=3, divisor=4, smooth=True, cutoff=(0, 1, 1), resume="adaptive")
        for b in bytes([START, CLOCK, STOP]) + pointer(4) + bytes([CONTINUE]):
            p.receive(b)
        self.assertEqual(p.receive(CLOCK).motion, (Motion(0, 24, 1, None),))

    def test_adaptive_uses_frozen_previous_values_after_partial_transitions(self):
        # Independently enumerate the two rounded curves for 720 seeks.
        # Some stop after just one clock. The next choice must then use the
        # output actually heard, including the last tick of an unfinished ramp.
        rng = Random(77201)
        counts = {"phase": 0, "ramp": 0, "tie": 0}
        for d in (1, 2, 4):
            window = 8 // d
            for _ in range(8):
                n = rng.randint(3, 16)
                lanes = [tuple(rng.randrange(128) for _ in range(n)) for _ in range(2)]
                p = Keys({}, steps=n, divisor=d, smooth=True, cutoff=lanes[0], delay_time=lanes[1],
                         resume="adaptive")
                p.receive(START)
                last = p.receive(CLOCK).motion[-1]
                for _ in range(30):
                    pos = rng.randrange(16384 // d) * d
                    for b in bytes([STOP]) + pointer(pos) + bytes([CONTINUE]):
                        p.receive(b)
                    samples = [m for _ in range(rng.randint(1, 5)) for m in p.receive(CLOCK).motion]
                    tick = (pos // d % n) * 24
                    self.assertEqual([m.tick for m in samples], list(range(tick, tick + len(samples))))
                    for field, anchors in zip(("cutoff", "delay_time"), lanes):
                        prior = getattr(last, field)
                        phase = [interpolate(anchors, tick + t) for t in range(window + 1)]
                        ramp = [glide_value(prior, phase[-1], t, window) for t in range(window + 1)]

                        def peak(samples):
                            return max(abs(a - b) for a, b in zip([prior] + samples, samples))

                        pick = "ramp" if peak(ramp) < peak(phase) else "phase"
                        counts["tie" if peak(ramp) == peak(phase) else pick] += 1
                        expected = [ramp[i] if pick == "ramp" and i < window else interpolate(anchors, tick + i)
                                    for i in range(len(samples))]
                        self.assertEqual([getattr(m, field) for m in samples], expected)
                    last = samples[-1]
        self.assertTrue(all(counts.values()))

    def test_adaptive_leaves_cold_seeks_stepped_motion_and_disabled_lanes_alone(self):
        for d in (1, 2, 4):
            for smooth in (True, False):
                p = Keys({}, steps=2, divisor=d, delay_time=(0, 127), smooth=smooth, resume="adaptive")
                for b in pointer(d) + bytes([CONTINUE]):
                    p.receive(b)
                cold = p.receive(CLOCK)
                self.assertEqual(cold.motion[0], Motion(0, 24, None, 127))
                for b in bytes([STOP]) + pointer(0) + bytes([CONTINUE]):
                    p.receive(b)
                warm = p.receive(CLOCK).motion
                self.assertIsNone(warm[0].cutoff)
                self.assertEqual(warm[0].delay_time, cold.motion[-1].delay_time if smooth else 0)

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
