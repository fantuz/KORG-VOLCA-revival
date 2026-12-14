"""In-memory synthetic fault tests and an optional private archive comparison."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
import unittest
from unittest.mock import patch

from bass.codec import encode
from . import check_signals, second_reader
from .verify import ROOT


class SecondReaderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # One nonuniform page with two words summing to zero modulo 65536.
        cls.image = b"\x01\x00\xff\xff" + bytes(65532)
        cls.wav = encode(cls.image)
        cls.bits = second_reader._bits(cls.wav)

    def test_independent_pcm_and_crc(self):
        with patch("bass.codec._Reader", side_effect=AssertionError), \
                patch("bass.codec._trailer", side_effect=AssertionError), \
                patch.object(check_signals, "decoded", side_effect=AssertionError):
            image, trailer = second_reader.read("bass", self.wav)
        self.assertTrue(image == self.image)
        self.assertEqual(len(trailer), 128)
        self.assertEqual(trailer[2:], b"\xed\xf6" * 63)
        self.assertEqual(second_reader._crc(b"123456789"), 0x6F91)

    def test_lab_identity_is_explicit_and_bass_only(self):
        lab = encode(self.image, version=(1, 3))
        self.assertTrue(second_reader.read("bass", lab, lab=True)[0] == self.image)
        for model, data, flag in (("bass", lab, False), ("bass", self.wav, True),
                                  ("keys", self.wav, False), ("keys", lab, True),
                                  ("bass", lab, 1), ("kick", lab, False)):
            with self.subTest(model=model, flag=flag), self.assertRaises(ValueError):
                second_reader.read(model, data, lab=flag)

    def test_pcm_damage_and_wrong_lengths(self):
        wav = self.wav
        for data in (b"", wav[:44], wav[:-1], wav[:-20], wav + wav[44:64],
                     wav[:22] + b"\x02" + wav[23:], wav[:44] + b"\x01" + wav[45:],
                     wav[:44] + wav[54:64] + wav[44:54] + wav[64:]):
            with self.assertRaises(ValueError):
                second_reader.read("bass", data)

    def test_packet_boundaries_and_corruption(self):
        bits = self.bits
        first_tag = 10001 + 34 * 8 + 4001
        footer = first_tag + (1 + 256) * 8
        complement = footer + 4 * 8 + 351 + 2 * 8
        for index, error in ((0, "spacing"), (first_tag, "packet type"), (footer, "footer"),
                             (footer + 24, "checksum"), (complement, "complement")):
            damaged = bits[:index] + bytes([bits[index] ^ 1]) + bits[index + 1:]
            with self.subTest(index=index), patch.object(second_reader, "_bits", return_value=damaged):
                with self.assertRaisesRegex(ValueError, error):
                    second_reader.read("bass", self.wav)
        for damaged in (bits[:first_tag], bits[:-1], bits + b"1"):
            with patch.object(second_reader, "_bits", return_value=damaged):
                with self.assertRaises(ValueError):
                    second_reader.read("bass", self.wav)

    def test_crc_catches_swapped_trailer_bytes_with_valid_packet_sum(self):
        bits = self.bits
        offset = len(bits) - 4000 - (128 + 1) * 8 + 16
        damaged = bits[:offset] + bits[offset + 8:offset + 16] + bits[offset:offset + 8] + bits[offset + 16:]
        with patch.object(second_reader, "_bits", return_value=damaged):
            with self.assertRaisesRegex(ValueError, "Block CRC"):
                second_reader.read("bass", self.wav)
        with self.assertRaisesRegex(ValueError, "word sum"):
            second_reader.read("bass", encode(b"\x01" + bytes(65535)))

    def test_cli_only_reports_aggregate_results_and_stops_on_disagreement(self):
        with patch.object(second_reader, "payload", return_value=self.wav):
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(second_reader.main(["bass"]), 0)
            self.assertEqual(json.loads(out.getvalue()), {
                "matched": {"bass": {"image_bytes": 65536, "crc_words": 64}},
                "physical_restore": "unverified",
            })
            with patch.object(check_signals, "decoded", return_value=(self.image, b"")), \
                    redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
                self.assertEqual(second_reader.main(["bass"]), 1)
            self.assertEqual(out.getvalue(), "")
            self.assertIn("Stop.", err.getvalue())


@unittest.skipUnless((ROOT / "private").is_dir(), "Requires private archives")
class ArchiveReaderTests(unittest.TestCase):
    def test_all_six_stock_images_and_actual_trailers(self):
        expected = {"bass": 64, "beats": 32, "keys": 128, "monotribe-jp": 32, "nubass": 112, "modular": 96}
        self.assertEqual(second_reader.PROFILES.keys(), expected.keys())
        for model, blocks in expected.items():
            with self.subTest(model=model):
                wav = check_signals.payload(model)
                pair = second_reader.read(model, wav)
                self.assertEqual(tuple(map(len, pair)), (1024 * blocks, 2 * blocks))
                self.assertTrue(pair == check_signals.decoded(model, wav), "Reader disagreement")


if __name__ == "__main__":
    unittest.main()
