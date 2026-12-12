"""Run the opt-in variation on the emulated Bass sequencer."""

from hashlib import sha256
import unittest

from . import build, codec
from .emulator import Bass, SEQ
from .groove import tone
from .test_codec import STOCK_WAV


@unittest.skipUnless(STOCK_WAV.is_file(), "Set VOLCA_BASS_WAV to the original 1.02 WAV")
class GrooveFirmwareTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        source = STOCK_WAV.read_bytes()
        cls.stock = codec.decode(source)
        cls.wav = build.build(source, "groove")
        cls.image = codec.decode(cls.wav)

    def test_scope_and_reference(self):
        self.assertEqual(sha256(self.wav).hexdigest(),
                         "819339faa574e6249d764ea3f40b809419a3543bbd9b5adaea9b83f0dfa9305c")
        self.assertEqual(build.audit_changes(self.stock, self.image, "groove"),
                         (264, [0, 20, 31, 32, 46]))
        with self.assertRaisesRegex(ValueError, "Unexpected edit"):
            build.audit_changes(self.stock, self.image)
        with self.assertRaisesRegex(ValueError, "Unknown"):
            build.patch(self.stock, "unknown")
        for offset in (0x7fd1, 0x7fe0, 0x7ffb, 0x8004):
            damaged = bytearray(self.image)
            damaged[offset] ^= 1
            with self.assertRaisesRegex(ValueError, "Unexpected edit"):
                build.audit_changes(self.stock, damaged, "groove")

    def test_preview_matches_arm_pitch_and_dynamics(self):
        for pad in (None, *range(9, 17)):
            b = Bass(self.image)
            if pad:
                b.memory(True)
                b.pads(pad)
            for note in (0, 5, 36, 120, 127):
                for step in range(1, 17):
                    velocity = (127, 0, 255, 1, 126, 32, 127, 128)[(step - 1) % 8]
                    pitch, vel = tone(step, note, velocity, pad)
                    self.assertEqual(b.step(step, note, velocity)[-3:], [0x90, pitch, vel])
                    self.assertEqual(b.pitch, dict.fromkeys(range(3), pitch << 8))

    def test_recall_overlap_is_ignored_in_either_release_order(self):
        for lower in range(1, 9):
            for upper in range(9, 17):
                for last in (lower, upper):
                    b = Bass(self.image)
                    b.memory(True)
                    b.pads(lower, upper)
                    b.pads(last)
                    b.pads()
                    self.assertEqual(b.events, [])
                    b.pads(lower)
                    self.assertEqual(b.events, [(0x6094, lower-1)])

    def test_normal_recall_and_save_unchanged(self):
        for write in (False, True):
            for slot in range(1, 9):
                for image in (self.stock, self.image):
                    b = Bass(image)
                    if write:
                        b.call(0x7ac8, 7, 1)
                    b.memory(True)
                    b.pads(slot)
                    b.pads()
                    self.assertEqual(b.events, [(0x60cc if write else 0x6094, slot-1)])

    def test_every_nonempty_lower_pad_mask_preserves_stock_recall(self):
        for mask in range(1, 256):
            pads = [slot for slot in range(1, 9) if mask & (1 << (slot-1))]
            results = []
            for image in (self.stock, self.image):
                b = Bass(image)
                b.memory(True)
                b.pads(*pads)
                results.append(b.events)
            self.assertEqual(results[0], results[1], pads)

    def test_active_step_slide_stop_and_explicit_release(self):
        b = Bass(self.image)
        for v in range(3):
            b.put(SEQ + 2 + v*2, 0xfff9, 2)
        b.memory(True)
        b.pads(15)
        self.assertEqual(b.step(1, 36, 127, 1), [0x90, 43, 127])
        b.pads()
        b.memory(False)
        self.assertEqual(b.step(4, 36, 127, 1), [0x90, 36, 127, 0x80, 43, 0])
        b.midi.clear()
        b.call(0x4c4c)  # explicitly invoke the stock release, no timer simulation
        b.call(0x4c4c)
        self.assertEqual(b.midi, [0x80, 36, 0])
        self.assertEqual(b.step(5, 36, 127), [0x90, 36, 88])
        b.midi.clear()
        b.call(0x6114)
        self.assertEqual(b.midi, [0xfc, 0x80, 36, 0])

    def test_recording_and_transmit_gates(self):
        for addr in (0x20000790, 0x20000436):
            b = Bass(self.image)
            b.put(addr, 0)
            self.assertEqual(b.step(2, 36, 127), [])
        b = Bass(self.image)
        b.memory(True)
        b.pads(14)
        b.put(SEQ + 0x60, 1)
        self.assertEqual(b.step(2, 36, 127), [0x90, 36, 127])
