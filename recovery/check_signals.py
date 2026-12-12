"""Independent format checks for known mono releases. No audio playback or output."""

import argparse
import json
from io import BytesIO
from zipfile import ZipFile

from bass import codec
from .verify import ROOT, check_bytes, verify


# Device bytes, block selector, version bytes, image size, page size, data lead.
PROFILES = {
    "bass": ("b22f00ff00ff0102", 65536, 256, 4000),
    "beats": ("a82f00ff00ff0104", 32768, 256, 4000),
    "keys": ("bc2f00ff01ff0103", 131072, 512, 4000),
    "monotribe-jp": ("ff27d80000ff0211", 32768, 256, 4000),
    "nubass": ("324300ff00ff0107", 114688, 512, 13000),
    "modular": ("314300ff00ff0108", 98304, 512, 13000),
}


def payload(model):
    packages = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))["packages"]
    package, = (p for p in packages if p["model"] == model and p["status"] == "current")
    verify(package)
    member, = package["payloads"]
    with ZipFile(ROOT / package["path"]) as archive:
        data = archive.read(member["name"])
    check_bytes(data, member)
    return data


def decoded(model, wav):
    """Validate a supported mono container and return its bytes in memory."""
    identity, size, page, lead = PROFILES[model]
    if wav[:44] != codec._wav_header(len(wav) - 44):
        raise ValueError("Unexpected PCM format")
    r = codec._Reader(wav)
    if r.marker(10000) != 0xa9 or r.data(32) != b"KORG SYSTEM FILE" + bytes.fromhex(identity) + bytes(8):
        raise ValueError("Model or release mismatch")
    image = bytearray()
    gap = 350 if page == 256 else 700
    for pos in range(0, size, page):
        marker = r.marker(gap if pos else lead)
        if marker == 0xa9:
            image.extend(r.data(page, codec._FOOTER))
        elif marker == 0x4e:
            byte = r.octet()
            if r.octet() ^ byte != 255:
                raise ValueError("Invalid repeated page")
            image.extend(bytes([byte]) * page)
        else:
            raise ValueError("Unknown packet")
    if (sum(image[::2]) + 256 * sum(image[1::2])) & 65535:
        raise ValueError("Unexpected image sum")
    # The original Bass codec emits 64 CRC words per 64 KiB. Partial
    # chunks contribute only their real 1 KiB blocks.
    words = b"".join(codec._trailer(image[i:i+65536].ljust(65536, b"\0"))
                     for i in range(0, size, 65536))[:size // 512]
    if r.marker(gap) != 0xa9 or r.data(len(words)) != words:
        raise ValueError("Block CRC error")
    if wav[r.pos:] != codec._ONE * 4000:
        raise ValueError("Incorrect ending")
    return bytes(image), words


def inspect(model, wav):
    return len(decoded(model, wav)[0]) // 1024


def compare_monotribe():
    import av
    import numpy as np

    # Decode only into memory. The shipped AAC has a fixed leading delay
    # with PyAV 16.0.1. Compare the sign of each five-sample FSK cell.
    wav = payload("monotribe-jp")
    inspect("monotribe-jp", wav)
    with av.open(BytesIO(payload("monotribe"))) as media:
        stream = media.streams.audio[0]
        if stream.rate != 44100 or stream.channels != 1:
            raise ValueError("Unexpected M4A format")
        decoded = np.concatenate([frame.to_ndarray()[0] for frame in media.decode(audio=0)])
    reference = np.frombuffer(wav, "<i2", offset=44)
    aligned = decoded[1600:1600+len(reference)]
    if len(aligned) != len(reference):
        raise ValueError("Short AAC stream")
    def signs(signal):
        return np.sign(signal.reshape(-1, 5).sum(axis=1))
    mismatch = np.count_nonzero(signs(aligned) != signs(reference))
    if mismatch:
        raise ValueError(f"{mismatch} cell decisions differ. Check decoder alignment.")
    return len(reference) // 5


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare-aac", action="store_true", help="Requires PyAV 16.0.1 and numpy")
    args = parser.parse_args()
    for model in PROFILES:
        print(model, inspect(model, payload(model)), "blocks verified")
    if args.compare_aac:
        print("Monotribe 2.11 matching signal cells", compare_monotribe())
