"""Cross-check the cataloged Kick 1.05 stereo WAV in memory. No playback or export."""

import argparse
from hashlib import sha256
from io import BytesIO
import json
from math import sqrt
import struct
import sys
from zipfile import BadZipFile


# Pin this reader to the one release independently of the comparison path.
_WAV_SHA256 = "8808860abb83fde20890653b8a5f1aa38338500edad9e9d0844a6bb738e51256"
_IMAGE_SHA256 = "f585e4eea3877e1f740545caa106ccf013784a235b99c0adfc89b98c6644c2ee"
_HEADER = b"KORG SYSTEM FILE" + bytes.fromhex("b93300ff00ff0105") + bytes(8)
_DIAGONAL = sqrt(0.5)


def _channel(samples):
    # Correlate all eight frames against a full sine and cosine cycle.
    a, b, c, d, e, f, g, h = samples
    sine = (c - g + (b + d - f - h) * _DIAGONAL) / 4
    cosine = (a - e + (b - d - f + h) * _DIAGONAL) / 4
    power = sine * sine + cosine * cosine
    # Acceptance windows checked on the archived Kick and original FM WAVs.
    if not (2500**2 <= power <= 7000**2 or 17000**2 <= power <= 25000**2):
        raise ValueError("Unexpected channel amplitude")
    if abs(abs(sine) - abs(cosine)) < 200:
        raise ValueError("Ambiguous channel phase")
    axis = abs(cosine) > abs(sine)
    negative = (cosine if axis else sine) < 0
    return int(power >= 17000**2) | (axis << 1) | (negative << 2)


def _symbols(wav):
    size = len(wav) - 44
    if not 0 < size <= 8 * 1024 * 1024 or size % 32:
        raise ValueError("Expected complete eight-frame stereo groups")
    if (wav[:4] != b"RIFF" or wav[8:16] != b"WAVEfmt " or wav[36:40] != b"data"
            or int.from_bytes(wav[4:8], "little") != len(wav) - 8
            or int.from_bytes(wav[40:44], "little") != size
            or struct.unpack_from("<IHHIIHH", wav, 16) != (16, 1, 2, 44100, 176400, 4, 16)):
        raise ValueError("Invalid stereo PCM header")
    frames = struct.iter_unpack("<16h", memoryview(wav)[44:])
    return bytes(_channel(frame[::2]) | (_channel(frame[1::2]) << 3) for frame in frames)


def _crc(body):
    crc = 0xFFFF
    for byte in body:
        crc ^= byte << 8
        for _ in range(8):
            crc = ((crc << 1) ^ (0x1021 if crc & 0x8000 else 0)) & 0xFFFF
    return crc


# Each of 2048 bit addresses contributes to one side of 11 parity pairs.
_PARITY = tuple(sum(1 << (2 * bit + ((address >> bit) & 1)) for bit in range(11))
                for address in range(2048))


def _ecc(page):
    parity = 0
    for index, value in enumerate(page):
        for bit in range(8):
            if value & (1 << bit):
                parity ^= _PARITY[index * 8 + bit]
    return ((parity << 2) | 3).to_bytes(3, "big")


def _packet(stream, lead, *, header=False):
    if stream.read(lead) != b"\x09" * lead or stream.read(2) != b"\x2d\x08":
        raise ValueError("Packet timing or sync mismatch")
    first = stream.read(1)
    length = 35 if header else 3 if first == b"\x0e" else 262
    packet = bytearray()
    pending = bits = 0
    for symbol in first + stream.read((length * 8 + 5) // 6 - 1):
        pending |= symbol << bits
        bits += 6
        if bits >= 8:
            packet.append(pending & 255)
            bits -= 8
            pending >>= 8
    if len(packet) != length or pending:
        raise ValueError("Truncated packet or nonzero padding")
    if length == 3:
        if packet[0] != 0x4E or packet[1] + packet[2] != 255:
            raise ValueError("Invalid fill packet")
        return bytes([packet[1]]) * 256, True
    if packet[0] != 0xA9:
        raise ValueError("Unexpected packet type")
    body = bytes(packet[1:33] if header else packet[1:257])
    if _crc(body) != int.from_bytes(packet[-2:], "little"):
        raise ValueError("Invalid packet CRC")
    if not header and _ecc(body) != packet[257:260]:
        raise ValueError("Invalid page ECC")
    return body, False


def _stage(symbols, *, identity, gap):
    """Decode one 512-page stereo stage. The caller checks the release as a whole."""
    stream = BytesIO(symbols)
    header, _ = _packet(stream, 10000, header=True)
    if header != identity:
        raise ValueError("Unexpected model, release or stage identity")
    image = bytearray()
    fills = 0
    for page in range(512):
        body, fill = _packet(stream, gap if page else 8000)
        image.extend(body)
        fills += fill
    if stream.read() != b"\x09" * (4000 + gap):
        raise ValueError("Missing ending or unexpected trailing symbols")
    return bytes(image), fills


def _image(symbols):
    image, fills = _stage(symbols, identity=_HEADER, gap=30)
    if sum(word for word, in struct.iter_unpack("<H", image)) % 65536:
        raise ValueError("Image word sum mismatch")
    if sha256(image).hexdigest() != _IMAGE_SHA256:
        raise ValueError("Image digest mismatch")
    return image, fills


def _extract(wav):
    symbols = _symbols(wav)
    image, fills = _image(symbols)
    if sha256(wav).hexdigest() != _WAV_SHA256:
        raise ValueError("Unrecognized Kick waveform")
    return image, fills, symbols


def read(wav):
    """Return the verified Kick 1.05 image only in memory."""
    return _extract(wav)[0]


def compare():
    """Compare the complete symbol stream and pinned image identity with stereo."""
    from . import stereo

    wav, = stereo._files("kick")
    image, fills, symbols = _extract(wav)
    if symbols != stereo._symbols("kick", wav):
        raise ValueError("Stereo symbol disagreement")
    if (stereo.inspect("kick", [wav]) != len(image) // 256
            or stereo.PROFILES["kick"][0][1] != sha256(image).hexdigest()):
        raise ValueError("Stereo image disagreement")
    return {"model": "kick", "version": "1.05", "matched_symbols": len(symbols),
            "image_bytes": len(image), "data_pages": len(image) // 256 - fills,
            "fill_pages": fills, "physical_restore": "unverified"}


def main(argv=None):
    argparse.ArgumentParser(description=__doc__).parse_args(argv)
    try:
        result = compare()
    except (ValueError, OSError, BadZipFile, KeyError, RuntimeError, ImportError):
        print("Stop. Check the Kick archive, NumPy and both readers.", file=sys.stderr)
        return 1
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
