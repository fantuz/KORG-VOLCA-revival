import unittest

from . import bass_rehearsal as lab


@unittest.skipUnless(lab.ARCHIVE.is_file(), "Requires local KORG Bass 1.02 archive")
class RecoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.stock, cls.revival = lab.pair()

    def test_normal_upgrade(self):
        self.assertEqual(lab.rehearse(self.stock, self.revival, 0x84),
                         (0x785e733e, "staging checks passed"))

    def test_normal_rollback(self):
        self.assertEqual(lab.rehearse(self.revival, self.stock, 0x84),
                         (0x785e733e, "version rejected"))

    def test_alternate_rollback(self):
        self.assertEqual(lab.rehearse(self.revival, self.stock, 0x05),
                         (0xf85e733e, "staging checks passed"))

    def test_corruption(self):
        self.assertEqual(lab.rehearse(self.revival, self.stock, 0x05, damage=True),
                         (0xf85e733e, "CRC mismatch"))

    def test_groove_staging_and_ordinary_rollback(self):
        stock, groove = lab.pair("groove")
        self.assertEqual(lab.rehearse(stock, groove, 0x84)[1], "staging checks passed")
        self.assertEqual(lab.rehearse(groove, stock, 0x84)[1], "version rejected")
        self.assertEqual(lab.rehearse(stock, groove, 0x84, damage=True)[1], "CRC mismatch")
