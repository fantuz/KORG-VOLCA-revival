import unittest

from . import stock_crc
from .verify import ROOT


@unittest.skipUnless((ROOT / "private").is_dir(), "Requires private archive")
class StockLoopTests(unittest.TestCase):
    def test_archived_checksums_and_single_bit_faults(self):
        expected = {"bass": (64, 2), "beats": (32, 2), "keys": (128, 2),
                    "modular": (96, 4), "nubass": (112, 4), "monotribe-jp": (32, 2)}
        self.assertEqual(stock_crc.LOOPS.keys(), expected.keys())
        for model, result in expected.items():
            with self.subTest(model=model):
                self.assertEqual(stock_crc.rehearse(model), result)
