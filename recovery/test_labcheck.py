import unittest
from unittest.mock import patch

from . import labcheck
from .verify import ROOT


class ProfileChecks(unittest.TestCase):
    def test_rejects_wrong_source_and_wrong_profile_before_reading(self):
        with patch.object(labcheck.second_reader, "read") as reader:
            with self.assertRaisesRegex(ValueError, "Mismatch"):
                labcheck.check(b"", b"", "classic", b"")
            with patch.object(labcheck, "BASE", labcheck.sha256(b"A").hexdigest()), \
                    patch.object(labcheck, "STOCK", labcheck.sha256(b"B").hexdigest()):
                with self.assertRaisesRegex(ValueError, "Mismatch"):
                    labcheck.check(b"A", b"B", "classic", b"wrong candidate")
            reader.assert_not_called()

    def test_transfer_boundaries(self):
        stock = bytes(65536)
        change = bytearray(stock)
        for n in (0, 1023, 1024, 65535):
            change[n] = 1
        self.assertEqual(labcheck.changes(stock, change), (4, (0, 1, 63)))
        with self.assertRaises(ValueError):
            labcheck.changes(stock, change[:-1])

    @unittest.skipUnless((ROOT / "private").is_dir(), "Requires private archive and assembler")
    def test_local_profiles(self):
        result = labcheck.reproduce()
        self.assertEqual(set(result), {"classic", "groove"})
        for profile, count in (("classic", 212), ("groove", 264)):
            self.assertEqual(result[profile]["changed_bytes"], count)
            self.assertEqual(result[profile]["crc_words"], 64)
