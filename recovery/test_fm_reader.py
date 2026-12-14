"""Original FM stage-order and integrity tests. No updater file is generated."""

from contextlib import redirect_stderr, redirect_stdout
from hashlib import sha256
from importlib.util import find_spec
from io import StringIO
import struct
import unittest
from unittest.mock import patch

from . import fm_reader as reader, stereo
from .test_kick_reader import _data, _pack, _sync


def _fixture(identity, value, gap=35):
    """Two nonzero fill pages, one data page and 509 zero fill pages."""
    fill = _pack(bytes([0x4E, value, value ^ 255]))
    symbols = (_sync(10000) + _data(identity) + _sync(8000) + fill + _sync(gap) + fill
               + _sync(gap) + _data(bytes(256))
               + (_sync(gap) + _pack(b"\x4e\x00\xff")) * 509 + b"\x09" * (4000 + gap))
    image = bytes([value]) * 512 + bytes(510 * 256)
    return symbols, image


def _digest(data):
    return sha256(data).hexdigest()


class FMReaderTests(unittest.TestCase):
    def setUp(self):
        # Stand-ins for two files. The tests inject symbol streams after the
        # file-pair check. The real PCM reader is exercised by test_kick_reader.
        self.wavs = (b"synthetic first file", b"synthetic second file")
        first, a = _fixture(reader._HEADERS[0], 1)
        second, b = _fixture(reader._HEADERS[1], 255)
        self.images = a, b
        self.symbols = dict(zip(self.wavs, (first, second)))
        pins = patch.multiple(reader, _WAV_HASHES=tuple(map(_digest, self.wavs)),
                              _IMAGE_HASHES=(_digest(a), _digest(b)), _RELEASE_HASH=_digest(a + b))
        pins.start()
        self.addCleanup(pins.stop)
        decoding = patch.object(reader, "_symbols", side_effect=self.symbols.__getitem__)
        self.decode = decoding.start()
        self.addCleanup(decoding.stop)

    def test_both_files_checked_before_decoding(self):
        a, b = self.wavs
        for pair in ((), (a,), (b,), (b, a), (a, a), (b, b), (a, b, a), (a, None), a + b,
                     (a[:-1], b), (a, b[:-1]), (a + b"x", b), (a, b + b"x")):
            with self.subTest(pair=pair), self.assertRaises(ValueError):
                reader.read(pair)
        self.decode.assert_not_called()

    def test_ordered_pair_has_one_combined_checksum(self):
        # The halves have nonzero, cancelling word sums of 256 and -256.
        for part, residue in zip(self.images, (256, 65280)):
            self.assertEqual(sum(v for v, in struct.iter_unpack("<H", part)) % 65536, residue)
        self.assertTrue(reader.read(self.wavs) == b"".join(self.images))

    def test_wrong_stage_identity_and_fm2(self):
        fm2 = b"KORG SYSTEM FILE" + bytes.fromhex("e84e00ff00ff010c") + struct.pack("<Q", 196608)
        for identity in (reader._HEADERS[0], fm2, bytes(32)):
            self.symbols[self.wavs[1]], _ = _fixture(identity, 255)
            with self.assertRaisesRegex(ValueError, "identity"):
                reader.read(self.wavs)

    def test_fm_spacing_truncation_and_end(self):
        original = self.symbols[self.wavs[1]]
        wrong_gap, _ = _fixture(reader._HEADERS[1], 255, gap=30)
        for invalid in (wrong_gap, original[1:], original[:18051], original[:-1], original + b"\x09"):
            self.symbols[self.wavs[1]] = invalid
            with self.assertRaises(ValueError):
                reader.read(self.wavs)

    def test_damage_in_either_stage(self):
        for wave in self.wavs:
            original = self.symbols[wave]
            first_fill = 10049 + 8002
            data = first_fill + 2 * (4 + 37)
            for offset, error in ((10004, "CRC"), (first_fill + 3, "fill"),
                                  (data + 3, "CRC"), (data + 344, "ECC")):
                damaged = bytearray(original)
                damaged[offset] ^= 1
                self.symbols[wave] = damaged
                with self.subTest(offset=offset), self.assertRaisesRegex(ValueError, error):
                    reader.read(self.wavs)
            self.symbols[wave] = original

    def test_stage_digest_word_sum_and_release_digest_are_independent(self):
        with patch.object(reader, "_RELEASE_HASH", _digest(b"".join(reversed(self.images)))):
            with self.assertRaisesRegex(ValueError, "ordered image digest"):
                reader.read(self.wavs)
        self.symbols[self.wavs[1]], altered = _fixture(reader._HEADERS[1], 2)
        with self.assertRaisesRegex(ValueError, "digest mismatch at stage 2"):
            reader.read(self.wavs)
        with patch.object(reader, "_IMAGE_HASHES", (_digest(self.images[0]), _digest(altered))), \
                patch.object(reader, "_RELEASE_HASH", _digest(self.images[0] + altered)):
            with self.assertRaisesRegex(ValueError, "combined word sum"):
                reader.read(self.wavs)

    def test_reference_mismatch_prints_no_report(self):
        with patch.object(stereo, "_files", return_value=self.wavs), \
                patch.object(stereo, "inspect", return_value=1024), \
                patch.object(stereo, "_symbols", return_value=b"different"), \
                redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
            self.assertEqual(reader.main([]), 1)
        self.assertEqual(out.getvalue(), "")
        self.assertIn("Stop.", err.getvalue())


@unittest.skipUnless(find_spec("numpy") and (stereo.ROOT / "private").is_dir(),
                     "Requires NumPy and the original FM private archive")
class FMArchiveTests(unittest.TestCase):
    def test_ordered_byte_comparison(self):
        reference = bytearray()
        check = stereo._check_packet

        def collect(packet):
            body = check(packet)
            if len(body) == 256:
                reference.extend(body)
            return body

        with patch.object(stereo, "_check_packet", side_effect=collect):
            report = reader.compare()
        self.assertEqual(report["image_bytes"], 262144)
        self.assertEqual(report["image_sha256"], _digest(reference))
        self.assertEqual(report["physical_restore"], "unverified")
        counts = [(s["matched_symbols"], s["data_pages"], s["fill_pages"]) for s in report["stages"]]
        self.assertEqual(counts, [(194935, 439, 73), (169677, 366, 146)])
        wavs = stereo._files("fm")
        with patch.object(stereo, "_symbols", side_effect=AssertionError), \
                patch.object(stereo, "_check_packet", side_effect=AssertionError):
            self.assertTrue(reader.read(wavs) == reference, "Original FM image disagreement")
        for invalid in (wavs[:1], wavs[::-1], wavs[:1] * 2, wavs[1:] * 2):
            with self.assertRaises(ValueError):
                reader.read(invalid)


if __name__ == "__main__":
    unittest.main()
