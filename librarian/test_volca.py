"""Score validation is portable. ReplayTests additionally use the virtual CPU."""

import json
import unittest

from rhythm.midi import CLOCK, CONTINUE, START, STOP, pointer
from .volca import bass, decode, encode, example, keys, validate


def reopen(model, score):
    return decode(model, json.loads(json.dumps(score)))


class PatternTests(unittest.TestCase):
    def test_two_distinct_schemas(self):
        for name, other in (("keys", "bass"), ("bass", "keys")):
            data = example(name)
            self.assertIsNone(validate(name, json.loads(json.dumps(data))))
            for malformed in (None, [], "pattern", example(other), dict(data, extra=1)):
                with self.assertRaises(ValueError):
                    validate(name, malformed)
        with self.assertRaises(ValueError):
            validate("drums", example("keys"))

    def test_ambiguous_or_out_of_range_bass(self):
        data = example("bass")
        lane = data["lanes"][0]
        skipped = lane["events"][1]
        bad = [
            dict(data, lanes=[]), dict(data, lanes=[lane] * 4),
            dict(data, muted=[2, 2]), dict(data, muted=[True]), dict(data, muted=[4]),
            *(dict(data, lanes=[dict(lane, active=a)])
              for a in (None, [], [1, 1], [1.0], [17], [[1]])),
            *(dict(data, lanes=[dict(lane, events=lane["events"] + [event])])
              for event in (None, skipped, dict(skipped, step=0), dict(skipped, step=17))),
            *(dict(data, lanes=[dict(lane, events=[dict(skipped, **field)])])
              for field in (dict(link=0), dict(step=True), dict(velocity=256), dict(pad=14),
                            dict(pitch=-1), dict(gate=0), dict(pad=16.0))),
        ]
        for bad_score in bad:
            with self.subTest(bad_score=bad_score), self.assertRaises(ValueError):
                validate("bass", bad_score)

    def test_ambiguous_or_out_of_range_flux(self):
        data = example("keys")
        chord = data["events"][0]
        bad = [
            dict(data, steps=0), dict(data, steps=17), dict(data, divisor=True),
            dict(data, divisor=3), dict(data, cutoff=[1]), dict(data, smooth=1),
            dict(data, delay_time=[0, 128]), dict(data, events=[chord, chord]),
            *(dict(data, events=[event]) for event in (
                dict(tick=1, rest=False), dict(tick=-1, rest=True), {}, dict(chord, rest=True))),
            *(dict(data, events=[dict(chord, **field)]) for field in (
                dict(tick=48), dict(tick=False), dict(gate=256), dict(velocity=0),
                dict(pitches=[65, 55]), dict(pitches=[0, False]), dict(pitches=[0, 128]),
                dict(pitches=[]), dict(pitches=[1, 2, 3, 4]))),
        ]
        for bad_score in bad:
            with self.subTest(bad_score=bad_score), self.assertRaises(ValueError):
                validate("keys", bad_score)


class ReplayTests(unittest.TestCase):
    def compare(self, reference, recalled):
        stream = (bytes([START] + [CLOCK] * 103 + [STOP, CLOCK, CONTINUE] + [CLOCK] * 23 + [STOP])
                  + pointer(16383) + bytes([CONTINUE] + [CLOCK] * 101 + [STOP]))
        for byte in stream:
            self.assertEqual(recalled.receive(byte), reference.receive(byte))
            self.assertEqual(recalled.held, reference.held)
            self.assertEqual(recalled.next_clock, reference.next_clock)
        self.assertFalse(recalled.running)

    def test_bass_groupings_slides_groove_and_rests(self):
        from firmware.performance import Bass, Lane, Play

        lanes = (
            Lane({1: Play((36,), 6, velocity=0), 2: Play((39,), 4, True, 97),
                  3: Play((56,), 5, True, 81), 16: Play((120,), 6, pad=16)}, (1, 2, 4, 16)),
            Lane({4: Play((48,), 6, velocity=255, pad=15)}, (4, 7)),
            Lane({10: Play((0,), 255)}, (10,)),
        )
        for count in (1, 2, 3):
            with self.subTest(lanes=count):
                ref = Bass(*lanes[:count])
                ref.mute(2)
                score = bass(*lanes[:count], muted=(2,))
                recalled = reopen("bass", score)
                self.compare(ref, recalled)
                self.assertEqual(encode(recalled), score)
                with self.assertRaises(ValueError):
                    encode(ref)  # A playback table alone cannot recover skipped notes.

    def test_skipped_notes_and_mutes_survive_without_transport_state(self):
        original = example("bass")
        player = decode("bass", original)
        player.receive(START)
        player.receive(CLOCK)
        self.assertEqual(player.held, (36, None, 36))
        player.mute(2, False)
        player.mute(3)
        player.mute(3)
        saved = encode(player)
        self.assertEqual(saved, dict(example("bass"), muted=[3]))
        self.assertEqual(original, example("bass"))
        saved["lanes"][0]["active"] = [2]
        original["lanes"].clear()
        self.assertEqual(encode(player), dict(example("bass"), muted=[3]))
        new = reopen("bass", saved)
        self.assertEqual((new.running, new.next_clock, new.held), (False, 0, (None,) * 3))
        new.receive(START)
        new.receive(CLOCK)
        self.assertEqual(new.held, (43, 43, None))

    def test_keys_motion_seek_ties_explicit_rest_and_gate_expiry(self):
        from firmware.performance import Keys, Play

        events = {0: Play((60, 64, 67), 27), 26: Play((64, 67, 71), 30, True, 8),
                  39: "rest", 42: Play((60, 60, 63), 2), 47: Play((0, 127), 255)}
        for divisor in (1, 2, 4):
            for smooth in (False, True):
                with self.subTest(divisor=divisor, smooth=smooth):
                    options = dict(steps=2, cutoff=(0, 127), delay_time=(36, 70),
                                   smooth=smooth, divisor=divisor)
                    score = keys(events, **options)
                    recalled = reopen("keys", score)
                    self.compare(Keys(events, **options), recalled)
                    self.assertEqual(encode(recalled), score)
        self.compare(Keys({}), reopen("keys", keys({})))

    def test_no_silent_discard_of_model_specific_inputs(self):
        from firmware.performance import Lane, Play

        for note in (Play((1, 2)), Play((40,), step=4)):
            with self.assertRaises(ValueError):
                bass(Lane({3: note}))
        for note in (Play((1,), pad=16), Play((40,), step=4), None):
            with self.assertRaises(ValueError):
                keys({0: note})
