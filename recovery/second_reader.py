"""Independently read canonical mono updater WAVs in memory. No playback or export."""

import argparse
import json
import struct
import sys
from zipfile import BadZipFile

from .check_signals import PROFILES, payload


# Each cell spans five signed PCM samples. S is a short half period.
# L and R are the leading and trailing cells of a long half period.
_CELLS = {
    (28672, 32767, 32767, 32767, 10752): ord("S"),
    (28672, 32767, 32767, 32767, 32767): ord("L"),
    (32767, 32767, 32767, 32767, 10752): ord("R"),
}
_CELLS.update({tuple(-s for s in cell): symbol + 32 for cell, symbol in _CELLS.items()})


def _bits(wav):
    if not 44 <= len(wav) <= 64 * 1024 * 1024 or (len(wav) - 44) % 10:
        raise ValueError("Invalid mono WAV length")
    if (wav[:4] != b"RIFF" or wav[8:16] != b"WAVEfmt " or wav[36:40] != b"data"
            or int.from_bytes(wav[4:8], "little") != len(wav) - 8
            or int.from_bytes(wav[40:44], "little") != len(wav) - 44
            or struct.unpack_from("<IHHIIHH", wav, 16) != (16, 1, 1, 44100, 88200, 2, 16)):
        raise ValueError("Expected canonical mono PCM with exact chunk lengths")
    samples = struct.iter_unpack("<5h", memoryview(wav)[44:])
    try:
        cells = bytes(map(_CELLS.__getitem__, samples))
    except KeyError:
        raise ValueError("Unrecognized five-sample PCM cell") from None
    bits = cells.replace(b"Ss", b"1").replace(b"LRlr", b"0")
    if bits.translate(None, b"01"):
        raise ValueError("Incomplete or out-of-order PCM cells")
    return bits


def _crc(block):
    crc = 0xFFFF
    for value in block:
        crc ^= value
        for _ in range(8):
            crc = (crc >> 1) ^ (0x8408 if crc & 1 else 0)
    return crc


def read(model, wav, *, lab=False):
    """Return the validated image and the actual trailer bytes, both in memory."""
    if model not in PROFILES or type(lab) is not bool or (lab and model != "bass"):
        raise ValueError("Unsupported mono profile")
    identity, size, page, first_gap = PROFILES[model]
    if lab:
        identity = "b22f00ff00ff0103"
    bits = _bits(wav)
    offset = 0

    def take(length):
        nonlocal offset
        start = offset
        offset += length
        if offset > len(bits):
            raise ValueError("Truncated packet")
        return bits[start:offset]

    def octets(count):
        packet = take(8 * count)
        return bytes(int(packet[i:i + 8][::-1], 2) for i in range(0, len(packet), 8))

    def record(lead, count, *, is_page=False):
        if take(lead + 1) != b"1" * lead + b"0":
            raise ValueError("Wrong packet spacing")
        tag, = octets(1)
        if is_page and tag == 0x4E:
            value, complement = octets(2)
            if value + complement != 255:
                raise ValueError("Invalid fill complement")
            return bytes([value]) * count
        if tag != 0xA9:
            raise ValueError("Unexpected packet type")
        data = octets(count)
        if is_page and octets(3) != b"UUU":
            raise ValueError("Invalid page footer")
        if octets(1)[0] != sum(data) % 256:
            raise ValueError("Invalid packet checksum")
        return data

    header = record(10000, 32)
    if header != b"KORG SYSTEM FILE" + bytes.fromhex(identity) + bytes(8):
        raise ValueError("Wrong model or release")
    gap = 350 if page == 256 else 700
    image = b"".join(record(first_gap if index == 0 else gap, page, is_page=True)
                     for index in range(size // page))
    if sum(word for word, in struct.iter_unpack("<H", image)) % 65536:
        raise ValueError("Image word sum mismatch")
    trailer = record(gap, 2 * (size // 1024))
    if bits[offset:] != b"1" * 4000:
        raise ValueError("Invalid end padding or trailing data")
    for index, (expected,) in enumerate(struct.iter_unpack("<H", trailer)):
        if _crc(image[index * 1024:(index + 1) * 1024]) != expected:
            raise ValueError("Block CRC mismatch")
    return image, trailer


def main(argv=None):
    """Compare both readers on catalog-pinned stock archives only."""
    from .check_signals import decoded

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", nargs="?", choices=["all", *PROFILES], default="all")
    model = parser.parse_args(argv).model
    models = PROFILES if model == "all" else [model]
    results = {}
    for name in models:
        try:
            wav = payload(name)
            result = read(name, wav)
            if result != decoded(name, wav):
                raise ValueError("Reader disagreement")
            results[name] = {"image_bytes": len(result[0]), "crc_words": len(result[1]) // 2}
        except (ValueError, OSError, BadZipFile, KeyError, RuntimeError):
            print(f"Stop. Failed archive or reader check for {name}.", file=sys.stderr)
            return 1
    print(json.dumps({"matched": results, "physical_restore": "unverified"}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
