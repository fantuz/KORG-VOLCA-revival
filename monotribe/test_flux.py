from copy import deepcopy
from unittest import TestCase
from .flux import check, verify
from .panel import example_project


class RibbonProgramTests(TestCase):
    def test_silence_long_gate_and_pitch_zero(self):
        self.assertEqual(check([]), [(0, 0, 0)] * 192)
        states = check([dict(at=0, pitch=0, gate=192, tie=False)])
        self.assertEqual(states[0], (0, 192, 1))
        self.assertEqual(states[-1], (0, 1, 3))

    def test_every_tick_changes_pitch(self):
        rows = [dict(at=t, gate=1, pitch=12700-t*3, tie=t > 0) for t in range(192)]
        self.assertEqual(check(rows), [(12700-t*3, 1, 2 if t else 1) for t in range(192)])

    def test_damaged_events(self):
        valid = dict(at=12, pitch=7033, gate=77, tie=False)
        for bad in [dict(at=-1), dict(tie=True), dict(gate=181), dict(pitch=12701),
                    dict(pitch=True), dict(note=70), dict(gate=0)]:
            with self.assertRaises(ValueError):
                check([dict(valid, **bad)])
        with self.assertRaises(ValueError):
            check([valid, valid])

    def test_simultaneous_linked_and_chain_reset(self):
        tone = dict(resonance=0, drive=0, depth=0, hold=24, target="filter", seed=1)
        first = dict(panel=example_project(), analog=dict(a=tone, b=tone.copy()), start=32, flux={
            "a": dict(on=True, events=[dict(at=10, gate=182, pitch=5423, tie=False)]),
            "b": dict(on=False, events=[])})
        second = deepcopy(first)
        second["panel"]["mode"] = "both"
        data = dict(format="monotribe-set/1", chain=True, patterns=[first, second], selected=0, order=[0, 1, 0])
        frames = verify(data)
        self.assertEqual(frames[0]["index"], 32)
        self.assertEqual(frames[0]["notes"], [dict(tick=10, pitch=54.23, gate=14, tie=False, flux=True)])
        self.assertTrue(frames[1]["notes"][0]["tie"])
        self.assertFalse(frames[16]["notes"][0]["tie"])
        chain = verify(data, chain=True)
        self.assertEqual(len(chain), 128)
        self.assertEqual(chain[32]["index"], 32)
        self.assertEqual(chain[-1]["index"], 95)
        self.assertFalse(chain[96]["notes"][0]["tie"])
        data["order"] = [0]
        for update in (dict(start=1), dict(start=640), dict(panel=dict(first["panel"], bpm=95)),
                       dict(analog=dict(a=tone, b=dict(tone, hold=7)))):
            with self.assertRaises(ValueError):
                verify(dict(data, patterns=[first, dict(second, **update)]), chain=True)
        first["flux"]["b"]["events"] = [dict(at=0, pitch=6000, gate=192, tie=True)]
        with self.assertRaises(ValueError):
            verify(data)
