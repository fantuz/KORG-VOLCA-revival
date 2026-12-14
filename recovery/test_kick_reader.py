"""Kick fault injection with invented signals and optional local stock comparison."""

import binascii
from contextlib import redirect_stderr, redirect_stdout
from hashlib import sha256
from importlib.util import find_spec
from io import BytesIO, StringIO
from math import cos, pi, sin
import struct
import unittest
from unittest.mock import patch
import wave

from . import kick_reader as reader, stereo


def _tone(code):
    level = (22000 if code & 1 else 5400) * (-1 if code & 4 else 1)
    axis = cos if code & 2 else sin
    return [round(level * axis(i * pi / 4)) for i in range(8)]


def _wav(pcm):
    with BytesIO() as stream:
        with wave.open(stream, "wb") as output:
            output.setparams((2, 2, 44100, 0, "NONE", ""))
            output.writeframes(pcm)
        return stream.getvalue()


def _pack(data):
    value = int.from_bytes(data, "little")
    return bytes((value >> shift) & 63 for shift in range(0, len(data) * 8, 6))


def _sync(gap):
    return b"\x09" * gap + b"\x2d\x08"


def _data(body):
    crc = binascii.crc_hqx(body, 65535).to_bytes(2, "little")
    ecc = b"\0\0\x03" if body == bytes(256) else b""
    return _pack(b"\xa9" + body + ecc + crc)


def _fill(value):
    return _sync(30) + _pack(bytes([0x4E, value, 255 - value]))


class KickReaderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Synthetic stereo tones and packet symbols stay separate. No updater WAV.
        cls.tones = [struct.pack("<16h", *[v for pair in zip(_tone(x % 8), _tone(x // 8))
                                          for v in pair]) for x in range(64)]
        cls.header = _sync(10000) + _data(reader._HEADER)
        cls.start = cls.header + _sync(8000) + _data(bytes(256))
        cls.tail = _fill(0) * 507 + b"\x09" * 4030
        cls.symbols = cls.start + _fill(1) * 2 + _fill(255) * 2 + cls.tail
        cls.image = bytes(256) + b"\x01" * 512 + b"\xff" * 512 + bytes(507 * 256)

    def test_all_64_stereo_symbols(self):
        self.assertEqual(reader._symbols(_wav(b"".join(self.tones))), bytes(range(64)))
        for samples in ([0] * 8, [x * 2 for x in _tone(0)], _tone(0)[1:] + _tone(0)[:1]):
            with self.assertRaises(ValueError):
                reader._channel(samples)

    def test_swapped_duplicated_silent_and_slipped_channels(self):
        prefix = b"".join(self.tones[s] for s in _sync(10000))
        left = b"".join(prefix[i:i+2] for i in range(0, len(prefix), 4))
        right = b"".join(prefix[i+2:i+4] for i in range(0, len(prefix), 4))
        for a, b in ((right, left), (left, left), (right, right), (left, bytes(len(left))),
                     (left, right[2:] + right[:2])):
            pcm = b"".join(a[i:i+2] + b[i:i+2] for i in range(0, len(a), 2))
            with self.assertRaisesRegex(ValueError, "sync|phase|amplitude"):
                reader.read(_wav(pcm))

    def test_invalid_wav_geometry_and_trailing_pcm(self):
        wav = _wav(self.tones[0] * 2)
        for data in (wav[:43], wav[:-4], wav[:-32], wav + self.tones[0],
                     _wav(self.tones[0][4:]), wav[:22] + b"\x01" + wav[23:],
                     wav[:24] + struct.pack("<I", 48000) + wav[28:]):
            with self.assertRaises(ValueError):
                reader._symbols(data)

    def test_crc_and_ecc_vectors(self):
        self.assertEqual(reader._crc(b"123456789"), 0x29B1)
        self.assertEqual(reader._ecc(bytes(256)), bytes.fromhex("000003"))
        self.assertEqual(reader._ecc(b"\x01" + bytes(255)), bytes.fromhex("555557"))
        self.assertEqual(reader._ecc(bytes(255) + b"\x80"), bytes.fromhex("aaaaab"))
        for page in (bytes(range(256)), bytes((i * 37 + i // 3) % 256 for i in range(256))):
            self.assertEqual(reader._ecc(page), stereo._ecc(page))
            self.assertEqual(reader._crc(page), binascii.crc_hqx(page, 65535))

    def test_invalid_packets_and_padding(self):
        body = _data(bytes(256))
        for index, corruption, error in ((0, 1, "type"), (2, 1, "CRC"), (344, 1, "ECC"),
                                         (348, 1, "CRC"), (349, 32, "padding")):
            damaged = bytearray(body)
            damaged[index] ^= corruption
            with self.subTest(index=index), self.assertRaisesRegex(ValueError, error):
                reader._packet(BytesIO(_sync(30) + damaged), 30)
        for fragment in (body[:-1], b"", _pack(b"\x4e\x01\xff"), _pack(b"\x0e\x00\xff")):
            with self.assertRaises(ValueError):
                reader._packet(BytesIO(_sync(30) + fragment), 30)

    def test_header_timing_truncation_and_ending(self):
        invalid = (_sync(10000) + _data(bytes(32)), self.symbols[1:],
                   self.header + b"\x09" + self.symbols[len(self.header):],
                   self.symbols[:len(self.start) - 1], self.symbols[:-1], self.symbols + b"\x09")
        for symbols in invalid:
            with self.assertRaises(ValueError):
                reader._image(symbols)
        damaged = bytearray(self.symbols)
        damaged[10004] ^= 1
        with self.assertRaisesRegex(ValueError, "CRC"):
            reader._image(damaged)

    def test_ordered_image_sum_and_digest(self):
        with self.assertRaisesRegex(ValueError, "digest"):
            reader._image(self.symbols)
        with patch.object(reader, "_IMAGE_SHA256", sha256(self.image).hexdigest()):
            image, fills = reader._image(self.symbols)
            self.assertTrue(image == self.image)
            self.assertEqual(fills, 511)
            swapped = self.start + _fill(255) * 2 + _fill(1) * 2 + self.tail
            with self.assertRaisesRegex(ValueError, "digest"):
                reader._image(swapped)
            changed = self.start + _fill(1) * 2 + _fill(255) + _fill(0) + self.tail
            with self.assertRaisesRegex(ValueError, "word sum"):
                reader._image(changed)
            with patch.object(reader, "_symbols", return_value=self.symbols):
                with self.assertRaisesRegex(ValueError, "waveform"):
                    reader.read(b"unrecognized")

    def test_comparison_fails_closed_on_disagreement(self):
        with patch.object(stereo, "_files", return_value=[b"fixture"]), \
                patch.object(reader, "_extract", return_value=(self.image, 511, self.symbols)), \
                patch.object(stereo, "_symbols", return_value=self.symbols[:-1]), \
                redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
            self.assertEqual(reader.main([]), 1)
        self.assertEqual(out.getvalue(), "")
        self.assertIn("Stop.", err.getvalue())


@unittest.skipUnless(find_spec("numpy") and (stereo.ROOT / "private").is_dir(),
                     "Requires NumPy and the private archive")
class KickArchiveTests(unittest.TestCase):
    def test_complete_archive_and_byte_comparison(self):
        # Collect only the validated page bodies from the original reader.
        reference = bytearray()
        check = stereo._check_packet

        def collect(packet):
            body = check(packet)
            if len(body) == 256:
                reference.extend(body)
            return body

        with patch.object(stereo, "_check_packet", side_effect=collect):
            self.assertEqual(reader.compare(), {
                "model": "kick", "version": "1.05", "matched_symbols": 158121,
                "image_bytes": 131072, "data_pages": 340, "fill_pages": 172,
                "physical_restore": "unverified",
            })
        wav, = stereo._files("kick")
        with patch.object(stereo, "_symbols", side_effect=AssertionError), \
                patch.object(stereo, "_check_packet", side_effect=AssertionError):
            self.assertTrue(reader.read(wav) == reference, "Image disagreement")


if __name__ == "__main__":
    unittest.main()
