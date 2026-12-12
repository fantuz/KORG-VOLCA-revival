"""Exercise the actual Thumb code in isolation. No peripherals or audio output."""

import unittest
from hashlib import sha256

from .emulator import Bass, PANEL, SEQ
from . import build, codec
from .test_codec import STOCK_WAV


@unittest.skipUnless(STOCK_WAV.is_file(), "Set VOLCA_BASS_WAV to KORG 1.02")
class FirmwareTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        wav = STOCK_WAV.read_bytes()
        cls.stock = codec.decode(wav)
        cls.candidate = codec.decode(build.build(wav))

    def setUp(self):
        self.b = Bass(self.candidate)

    def test_scope(self):
        self.assertEqual(sha256(self.stock).hexdigest(), build.STOCK_IMAGE_HASH)
        for start, end in ((0, 0x1fc), (0x1fe, 0x5078), (0x507c, 0x5194),
                           (0x519a, 0xb800), (0xb900, 65536)):
            self.assertEqual(self.stock[start:end], self.candidate[start:end])
        self.assertEqual(self.candidate[0x1fc:0x1fe], bytes(build.VERSION))
        for image in (self.stock, self.candidate):
            self.assertEqual((sum(image[::2]) + 256 * sum(image[1::2])) & 65535, 0)
        with self.assertRaises(ValueError):
            build.patch(self.candidate)
        with self.assertRaises(ValueError):
            build.build(b"wrong input")

    def test_build_audit(self):
        self.assertEqual(build.audit_changes(self.stock, self.candidate), (212, [0, 20, 46]))
        with self.assertRaisesRegex(ValueError, "length"):
            build.audit_changes(self.stock, self.candidate[:-1])
        for address in (0, 0x1fb, 0x1fe, 0x3890, 0x5077, 0x507c, 0x5193,
                        0x519a, 0xb7ff, 0xb900, 0xffff):
            changed = bytearray(self.candidate)
            changed[address] ^= 1
            with self.assertRaisesRegex(ValueError, f"Unexpected edit at image offset {address:#x}$"):
                build.audit_changes(self.stock, changed)
        changed = bytearray(self.candidate)
        changed[0xb8ff] ^= 1
        with self.assertRaisesRegex(ValueError, "Unbalanced"):
            build.audit_changes(self.stock, changed)

    def test_memory_and_release(self):
        for pad in range(1, 17):
            with self.subTest(pad=pad):
                b = Bass(self.candidate)
                b.memory(True)
                b.pads(pad)
                if pad <= 8:
                    self.assertEqual(b.events, [(0x6094, pad - 1)])
                else:
                    self.assertEqual(b.events, [])
                    delta = [-12, -7, -5, 5, 7, 12, 12, 12][pad - 9]
                    self.assertEqual(b.step(4), [0x90, 48 + delta, 96])
                    self.assertEqual(b.pitch, dict.fromkeys(range(3), (48 + delta) << 8))
                b.pads()
                b.memory(False)
                if pad > 8:
                    self.assertEqual(b.step(5), [0x80, 48 + delta, 0, 0x90, 48, 96])

    def test_bounce(self):
        b = self.b
        b.memory(True)
        for pad, motif in ((15, [48, 60, 48, 60]), (16, [48, 48, 60, 60])):
            b.pads(pad)
            self.assertEqual([b.step(i)[-2] for i in range(1, 17)], motif * 4)
            b.pads()

    def test_write_mode_uses_stock_slots(self):
        b = self.b
        b.call(0x7ac8, 7, 1)  # FUNC
        b.memory(True)
        b.pads(13)
        self.assertEqual(b.step(1), [0x90, 48, 96])
        self.assertEqual(b.events, [])
        b.pads()
        b.pads(3)
        self.assertEqual(b.events, [(0x60cc, 2)])

    def test_active_step_keeps_physical_positions(self):
        b = self.b
        for v in range(3):
            b.put(SEQ + 2 + v * 2, 0xfffd, 2)  # skip step two
        b.memory(True)
        b.pads(15)
        self.assertEqual(b.step(1, 36, 42, 1), [0x90, 36, 42])
        self.assertEqual(b.step(3, 43, 80, 1), [0x90, 43, 80, 0x80, 36, 0])
        self.assertEqual(b.step(4, 43)[-2], 55)
        b.pads()
        self.assertEqual(b.step(5, 43)[-2], 43)

    def test_velocity(self):
        self.assertEqual(Bass(self.stock).step(1, 48, 32), [0x90, 48, 127])
        for v in (1, 32, 80, 120, 127, 0, 128, 255):
            b = Bass(self.candidate)
            b.put(0x20000f6a, 15)
            self.assertEqual(b.step(1, 48, v), [0x9f, 48, v if 1 <= v <= 127 else 127])

    def test_slide_tie_detach_and_rest(self):
        b = self.b
        self.assertEqual(b.step(1, 36, 32, 3), [0x90, 36, 32])
        self.assertEqual(b.step(2, 43, 90, 3), [0x90, 43, 90, 0x80, 36, 0])
        self.assertEqual(b.step(3, 43, 32, 3), [])
        self.assertEqual(b.step(4, 43, 80, 3), [0x80, 43, 0, 0x90, 43, 80])
        self.assertEqual(b.step(5, 255), [0x80, 43, 0])

    def test_wrap_and_stop(self):
        b = self.b
        b.memory(True)
        b.pads(14)
        self.assertEqual(b.step(16, 36, 50, 0x8000), [0x90, 48, 50])
        b.pads()
        b.memory(False)
        self.assertEqual(b.step(1, 36, 40, 0x8000), [0x90, 36, 40, 0x80, 48, 0])
        b.midi.clear()
        b.call(0x6114)
        self.assertEqual(b.midi, [0xfc, 0x80, 36, 0])

    def test_gates_and_limits(self):
        for addr in (0x20000790, 0x20000436):
            b = Bass(self.candidate)
            b.put(addr, 0)
            self.assertEqual(b.step(1), [])
        b = self.b
        b.memory(True)
        b.pads(9)
        self.assertEqual(b.step(1, 5)[-2], 0)
        b.pads(14)
        self.assertEqual(b.step(2, 122)[-2], 127)
        b.pads(9, 14)
        self.assertEqual(b.step(3)[-2], 48)
        b.pads(13)
        for addr, val in ((PANEL, 1), (PANEL + 14, 129), (PANEL + 15, 0x24),
                          (SEQ + 0x60, 1), (SEQ + 0x64, 0)):
            old = b.cpu.mem_read(addr, 1)[0]
            b.put(addr, val)
            self.assertEqual(b.step(1)[-2], 48)
            b.put(addr, old)
