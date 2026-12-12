"""Assemble the performance changes against an exact KORG 1.02 image."""

import argparse
from hashlib import sha256
from pathlib import Path
from struct import unpack

from keystone import Ks, KS_ARCH_ARM, KS_MODE_THUMB

from . import codec


HERE = Path(__file__).resolve().parent
STOCK_WAV_HASH = "a2bea4d82ec7d65d585e9fcc8d9f3df4445f9a3b68cad91a718b8462ef35610f"
STOCK_IMAGE_HASH = "c60221ac1f5bf20aa083e3ce7f9ef6dc6605416426c19dbb3c93924d80b8e628"
VERSION = (1, 3)  # Experimental, not an official KORG release.
PROFILES = ("classic", "groove")
ALLOWED_RANGES = ((0x01fc, 0x01fe), (0x5078, 0x507c), (0x5194, 0x519a), (0xb800, 0xb900))
RECALL_RANGES = ((0x7fd2, 0x7fe0), (0x7ffc, 0x8004))


def audit_changes(stock: bytes, candidate: bytes, profile="classic"):
    """Enforce the reviewed edit boundaries before encoding a lab WAV."""
    if len(stock) != codec.IMAGE_SIZE or len(candidate) != len(stock):
        raise ValueError("Unexpected image length")
    if profile not in PROFILES:
        raise ValueError("Unknown Bass profile")
    ranges = ALLOWED_RANGES + (RECALL_RANGES if profile == "groove" else ())
    changed = []
    for offset, (old, new) in enumerate(zip(stock, candidate)):
        if old == new:
            continue
        if not any(start <= offset < end for start, end in ranges):
            raise ValueError(f"Unexpected edit at image offset {offset:#x}")
        changed.append(offset)
    if candidate[0x1fc:0x1fe] != bytes(VERSION):
        raise ValueError("Unexpected lab version")
    if sum(unpack("<32768H", candidate)) & 0xffff:
        raise ValueError("Unbalanced image")
    if any(stock[start:end] == candidate[start:end] for start, end in ranges):
        raise ValueError("Missing expected edit")
    return len(changed), sorted({i // 1024 for i in changed})


def patch(stock: bytes, profile="classic") -> bytes:
    if profile not in PROFILES:
        raise ValueError("Unknown Bass profile")
    if sha256(stock).hexdigest() != STOCK_IMAGE_HASH:
        raise ValueError("Expected the exact KORG Volca Bass 1.02 image")
    ks = Ks(KS_ARCH_ARM, KS_MODE_THUMB)
    image = bytearray(stock)

    def write(address, expected, replacement):
        end = address + len(replacement)
        if image[address:end] != expected:
            raise ValueError(f"Unexpected bytes or size at {address:#06x}")
        image[address:end] = replacement

    def assemble(program, address):
        code, _ = ks.asm(program, addr=address)
        if not code:
            raise ValueError(f"Assembly failed at {address:#06x}")
        return bytes(code)

    # The two routines share a single previously zero-filled 256-byte page.
    for name, start in (("transpose", 0xb800), ("midi", 0xb880)):
        source = (HERE / f"{name}.s").read_text(encoding="utf-8")
        program = "\n".join(line.partition("@")[0] for line in source.splitlines())
        code = assemble(f".equ GROOVE, {int(profile == 'groove')}\n" + program, start)
        if len(code) > (128 if name == "transpose" else 126):
            raise ValueError(f"{name} exceeds its reserved space")
        write(start, bytes(len(code)), code)

    write(0x5078, bytes.fromhex("93f82030"), assemble("bl #0xb800", 0x5078))
    write(0x5194, bytes.fromhex("0a4890f87f20"),
          assemble("bl #0xb880\nb #0x51b0", 0x5194))
    if profile == "groove":
        # Recall handler only. r1 = previous pad mask, r4 = current mask.
        # Ignore an upper pad in either report so releasing it first cannot
        # immediately select an overlapping lower memory slot.
        write(0x7fd2, bytes.fromhex("072554fa05f3db070fd5681c80b2"), assemble(
            "orrs r1, r4\ncmp r1, #255\nbhi #0x8060\nclz r5, r4\n"
            "b #0x7ffc\nadds r0, r5, #1", 0x7fd2))
        # Keep the stock highest-slot rule. An empty mask yields -1.
        write(0x7ffc, bytes.fromhex("15f1ff35e8d22de0"), assemble(
            "rsbs.w r5, r5, #31\nbmi #0x8060\nb #0x7fde", 0x7ffc))
    write(0x1fc, bytes([1, 2]), bytes(VERSION))
    # The 0x8000 little-endian words of the stock image sum to zero mod
    # 65536. Keep this property, independently of the WAV's block CRCs.
    # Use padding in our new page rather than assume a stock field's role.
    balance = -sum(unpack("<32768H", image)) & 0xffff
    write(0xb8fe, bytes(2), balance.to_bytes(2, "little"))
    audit_changes(stock, image, profile)
    return bytes(image)


def build(wav: bytes, profile="classic") -> bytes:
    if sha256(wav).hexdigest() != STOCK_WAV_HASH:
        raise ValueError("Only the unmodified KORG volcabass_sys_0102.wav is supported")
    stock = codec.decode(wav)
    if codec.encode(stock) != wav:
        raise ValueError("Stock round trip failed")
    image = patch(stock, profile)
    candidate = codec.encode(image, VERSION)
    if codec.decode(candidate) != image:
        raise ValueError("Candidate round trip failed")
    return candidate


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stock", type=Path, help="Original volcabass_sys_0102.wav")
    parser.add_argument("--profile", choices=PROFILES, default="classic",
                        help="Select classic 0.1 (default) or in-memory Groove 0.2")
    parser.add_argument("--save", action="store_true",
                        help="Write an offline comparison file under build/")
    args = parser.parse_args()
    if args.save and args.profile != "classic":
        parser.error("Groove is an in-memory experiment only")
    stock = args.stock.read_bytes()
    candidate = build(stock, args.profile)
    print("Bass profile", args.profile)
    count, blocks = audit_changes(codec.decode(stock), codec.decode(candidate), args.profile)
    print(f"{count} changed image bytes in 1 KiB transfer blocks {blocks} (zero-based).")
    print("Verified stock and candidate round trips.")
    print("Candidate SHA-256", sha256(candidate).hexdigest())
    print("Offline only. No hardware validation or verified downgrade. Do not play or flash.")
    if args.save:
        dest = Path("build/bass-revival-01-lab.wav.disabled")
        dest.parent.mkdir(exist_ok=True)
        if not dest.exists():
            with dest.open("xb") as out:
                out.write(candidate)
        elif dest.read_bytes() != candidate:
            raise FileExistsError(f"Refusing to replace a different file at {dest}")
        print(dest)


if __name__ == "__main__":
    main()
