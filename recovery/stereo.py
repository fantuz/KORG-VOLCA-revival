"""Read-only digital checks for the current stereo SYRO update files.

Run python -m recovery.stereo. No conversion, extraction or device access.
ECC convention: https://github.com/korginc/volcasample/blob/master/syro/korg_syro_func.c
"""

import binascii
import hashlib
import json
import struct
from zipfile import ZipFile

from .verify import ROOT, check_bytes, verify


# Exact on-wire device, sequence and release bytes. The decoded-page digests
# also detect page permutations that preserve all CRCs and the additive sum.
PROFILES = {
    "kick": (("b93300ff00ff0105", "f585e4eea3877e1f740545caa106ccf013784a235b99c0adfc89b98c6644c2ee"),),
    "fm": (("ba3300ff00ff006b", "8a9741def4357b6fb4175b7cd591edda1af563889f5eec6ab729d4a6e8417ea4"),
           ("ba3300ff01ff006b", "73419396a28426885f229e3e6f374f0ff4c8511e5ffae4e8f9b7cc943a02960d")),
    "sample": (("b83300ff00ff012a", "4ea3647d489210cdbbba3562b48cc2ff2a6a851a00e5564f1247afc15a5f17b4"),),
    "drum": (("334300ff00ff010e", "27c2bee13220ed155354c8ac993c0559de145691e6520e2b2ab9b9f7b10b704d"),),
}


def _symbols(model, wav):
    import numpy as np

    size = len(wav) - 44
    if size <= 0 or size % 32 or wav[:44] != struct.pack(
            "<4sI8sIHHIIHH4sI", b"RIFF", size + 36, b"WAVEfmt ", 16, 1, 2,
            44100, 176400, 4, 16, b"data", size):
        raise ValueError("Expected complete 44.1 kHz stereo PCM update")
    # Each channel carries three bits in eight frames. Estimate sine and
    # cosine components from quarter-period taps, compensating for smoothing.
    a = np.frombuffer(wav, "<i2", offset=44).reshape(-1, 8, 2).astype(np.int32)
    factor = 4 if model == "drum" else 8
    x = (factor * a[:, 2] - a[:, 1]) // (factor - 1)
    y = (a[:, 3] - factor * a[:, 4]) // (factor - 1)
    level = np.maximum(abs(x), abs(y))
    high = level > 13000
    if (np.any(np.minimum(abs(x), abs(y)) > 500)
            or np.any(abs(level - np.where(high, 21844, 5461)) > 700)):
        raise ValueError("Invalid stereo symbol")
    channel = high.astype(np.uint8) | ((abs(y) > abs(x)) << 1) | ((x + y < 0) << 2)
    return (channel[:, 0] | (channel[:, 1] << 3)).astype(np.uint8).tobytes()


def _ecc(page):
    # Paired parity over the byte address and bit position of every set bit.
    address = columns = 0
    for index, byte in enumerate(page):
        columns ^= byte
        if byte.bit_count() & 1:
            address ^= index
    position = 0
    for bit in range(8):
        if columns & (1 << bit):
            position ^= bit
    parity = columns.bit_count() & 1

    def paired(value, length):
        return sum(((3 * ((value >> i) & 1)) ^ parity) << (2 * i) for i in range(length))

    return paired(address, 8).to_bytes(2, "big") + bytes([paired(position, 3) * 4 + 3])


def _decode(symbols, position, length):
    count = (8 * length + 5) // 6
    chunk = symbols[position:position+count]
    if len(chunk) != count:
        raise ValueError("Truncated packet")
    value = 0
    for symbol in reversed(chunk):
        value = (value << 6) | symbol
    if value.bit_length() > length * 8:
        raise ValueError("Invalid packet padding")
    return value.to_bytes(length, "little"), position + count


def _check_packet(packet):
    if len(packet) == 3:
        if packet[0] != 0x4e or packet[1] ^ packet[2] != 255:
            raise ValueError("Invalid fill complement")
        return packet[1:2] * 256
    if packet[0] != 0xa9 or len(packet) not in (35, 262):
        raise ValueError("Invalid packet type")
    body = packet[1:33] if len(packet) == 35 else packet[1:257]
    if binascii.crc_hqx(body, 0xffff) != int.from_bytes(packet[-2:], "little"):
        raise ValueError("Packet CRC mismatch")
    if len(packet) == 262 and packet[257:260] != _ecc(body):
        raise ValueError("Page ECC mismatch")
    return body


def _scan(model, part, symbols):
    tag, digest = PROFILES[model][part]
    pages = 1728 if model == "drum" else 512
    gap = 35 if model == "fm" else 30
    position = 0
    image = bytearray()
    for index in range(pages + 1):
        lead = 10000 if index == 0 else 8000 if index == 1 else gap
        sync = b"\x09" * lead + b"\x2d\x08"
        if not symbols.startswith(sync, position):
            raise ValueError(f"Packet {index} sync mismatch")
        position += len(sync)
        size = 35 if index == 0 else 3 if symbols[position:position+1] == b"\x0e" else 262
        packet, position = _decode(symbols, position, size)
        body = _check_packet(packet)
        if index:
            image.extend(body)
        elif body != b"KORG SYSTEM FILE" + bytes.fromhex(tag) + bytes(8):
            raise ValueError("Wrong model, version or file order")
    if symbols[position:] != b"\x09" * (gap + 4000):
        raise ValueError("Incorrect ending")
    if hashlib.sha256(image).hexdigest() != digest:
        raise ValueError("Decoded image differs from reference")
    return sum(image[::2]) + 256 * sum(image[1::2]), pages


def inspect(model, wavs):
    """Check an ordered sequence of WAV byte strings, returning 256-byte page count."""
    if model not in PROFILES or len(wavs) != len(PROFILES[model]):
        raise ValueError("Expected the complete release for the selected model")
    total = pages = 0
    for part, wav in enumerate(wavs):
        subtotal, count = _scan(model, part, _symbols(model, wav))
        total += subtotal
        pages += count
    # Original FM stores the word checksum across the two files together.
    if total & 0xffff:
        raise ValueError("Invalid release checksum")
    return pages


def _files(model):
    packages = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))["packages"]
    package, = (p for p in packages if p["model"] == model and p["status"] == "current")
    verify(package)
    wavs = []
    with ZipFile(ROOT / package["path"]) as archive:
        for member in package["payloads"]:
            data = archive.read(member["name"])
            check_bytes(data, member)
            wavs.append(data)
    return wavs


def verify_model(model):
    """Validate the private archive, original PCM hashes and decoded packets."""
    return inspect(model, _files(model))


if __name__ == "__main__":
    for name in PROFILES:
        print(name, verify_model(name), "stereo pages verified")
