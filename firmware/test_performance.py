"""Virtual performance regression tests. No device, files or wall-clock timers."""

from hashlib import sha256
from random import Random
import unittest

from keys.phrase import Frame, PhrasePlayer
from rhythm.midi import CLOCK, CONTINUE, START, STOP, pointer
from .lab import Play
from .midi import MidiFirmware
from .performance import Bass, Keys, Lane, Motion, Note, Result, example
from .session import PAGE, render, score


def seek(player, position):
    for byte in bytes([STOP]) + pointer(position) + bytes([CONTINUE]):
        player.receive(byte)


class BassTests(unittest.TestCase):
    def test_three_loops_realign_and_seek(self):
        bass, _ = example()
        self.assertEqual(sha256(bass.code).hexdigest(),
                         "7987041a0945d90a102cfdd9b52c6c47d5427aa7042075c211b7030147d8a1f7")
        bass.receive(START)
        together = []
        for clock in range(361):
            row = bass.receive(CLOCK)
            if clock % 6:
                self.assertFalse(row.positions)
                continue
            i = clock // 6
            steps = [p.step for p in row.positions]
            if steps == [1, 1, 1]:
                together.append(clock)
            self.assertEqual(steps, [1 + i % n for n in (3, 4, 5)])
            self.assertEqual([p.pass_number for p in row.positions], [1 + i // n for n in (3, 4, 5)])
        self.assertEqual(together, [0, 360])
        for index in (59, 60, 127, 128, 16383):
            seek(bass, index)
            self.assertEqual([p.step for p in bass.receive(CLOCK).positions],
                             [1 + index % n for n in (3, 4, 5)])

    def test_shared_pitch_mute_and_no_synthetic_rejoin(self):
        bass = Bass(Lane({1: Play((0,), 9), 2: Play((48,), 6)}, (1, 2)))
        bass.receive(START)
        bass.receive(CLOCK)
        self.assertEqual(bass.held, (0, 0, 0))
        self.assertEqual(bass.mute(2).notes, (Note(2, 0, 0, 0),))
        self.assertFalse(bass.mute(2).notes)
        for _ in range(6):
            row = bass.receive(CLOCK)
        self.assertEqual([p.step for p in row.positions], [2, 2, 2])
        self.assertEqual(bass.held, (48, None, 48))
        self.assertEqual(bass.mute(2, False), Result())
        self.assertEqual(bass.held, (48, None, 48))
        for _ in range(6):
            bass.receive(CLOCK)
        self.assertEqual(bass.held, (0, 0, 0))
        self.assertEqual([n.vco for n in bass.receive(STOP).notes], [1, 2, 3])
        self.assertFalse(bass.receive(STOP).notes)

    def test_three_groupings_match_independent_02_receivers(self):
        lanes = (
            Lane({1: Play((36,), 6, True, 127, pad=15), 4: Play((48,), 4)}, (1, 2, 4)),
            Lane({2: Play((43,), 12), 16: Play((47,), 6, True, 127, pad=16)}, (2, 16)),
            Lane({14: Play((50,), 3), 15: Play((43,), 6, True)}, (14, 15, 16, 9)),
        )
        data = (bytes([START] + [CLOCK] * 72 + [STOP, CLOCK, CONTINUE] + [CLOCK] * 17 + [STOP])
                + pointer(128) + bytes([CONTINUE] + [CLOCK] * 24 + [STOP]))
        for count, mapping in enumerate(((0, 0, 0), (0, 0, 1), (0, 1, 2)), 1):
            for voice, idx in enumerate(mapping, 1):
                lane = lanes[idx]
                ref = MidiFirmware("bass", lane.pattern, active_steps=lane.active).feed(data)
                bass = Bass(*lanes[:count])
                notes, positions = [], []
                for i, byte in enumerate(data):
                    row = bass.receive(byte)
                    notes.extend((i, n.pitch, n.velocity) for n in row.notes if n.vco == voice)
                    if row.positions:
                        positions.append((i, row.positions[voice - 1]))
                self.assertEqual(tuple(notes), ref.notes)
                self.assertEqual(tuple(positions), ref.positions)


class FluxTests(unittest.TestCase):
    def test_late_onset_tie_expiry_and_motion(self):
        _, keys = example()
        self.assertEqual(sha256(keys.code).hexdigest(),
                         "5e15aa365ec01ee03e611566df40c4ac0ccf4baaaddc83eee1166fe43e9d91b5")
        keys.receive(START)
        rows = [keys.receive(CLOCK) for _ in range(8)]
        self.assertEqual(rows[0].motion[3], Motion(3, 3, 29, 58))
        self.assertEqual(rows[7].motion[1], Motion(1, 29, 77, 26))
        self.assertEqual([(4*i + n.sub, n.pitch, n.velocity) for i, r in enumerate(rows)
                          for n in r.notes],
                         [(3, 48, 100), (3, 52, 100), (3, 55, 100), (29, 52, 0),
                          (29, 55, 0), (29, 53, 100), (29, 57, 100)])
        self.assertEqual(keys.held, (48, 53, 57))
        self.assertEqual([n.pitch for n in keys.receive(STOP).notes], [48, 53, 57])

    def test_motion_at_mid_step_seek_and_unplayed_attack(self):
        keys = Keys({1: Play((50,), 20), 13: Play((55,), 1)}, steps=2, divisor=2,
                    cutoff=(8, 104), smooth=True)
        seek(keys, 1)
        self.assertFalse(keys.held)
        row = keys.receive(CLOCK)
        self.assertEqual(row.motion, (Motion(0, 12, 56, None), Motion(2, 13, 60, None)))
        self.assertEqual(row.notes, (Note(None, 2, 55, 100),))
        self.assertEqual(keys.receive(CLOCK).notes, (Note(None, 0, 55, 0),))
        keys.receive(STOP)
        self.assertEqual(keys.receive(CLOCK), Result())
        keys.receive(CONTINUE)
        self.assertEqual(keys.receive(CLOCK).motion[0].tick, 16)

    def test_full_range_smoothing_wrap_and_divisions(self):
        for ratio in (1, 2, 4):
            for smooth in (True, False):
                keys = Keys({}, steps=2, divisor=ratio, cutoff=(0, 127),
                            delay_time=(127, 0), smooth=smooth)
                keys.receive(START)
                frames = [keys.receive(CLOCK) for _ in range(24 * ratio)]
                samples = [m for f in frames for m in f.motion]
                self.assertEqual(len(samples), 96)
                for n, sample in enumerate(samples):
                    step, rem = divmod(n % 48, 24)
                    frac = rem / 24 if smooth else 0
                    cutoff = 127 * (1 - frac if step else frac)
                    self.assertEqual(sample, Motion(n * ratio % 4, n % 48,
                                                    int(cutoff + .5 + 1e-9),
                                                    int(127 - cutoff + .5 + 1e-9)))

    def test_dense_voicings_across_four_loops(self):
        rng = Random(401)
        choices = [(0, 4, 7), (48, 52, 55), (53, 57, 60), (57, 60, 64),
                   (120, 123, 127), (42, 42, 57), (12, 40, 80), (30, 30), (0,)]
        events = {t: Play(rng.choice(choices), 1, bool(rng.getrandbits(1))) for t in range(384)}
        keys = Keys(events, cutoff=range(16), smooth=True)
        keys.receive(START)
        player = PhrasePlayer(nearest=True)
        for clock in range(384):
            row = keys.receive(CLOCK)
            expected = []
            for sub in range(4):
                t = clock * 4 + sub
                event = events[t % 384]
                ref = player.play(Frame(t, event.pitches, tie=event.link))
                expected.extend(Note(None, sub, e.pitch, 100 if e.action == "on" else 0)
                                for e in ref.events)
            self.assertEqual(row.notes, tuple(expected), clock)
            self.assertEqual(tuple(sorted(keys.held)), ref.pitches)
        self.assertEqual([n.pitch for n in keys.receive(STOP).notes],
                         [e.pitch for e in player.stop(1536)])

    def test_last_tick_gate_tie_and_explicit_rest(self):
        keys = Keys({383: Play((60,), 1), 0: Play((60,), 6, link=True), 2: "rest"})
        seek(keys, 15)
        rows = [keys.receive(CLOCK) for _ in range(7)]
        self.assertEqual(rows[-2].notes, (Note(None, 3, 60, 100),))
        self.assertEqual(rows[-1].notes, (Note(None, 2, 60, 0),))
        self.assertEqual(keys.held, ())


class SessionTests(unittest.TestCase):
    def test_demo_uses_the_rendered_score(self):
        self.assertEqual(PAGE.read_text(encoding="utf-8"), render())
        music = score()
        self.assertEqual([i for i, row in enumerate(music["pads"]) if row == [1, 1, 1]], [0, 60])
        self.assertEqual([len(music[k]) for k in ("cutoff", "delay")], [384, 384])
        for track in music["tracks"]:
            self.assertTrue(track)
            self.assertTrue(all(duration > 0 and 0 <= start < start + duration <= 1536
                                for start, duration, _, _ in track))
        for drum in music["tracks"][-2:]:
            self.assertEqual([at for at, *_ in drum if at >= 1512], [1512, 1520, 1528])


class SafetyTests(unittest.TestCase):
    def test_clock_timeout_is_optional(self):
        for player in example():
            player.receive(START)
            player.receive(CLOCK)
            held = player.held
            self.assertEqual(player.poll(10_000_000), Result())
            self.assertEqual(player.held, held)
            self.assertTrue(player.running)

    def test_expiry_releases_once_no_restart_and_partial_pointer_cancelled(self):
        for player in (Bass(Lane({1: Play((36,), 9)}), timeout_us=200_000),
                       Keys({0: Play((48, 52, 55), 24)}, timeout_us=200_000)):
            player.receive(START, at_us=0)
            player.receive(CLOCK, at_us=100_000)
            player.receive(0xF2, at_us=120_000)
            player.receive(0xFE, at_us=250_000)
            self.assertEqual(player.poll(299_999), Result())
            timeout = player.poll(300_000)
            self.assertTrue(timeout.timed_out)
            self.assertEqual([n.velocity for n in timeout.notes], [0, 0, 0])
            self.assertFalse(player.running)
            self.assertEqual(player.poll(320_000), Result())
            for byte in (4, 1, CLOCK, STOP):
                self.assertEqual(player.receive(byte, at_us=340_000), Result())
            self.assertEqual(player.next_clock, 1)
            player.receive(CONTINUE, at_us=350_000)
            self.assertFalse(player.receive(CLOCK, at_us=360_000).notes)
            self.assertEqual(player.next_clock, 2)

    def test_slow_clock_threshold_and_explicit_stop(self):
        # At 20 BPM one F8 interval is 125 ms. There is no universal timeout.
        for gap, expected in ((100_000, True), (125_000, True), (150_000, False)):
            keys = Keys({0: Play((50,), 12)}, timeout_us=gap)
            keys.receive(START, at_us=0)
            keys.receive(CLOCK, at_us=1)
            late = keys.receive(CLOCK, at_us=125_001)
            self.assertEqual(late.timed_out, expected)
            self.assertEqual(bool(late.notes), expected)
            self.assertEqual(bool(keys.receive(STOP, at_us=125_002).notes), not expected)
            self.assertFalse(keys.poll(2_000_000).timed_out)

    def test_invalid_inputs_and_internal_clock(self):
        for player in (Bass(Lane({}), source="internal"), Keys({}, source="internal")):
            for byte in (START, CLOCK, STOP):
                self.assertEqual(player.receive(byte), Result())
        for build in (lambda: Bass(), lambda: Bass(Lane({}, (1, 1))),
                      lambda: Bass(Lane({2: Play((12, 15))})), lambda: Bass(Lane({})).mute(0),
                      lambda: Keys({384: "rest"}), lambda: Keys({0: None}),
                      lambda: Keys({}, steps=2, cutoff=(30,)), lambda: Keys({}, divisor=3),
                      lambda: Keys({}, cutoff=(128,) * 16), lambda: Keys({}, timeout_us=0)):
            with self.assertRaises(ValueError):
                build()
        timed = Keys({}, timeout_us=100)
        with self.assertRaises(ValueError):
            timed.receive(CLOCK)
        timed.poll(10)
        with self.assertRaises(ValueError):
            timed.poll(9)
        with self.assertRaises(ValueError):
            timed.receive(True, at_us=11)
