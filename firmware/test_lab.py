"""Independent musical comparisons for complete runs, without vendor files."""

from hashlib import sha256
from itertools import product
from random import Random
import unittest

from bass.groove import tone
from keys.phrase import Frame, PhrasePlayer
from .lab import EXAMPLES, MAX_TICKS, Play, assemble, run


def keys_reference(frames):
    player = PhrasePlayer(nearest=True)
    result = []
    expires = None
    for tick, frame in enumerate(frames):
        if isinstance(frame, Play):
            request = Frame(tick, frame.pitches, tie=frame.link)
            expires = tick + frame.gate
        elif frame == "rest" or tick == expires:
            request = Frame(tick, ())
            expires = None
        else:
            continue
        for event in player.play(request).events:
            velocity = frame.velocity if event.action == "on" else 0
            result.append((tick, event.pitch, velocity))
    result.extend((e.tick, e.pitch, 0) for e in player.stop(len(frames)))
    return result


class TestFirmware(unittest.TestCase):
    def test_reviewed_assemblies(self):
        for model, expected in (
            ("bass", "0d0084c332e1a763295f3232b60073437c79f2d36231e9e2b861b512c8dbb1e2"),
            ("keys", "6c8e5bfd37df1c08aa6bbe335ebf799dc9d2027ba20349ee11d8f7f37b2d43e6"),
        ):
            self.assertEqual(sha256(assemble(model)).hexdigest(), expected)

    def test_slide_across_loop_and_expiry(self):
        self.assertEqual(run("bass", EXAMPLES["bass"]),
                         [(0, 36, 88), (2, 43, 127), (2, 36, 0), (4, 43, 0)])

    def test_repeat_and_new_gate_replace_old_deadline(self):
        for model in ("bass", "keys"):
            for link in (False, True):
                score = [Play((0,), 2), Play((0,), 3, link=link, velocity=50)] + [None] * 5
                repeat = [] if link else [(1, 0, 0), (1, 0, 50)]
                self.assertEqual(run(model, score), [(0, 0, 100)] + repeat + [(4, 0, 0)])

    def test_rest_and_stop_cancel_once(self):
        for model in ("bass", "keys"):
            self.assertEqual(run(model, []), [])
            self.assertEqual(run(model, [None, "rest", None]), [])
            score = [Play((127,), 255), "rest", "rest", Play((40,), 255)]
            self.assertEqual(run(model, score),
                             [(0, 127, 100), (1, 127, 0), (3, 40, 100), (4, 40, 0)])

    def test_groove_fresh_attacks(self):
        for pad, velocity in product((None, 15, 16), (0, 1, 80, 126, 127, 128, 255)):
            frames, expected = [], []
            for step, note in product(range(1, 17), (0, 36, 115, 120, 121, 127)):
                tick = len(frames)
                frames.append(Play((note,), step=step, velocity=velocity, pad=pad))
                pitch, vel = tone(step, note, velocity, pad)
                expected.extend([(tick, pitch, vel), (tick + 1, pitch, 0)])
            self.assertEqual(run("bass", frames), expected)

    def test_keys_common_tone_at_expiry(self):
        events = run("keys", EXAMPLES["keys"])
        self.assertEqual(events, keys_reference(EXAMPLES["keys"]))
        self.assertEqual([event for event in events if event[1] == 48],
                         [(0, 48, 100), (4, 48, 0)])

    def test_duplicate_pitches_consume_one_tie_each(self):
        score = [Play((51, 51, 55)), Play((51, 55), link=True)]
        self.assertEqual(run("keys", score),
                         [(0, 51, 100), (0, 51, 100), (0, 55, 100),
                          (1, 51, 0), (2, 51, 0), (2, 55, 0)])

    def test_dense_voices_and_deadlines(self):
        rng = Random(20261213)
        chords = [(0, 2, 6), (48, 52, 55), (53, 57, 60), (57, 60, 64),
                  (120, 123, 127), (40, 40, 41), (0, 12, 127), (0,), (61, 64)]
        for case in range(32):
            frames = []
            for _ in range(MAX_TICKS):
                note = Play(rng.choice(chords), rng.randint(1, 6), bool(rng.randrange(2)),
                            velocity=rng.randint(1, 127))
                frames.append(rng.choice([note] * 7 + [None, None, "rest"]))
            with self.subTest(case=case):
                self.assertEqual(run("keys", frames), keys_reference(frames))

    def test_full_trace(self):
        score = [Play((48, 52, 55))] * MAX_TICKS
        self.assertEqual(len(run("keys", score)), 6 * MAX_TICKS)

    def test_unsupported_inputs(self):
        bad = [Play(()), Play((-1,)), Play((128,)), Play((True,)), Play((1,), 0),
               Play((1,), 256), Play((1,), link=1), Play((1,), velocity=256), "skip"]
        for model in ("bass", "keys"):
            for frame in bad:
                with self.assertRaises(ValueError):
                    run(model, [frame])
            with self.assertRaises(ValueError):
                run(model, [None] * (MAX_TICKS + 1))
        for model, frame in [("bass", Play((2, 3))), ("bass", Play((1,), pad=14)),
                             ("keys", Play((2, 1))), ("keys", Play((1,), velocity=0)),
                             ("keys", Play((1,), pad=15))]:
            with self.assertRaises(ValueError):
                run(model, [frame])
        with self.assertRaises(ValueError):
            run("other", [])
