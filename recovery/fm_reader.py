"""Verify both stereo stages of the original Volca FM 1.07 in memory."""

import argparse
from hashlib import sha256
import json
import struct
import sys
from typing import NamedTuple
from zipfile import BadZipFile

from .kick_reader import _stage, _symbols


# Independent pins for the original FM. FM2 has a different, single-file format.
_WAV_HASHES = (
    "3fd0b76a5725cee2358b1d0cb27fd039326eb52b2b12e6f641403850df05b5ac",
    "0f9cc1c1b9c9c1ddf63c43ce73b6d6bf1a7679fc0a8b5f9a708f2a13a18f3c34",
)
_HEADERS = tuple(b"KORG SYSTEM FILE" + bytes.fromhex(tag) + bytes(8)
                 for tag in ("ba3300ff00ff006b", "ba3300ff01ff006b"))
_IMAGE_HASHES = (
    "8a9741def4357b6fb4175b7cd591edda1af563889f5eec6ab729d4a6e8417ea4",
    "73419396a28426885f229e3e6f374f0ff4c8511e5ffae4e8f9b7cc943a02960d",
)
_RELEASE_HASH = "7f56f89b61ca4cc20b01e71a6f7dd70b00d7a5fc8a8063de978bd8c29f6a3243"


class _Stage(NamedTuple):
    symbols: bytes
    image: bytes
    fills: int


def _extract(wavs):
    if not isinstance(wavs, (tuple, list)) or len(wavs) != 2:
        raise ValueError("Expected both original FM 1.07 WAVs in order")
    # Validate the complete pair before interpreting even the first file.
    for index, wav in enumerate(wavs):
        if not isinstance(wav, bytes) or sha256(wav).hexdigest() != _WAV_HASHES[index]:
            raise ValueError(f"Unrecognized original FM waveform at stage {index + 1}")
    stages = []
    for index, wav in enumerate(wavs):
        symbols = _symbols(wav)
        image, fills = _stage(symbols, identity=_HEADERS[index], gap=35)
        if sha256(image).hexdigest() != _IMAGE_HASHES[index]:
            raise ValueError(f"Image digest mismatch at stage {index + 1}")
        stages.append(_Stage(symbols, image, fills))

    # Each stage has its own CRC/ECC checks. The word sum spans the pair.
    release = b"".join(stage.image for stage in stages)
    if sum(word for word, in struct.iter_unpack("<H", release)) % 65536:
        raise ValueError("Original FM combined word sum mismatch")
    if sha256(release).hexdigest() != _RELEASE_HASH:
        raise ValueError("Original FM ordered image digest mismatch")
    return release, stages


def read(wavs):
    """Return the two ordered, fully verified image halves as one byte string."""
    return _extract(wavs)[0]


def compare():
    """Compare every symbol and both decoded identities with the stereo reader."""
    from . import stereo

    wavs = stereo._files("fm")
    release, stages = _extract(wavs)
    if stereo.inspect("fm", wavs) != len(release) // 256:
        raise ValueError("Original FM page count disagreement")
    counts = []
    for index, stage in enumerate(stages):
        if stage.symbols != stereo._symbols("fm", wavs[index]):
            raise ValueError("Original FM symbol disagreement")
        digest = sha256(stage.image).hexdigest()
        if digest != stereo.PROFILES["fm"][index][1]:
            raise ValueError("Original FM image disagreement")
        counts.append({"stage": index + 1, "matched_symbols": len(stage.symbols),
                       "data_pages": len(stage.image) // 256 - stage.fills,
                       "fill_pages": stage.fills, "image_bytes": len(stage.image),
                       "image_sha256": digest})
    return {"model": "fm", "version": "1.07", "stages": counts,
            "image_bytes": len(release), "image_sha256": sha256(release).hexdigest(),
            "physical_restore": "unverified"}


def main(argv=None):
    argparse.ArgumentParser(description=__doc__).parse_args(argv)
    try:
        result = compare()
    except (ValueError, OSError, BadZipFile, KeyError, RuntimeError, ImportError):
        print("Stop. Check the original FM archive, NumPy and both readers.", file=sys.stderr)
        return 1
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
