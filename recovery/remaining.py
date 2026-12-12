"""Read-only checks specific to FM2 1.12 and Sample2 1.01.

Work on the pinned local archive, without mounting a disk image, launching
an updater, opening an audio device or exporting firmware. The DMG check
compares a contiguous payload in the data extents, not the Mac executable.
"""

import binascii
import bz2
import json
import plistlib
import struct

from bass import codec
from .check_signals import payload
from .verify import ROOT, check_bytes


def _word_sum(body):
    return (sum(body[::2]) + 256 * sum(body[1::2])) & 0xffff


def _packet(reader, size):
    # The reflected CRC-16 here follows each FM2 packet, unlike Bass 1.02.
    body = bytes(reader.octet() for _ in range(size))
    crc = binascii.crc_hqx(body.translate(codec._REFLECT), 0xffff)
    expected = struct.pack(">H", crc).translate(codec._REFLECT)
    if bytes([reader.octet(), reader.octet()]) != expected:
        raise ValueError("FM2 packet CRC mismatch")
    return body


def inspect_fm2(wav):
    """Validate the original digital waveform, returning data and fill counts."""
    if len(wav) < 44 or wav[:44] != codec._wav_header(len(wav) - 44):
        raise ValueError("FM2 WAV format or length mismatch")
    reader = codec._Reader(wav)
    identity = b"KORG SYSTEM FILE" + bytes.fromhex("e84e00ff00ff010c")
    if reader.marker(10000) != 0xa9 or _packet(reader, 32) != identity + struct.pack("<Q", 196608):
        raise ValueError("FM2 model, version or image length mismatch")
    image = bytearray()
    fills = 0
    for index in range(384):
        marker = reader.marker(700 if index else 4000)
        if marker == 0xa9:
            image.extend(_packet(reader, 512))
        elif marker == 0x4e:
            value = reader.octet()
            if value ^ reader.octet() != 255:
                raise ValueError(f"FM2 fill complement mismatch at page {index}")
            image.extend(bytes([value]) * 512)
            fills += 1
        else:
            raise ValueError(f"FM2 unexpected marker at page {index}")
    if wav[reader.pos:] != codec._ONE * 4700:
        raise ValueError("FM2 ending mismatch")
    if _word_sum(image):
        raise ValueError("FM2 image sum mismatch")
    return 384 - fills, fills


def inspect_vsb(vsb):
    """Check Sample2 1.01's observed SYSTEM header, lengths and word sum."""
    if len(vsb) != 256 + 98304:
        raise ValueError("Sample2 VSB length mismatch")
    if (vsb[:40] != b"KORG SYSTEM FILEvolca sample\0\0\0\0SYSTEM\0\0"
            or vsb[40:48] != bytes.fromhex("0000010100012dff")):
        raise ValueError("Sample2 VSB wrong release or product")
    if struct.unpack_from("<4I", vsb, 48) != (0, 98304, 0, 98304):
        raise ValueError("Sample2 VSB declared size mismatch")
    if vsb[64:256] != b"\xff"*4 + struct.pack("<I", 2000) + b"\xff"*184:
        raise ValueError("Sample2 VSB unexpected header")
    if _word_sum(vsb[256:]):
        raise ValueError("Sample2 VSB image sum mismatch")


def _partition(dmg, table, data_end):
    """Check one of the three UDIF maps in the pinned Sample2 DMG."""
    if len(table) < 204 or table[:8] != b"mish\0\0\0\1":
        raise ValueError("Invalid DMG partition table")
    count, = struct.unpack_from(">I", table, 200)
    if len(table) != 204 + 40 * count or count > 8:
        raise ValueError("Invalid DMG extent count")
    sectors, = struct.unpack_from(">Q", table, 16)
    if sectors > 16384:
        raise ValueError("Invalid DMG partition length")
    partition = bytearray()
    crc = 0
    for i in range(count):
        kind, _, sector, blocks, pos, length = struct.unpack_from(">IIQQQQ", table, 204 + i * 40)
        if sector * 512 != len(partition) or sector + blocks > sectors or pos + length > data_end:
            raise ValueError("Invalid DMG extent bounds")
        if i == count - 1:
            if kind != 0xffffffff or sector != sectors or blocks or length:
                raise ValueError("DMG map terminator mismatch")
        elif kind == 2 and not length:
            # Ignored sectors count towards offsets but not the stored data CRC.
            partition.extend(bytes(blocks * 512))
        elif kind == 0x80000006:
            decoder = bz2.BZ2Decompressor()
            part = decoder.decompress(dmg[pos:pos+length], max_length=blocks * 512 + 1)
            if len(part) != blocks * 512 or not decoder.eof or decoder.unused_data:
                raise ValueError("DMG extent length mismatch")
            crc = binascii.crc32(part, crc)
            partition.extend(part)
        else:
            raise ValueError("Unexpected DMG compression")
    if struct.unpack_from(">III", table, 64) != (2, 32, crc):
        raise ValueError("DMG partition CRC mismatch")
    return partition


def inspect_dmg(dmg, vsb):
    """Check disk data, block maps and occurrence of the Windows system file."""
    inspect_vsb(vsb)
    trailer = dmg[-512:]
    if len(trailer) != 512 or trailer[:12] != struct.pack(">4sII", b"koly", 4, 512):
        raise ValueError("Sample2 DMG trailer mismatch")
    start, size = struct.unpack_from(">QQ", trailer, 216)
    if start + size != len(dmg) - 512 or not 0 < size < 65536:
        raise ValueError("Sample2 DMG metadata length mismatch")
    if struct.unpack_from(">III", trailer, 80) != (2, 32, binascii.crc32(dmg[:start])):
        raise ValueError("DMG data CRC mismatch")
    plist = plistlib.loads(dmg[start:start+size])
    tables = [entry["Data"] for entry in plist["resource-fork"]["blkx"]]
    combined = binascii.crc32(b"".join(table[72:76] for table in tables))
    if len(tables) != 3 or struct.unpack_from(">III", trailer, 352) != (2, 32, combined):
        raise ValueError("DMG master CRC mismatch")
    copies = sum(_partition(dmg, table, start).count(vsb) for table in tables)
    if copies != 1:
        raise ValueError("Sample2 Mac and Windows payloads do not match uniquely")


def check():
    """Run format checks after checking all input files against the local catalog."""
    packets, fills = inspect_fm2(payload("fm2"))
    vsb = payload("sample2-win")
    catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
    entry, = (p for p in catalog["packages"] if p["model"] == "sample2-mac" and p["status"] == "current")
    dmg = (ROOT / entry["path"]).read_bytes()
    check_bytes(dmg, entry)
    inspect_dmg(dmg, vsb)
    return {
        "fm2": f"1.12 header CRC, {packets} data CRCs, {fills} fill complements and image sum passed",
        "sample2-win": "1.01 SYSTEM header, 96 KiB body size and image sum passed",
        "sample2-mac": "Disk data, master and 3 partition CRCs passed. Exact Windows VSB found once",
    }


if __name__ == "__main__":
    for model, result in check().items():
        print(model, result)
