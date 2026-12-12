"""Negative and stock-release tests for the stereo archive reader."""

from importlib.util import find_spec
import unittest

from . import stereo


class PacketTests(unittest.TestCase):
    def test_fill(self):
        self.assertEqual(stereo._check_packet(b"\x4e\xff\x00"), b"\xff" * 256)
        with self.assertRaisesRegex(ValueError, "complement"):
            stereo._check_packet(b"\x4e\xff\x01")

    def test_ecc(self):
        self.assertEqual(stereo._ecc(bytes(256)), bytes.fromhex("000003"))
        self.assertEqual(stereo._ecc(b"\x01" + bytes(255)), bytes.fromhex("555557"))


@unittest.skipUnless(find_spec("numpy") and (stereo.ROOT / "private").is_dir(),
                     "Needs NumPy and the local stock packages")
class StereoTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.kick = stereo._files("kick")[0]
        cls.symbols = stereo._symbols("kick", cls.kick)

    def test_stock(self):
        for model, count in (("fm", 1024), ("kick", 512), ("drum", 1728), ("sample", 512)):
            with self.subTest(model=model):
                self.assertEqual(stereo.verify_model(model), count)

    def test_fm_requires_ordered_pair(self):
        pair = stereo._files("fm")
        for invalid in (pair[:1], pair[::-1], pair[:1] * 2):
            with self.assertRaises(ValueError):
                stereo.inspect("fm", invalid)

    def test_pcm_and_framing(self):
        with self.assertRaisesRegex(ValueError, "PCM"):
            stereo.inspect("kick", [self.kick[:-32]])
        with self.assertRaisesRegex(ValueError, "symbol"):
            stereo.inspect("kick", [self.kick[:44] + bytes(32) + self.kick[76:]])
        with self.assertRaisesRegex(ValueError, "ending"):
            stereo._scan("kick", 0, self.symbols[:-1])
        with self.assertRaisesRegex(ValueError, "Wrong model"):
            stereo._scan("sample", 0, self.symbols)

    def test_changed_crc_or_ecc(self):
        # Kick has a 10,000-symbol lead, 49-symbol header, 8,000-symbol
        # lead and two sync symbols before the first data packet.
        for symbol, reason in ((10, "CRC"), (344, "ECC"), (348, "CRC")):
            damaged = bytearray(self.symbols)
            damaged[18051 + symbol] ^= 1
            with self.assertRaisesRegex(ValueError, reason):
                stereo._scan("kick", 0, damaged)

    def test_complete_page_swap(self):
        # Both packets still have valid individual checksums.
        s = self.symbols
        i = 18049
        altered = s[:i] + s[i+382:i+764] + s[i:i+382] + s[i+764:]
        with self.assertRaisesRegex(ValueError, "Decoded image"):
            stereo._scan("kick", 0, altered)
