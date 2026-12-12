"""Run from the repository root with python -m unittest bass.test_codec."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

from bass import codec


STOCK_WAV = Path(os.environ.get(
    "VOLCA_BASS_WAV",
    Path(__file__).resolve().parents[2] / "volcabass_updater_0102" / "volcabass_sys_0102.wav",
))


class CodecTests(unittest.TestCase):
    @unittest.skipUnless(STOCK_WAV.is_file(), "Set VOLCA_BASS_WAV to the original 1.02 WAV")
    def test_stock(self):
        wav = STOCK_WAV.read_bytes()
        self.assertEqual(sha256(wav).hexdigest(),
                         "a2bea4d82ec7d65d585e9fcc8d9f3df4445f9a3b68cad91a718b8462ef35610f")
        image = codec.decode(wav)
        self.assertEqual(sha256(image).hexdigest(),
                         "c60221ac1f5bf20aa083e3ce7f9ef6dc6605416426c19dbb3c93924d80b8e628")
        self.assertTrue(codec.encode(image) == wav, "Stock rebuild differs")

    def test_edit_pages(self):
        # Uniform pages, new data in a former fill page, 1 KiB boundary,
        # a false packet marker inside data, and the last byte of the image.
        image = bytearray(b"\xff" * codec.IMAGE_SIZE)
        image[0], image[1023], image[1024], image[-1] = 1, 45, 254, 0
        image[1300:1302] = b"\x7f\xa9"
        image[8000:8016] = bytes(range(16))
        image[8192:8448] = bytes(256)
        wav = codec.encode(bytes(image), version=(1, 3))
        self.assertNotEqual(wav, codec.encode(bytes(image)))
        self.assertTrue(codec.decode(wav) == image)

    def test_invalid_input(self):
        for size in (0, 65535, 65537):
            with self.assertRaises(ValueError):
                codec.encode(bytes(size))
        with self.assertRaises(ValueError):
            codec.encode(bytes(65536), version=(256, 0))

    def test_packet_errors(self):
        # 1, 2, 4 all take the same number of PCM samples per encoded byte.
        # Swapping 1 and 2 preserves the additive checksum, but changes CRC.
        wav = codec.encode(b"\x01\x02" + bytes(65534))
        one, two, four = (codec._OCTET[n] for n in (1, 2, 4))
        start = wav.index(codec._OCTET[0xa9] + one + two) + len(codec._OCTET[0xa9])
        for replacement, error in ((one + four, "checksum"), (two + one, "CRC")):
            damaged = wav[:start] + replacement + wav[start + len(replacement):]
            with self.assertRaisesRegex(ValueError, error):
                codec.decode(damaged)

    def test_fill_error(self):
        wav = codec.encode(b"\x01" * codec.IMAGE_SIZE)
        packet = codec._OCTET[0x4e] + codec._OCTET[1] + codec._OCTET[254]
        corrupt = codec._OCTET[0x4e] + codec._OCTET[1] + codec._OCTET[253]
        with self.assertRaisesRegex(ValueError, "fill complement"):
            codec.decode(wav.replace(packet, corrupt, 1))

    def test_system_header(self):
        wav = codec.encode(bytes(codec.IMAGE_SIZE))
        header = codec._system_header((1, 2))
        # Swap two device ID bytes without changing the header checksum.
        wrong_id = header[:16] + header[16:18][::-1] + header[18:]
        for body, error in ((wrong_id, "system header"),
                            (codec._system_header((2, 2)), "checksum")):
            damaged = wav.replace(
                b"".join(codec._OCTET[n] for n in header),
                b"".join(codec._OCTET[n] for n in body),
                1,
            )
            with self.assertRaisesRegex(ValueError, error):
                codec.decode(damaged)

    def test_framing(self):
        wav = codec.encode(bytes(codec.IMAGE_SIZE))
        for damaged in (b"", wav[:42], wav[:-100], wav + b"junk"):
            with self.assertRaisesRegex(ValueError, "WAV"):
                codec.decode(damaged)
        for pcm in (wav[44:-20], wav[44:] + codec._ONE, wav[44:len(wav) // 2]):
            with self.assertRaisesRegex(ValueError, "framing|trailing"):
                codec.decode(codec._wav_header(len(pcm)) + pcm)


if __name__ == "__main__":
    unittest.main()
