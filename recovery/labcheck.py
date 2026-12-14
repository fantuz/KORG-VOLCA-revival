"""Reproduce the two documented Bass experiments privately. No output files."""

from hashlib import sha256
import json
import sys
from zipfile import BadZipFile

from . import second_reader
from .check_signals import payload

# Reviewed fingerprints from bass/docs/engineering.md, independent of the builder.
STOCK = "c60221ac1f5bf20aa083e3ce7f9ef6dc6605416426c19dbb3c93924d80b8e628"
BASE = "a2bea4d82ec7d65d585e9fcc8d9f3df4445f9a3b68cad91a718b8462ef35610f"
PINS = {
    "classic": ("3f28f2b115b195488c15a1f8238aa106933e57a9939e78bd4eb5908af3b133c0",
                "33442d687f130fb937d606df2ba45fe0eba2b5288d9a1d918ca016d7c021b625",
                212, (0, 20, 46)),
    "groove": ("819339faa574e6249d764ea3f40b809419a3543bbd9b5adaea9b83f0dfa9305c",
               "72380bb2bf3635a8a98b5f81ca59537a1d34465ec84a2a8beea556c309bf8d0a",
               264, (0, 20, 31, 32, 46)),
}


def check_hash(data, expected):
    if sha256(data).hexdigest() != expected:
        raise ValueError("Mismatch with the published experiment")


def changes(stock, modified):
    if len(stock) != 65536 or len(modified) != len(stock):
        raise ValueError("Unexpected image size")
    different = [i for i, (a, b) in enumerate(zip(stock, modified)) if a != b]
    return len(different), tuple(sorted({i // 1024 for i in different}))


def check(wav, stock, profile, candidate):
    wav_pin, image_pin, count, blocks = PINS[profile]
    check_hash(wav, BASE)
    check_hash(stock, STOCK)
    check_hash(candidate, wav_pin)
    image, trailer = second_reader.read("bass", candidate, lab=True)
    check_hash(image, image_pin)
    if changes(stock, image) != (count, blocks):
        raise ValueError("Unexpected change set")
    return dict(changed_bytes=count, transfer_blocks=blocks, crc_words=len(trailer)//2,
                transfer_sha256=wav_pin, image_sha256=image_pin)


def reproduce():
    from bass.build import build

    wav = payload("bass")
    check_hash(wav, BASE)
    stock, _ = second_reader.read("bass", wav)
    check_hash(stock, STOCK)
    return {p: check(wav, stock, p, build(wav, p)) for p in PINS}


def main():
    try:
        profiles = reproduce()
    except (BadZipFile, KeyError, OSError, ValueError, RuntimeError, ImportError) as error:
        print("Stop. Check the local Bass archive, toolchain and published pins.",
              type(error).__name__, file=sys.stderr)
        return 1
    print(json.dumps(dict(model="bass", profiles=profiles, physical_restore="unverified"), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
