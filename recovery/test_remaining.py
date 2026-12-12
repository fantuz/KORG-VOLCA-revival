"""Private-stock checks. No archives need to be mounted or extracted."""

import unittest

from bass import codec
from .check_signals import payload
from .remaining import ROOT, inspect_dmg, inspect_fm2, inspect_vsb


def corrupt(data, index):
    return data[:index] + bytes([data[index] ^ 1]) + data[index+1:]


@unittest.skipUnless((ROOT / "private/fm2/current").is_dir(), "Requires archived FM2 1.12")
class FM2Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.wav = payload("fm2")

    def test_full_release(self):
        self.assertEqual(inspect_fm2(self.wav), (301, 83))

    def test_truncated_file(self):
        with self.assertRaisesRegex(ValueError, "length"):
            inspect_fm2(self.wav[:-2])

    def test_header_and_page_crcs(self):
        reader = codec._Reader(self.wav)
        for lead in (10000, 4000):
            self.assertEqual(reader.marker(lead), 0xa9)
            reader.octet()
            start = reader.pos
            byte = reader.octet()
            # A bit rotation preserves FSK length, isolating the CRC check.
            changed = codec._OCTET[(byte >> 1) | ((byte & 1) << 7)]
            damaged = self.wav[:start] + changed + self.wav[reader.pos:]
            with self.assertRaisesRegex(ValueError, "packet CRC"):
                inspect_fm2(damaged)
            if lead == 10000:
                for _ in range(32):
                    reader.octet()


@unittest.skipUnless((ROOT / "private/sample2-win/current").is_dir()
                     and (ROOT / "private/sample2-mac/current").is_dir(),
                     "Requires archived Sample2 1.01 Windows and Mac packages")
class Sample2Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.vsb = payload("sample2-win")
        cls.dmg = (ROOT / "private/sample2-mac/current/volca_sample_usb_updater_0101_mac.dmg").read_bytes()

    def test_same_system_file(self):
        inspect_dmg(self.dmg, self.vsb)

    def test_vsb_corruption(self):
        for offset, why in ((16, "product"), (42, "release"), (52, "size"),
                            (80, "header"), (256, "sum")):
            with self.subTest(offset=offset), self.assertRaisesRegex(ValueError, why):
                inspect_vsb(corrupt(self.vsb, offset))

    def test_matching_sum_different_payload(self):
        # Exchange two words in the body to keep the sum unchanged.
        altered = self.vsb[:256] + self.vsb[258:260] + self.vsb[256:258] + self.vsb[260:]
        inspect_vsb(altered)
        with self.assertRaisesRegex(ValueError, "payloads do not match"):
            inspect_dmg(self.dmg, altered)

    def test_dmg_corruption(self):
        for offset, why in ((1200, "data CRC"), (len(self.dmg)-512, "trailer"),
                            (len(self.dmg)-152, "master CRC")):
            with self.subTest(offset=offset), self.assertRaisesRegex(ValueError, why):
                inspect_dmg(corrupt(self.dmg, offset), self.vsb)
