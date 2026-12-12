"""Offline codec for the mono FSK container used by the Volca Bass 1.02 updater.

Only exact digital files are supported. A valid container says nothing about
the suitability of the code it carries for a particular instrument.
"""

import binascii
import struct


IMAGE_SIZE = 65536
PAGE_SIZE = 256
_MAGIC = b"KORG SYSTEM FILE"
_DEVICE = 0xFF002FB2
_DATA = 0xA9
_FILL = 0x4E
_FOOTER = b"\x55" * 3


def _wav_header(size):
    return struct.pack(
        "<4sI8sIHHIIHH4sI",
        b"RIFF", size + 36, b"WAVEfmt ", 16, 1, 1, 44100, 88200, 2, 16, b"data", size,
    )


def _system_header(version):
    major, minor = version
    return struct.pack("<16sIBB2B8x", _MAGIC, _DEVICE, 0, 255, major, minor)


def _cycle(half):
    # A bit occupies one complete positive/negative period of shaped PCM.
    pulse = [28672] + [32767] * (half - 2) + [10752]
    return struct.pack(f"<{2 * half}h", *pulse, *(-x for x in pulse))


_ZERO, _ONE = _cycle(10), _cycle(5)
_OCTET = tuple(
    b"".join(_ONE if value & (1 << bit) else _ZERO for bit in range(8))
    for value in range(256)
)
_REFLECT = bytes(int(f"{n:08b}"[::-1], 2) for n in range(256))


def _trailer(image):
    # CRC-16 with reflected 0x1021, initial 0xffff and no final xor.
    # crc_hqx is MSB-first. Reflecting each input and output byte and
    # packing high byte first gives the required little-endian CRC words.
    words = (
        binascii.crc_hqx(image[i:i + 1024].translate(_REFLECT), 0xffff)
        for i in range(0, IMAGE_SIZE, 1024)
    )
    return struct.pack(">64H", *words).translate(_REFLECT)


def encode(image: bytes, version: tuple[int, int] = (1, 2)) -> bytes:
    """Wrap a complete 64 KiB image. Version refers only to the WAV header."""
    if len(image) != IMAGE_SIZE:
        raise ValueError("Expected a 65536-byte Volca Bass image")
    if len(version) != 2 or any(type(v) is not int or not 0 <= v <= 255 for v in version):
        raise ValueError("Expected a major and minor version byte")

    pcm = bytearray()

    def packet(lead, payload):
        pcm.extend(_ONE * lead)
        pcm.extend(_ZERO)
        pcm.extend(b"".join(_OCTET[b] for b in payload))

    def data(lead, body, footer=b""):
        packet(lead, bytes([_DATA]) + body + footer + bytes([sum(body) & 255]))

    data(10000, _system_header(version))
    for i in range(0, IMAGE_SIZE, PAGE_SIZE):
        page = image[i:i + PAGE_SIZE]
        lead = 4000 if i == 0 else 350
        value = page[0]
        if page.count(value) == PAGE_SIZE:
            packet(lead, bytes([_FILL, value, value ^ 255]))
        else:
            data(lead, page, _FOOTER)
    data(350, _trailer(image))
    pcm.extend(_ONE * 4000)
    return _wav_header(len(pcm)) + pcm


class _Reader:
    """Consume fixed-length fields so embedded sync-like data stays intact."""

    def __init__(self, wav):
        self.wav = wav
        self.pos = 44

    def expect(self, pcm):
        if not self.wav.startswith(pcm, self.pos):
            raise ValueError(f"Invalid or truncated FSK framing at byte {self.pos}")
        self.pos += len(pcm)

    def octet(self):
        value = 0
        for bit in range(8):
            if self.wav.startswith(_ONE, self.pos):
                self.pos += len(_ONE)
                value |= 1 << bit
            else:
                self.expect(_ZERO)
        return value

    def marker(self, lead):
        self.expect(_ONE * lead + _ZERO)
        return self.octet()

    def data(self, size, footer=b""):
        body = bytes(self.octet() for _ in range(size))
        if bytes(self.octet() for _ in footer) != footer:
            raise ValueError("Invalid page footer")
        if self.octet() != sum(body) & 255:
            raise ValueError("Invalid packet checksum")
        return body


def decode(wav: bytes) -> bytes:
    """Validate a canonical Volca Bass WAV and return its image without CRCs."""
    if len(wav) < 44 or wav[:44] != _wav_header(len(wav) - 44):
        raise ValueError("Invalid WAV format or length")
    reader = _Reader(wav)
    if reader.marker(10000) != _DATA:
        raise ValueError("Missing system header")
    header = reader.data(32)
    if header != _system_header(header[22:24]):
        raise ValueError("Unexpected system header for Volca Bass")

    image = bytearray()
    for i in range(IMAGE_SIZE // PAGE_SIZE):
        marker = reader.marker(4000 if i == 0 else 350)
        if marker == _FILL:
            value = reader.octet()
            if reader.octet() != value ^ 255:
                raise ValueError(f"Invalid fill complement on page {i}")
            image.extend(bytes([value]) * PAGE_SIZE)
        elif marker == _DATA:
            image.extend(reader.data(PAGE_SIZE, _FOOTER))
        else:
            raise ValueError(f"Invalid marker on page {i}")

    if reader.marker(350) != _DATA:
        raise ValueError("Missing CRC trailer")
    if reader.data(128) != _trailer(image):
        raise ValueError("Image CRC mismatch")
    reader.expect(_ONE * 4000)
    if reader.pos != len(wav):
        raise ValueError("Unexpected trailing samples")
    return bytes(image)
