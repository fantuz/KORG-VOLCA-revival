"""Strict ordinary-address HEX parsing shared by file and baseline checks."""

from hashlib import sha256
import re


LIMIT = 4 * 1024 * 1024


def parse(raw, size):
    if len(raw) > LIMIT:
        raise ValueError("HEX file exceeds 4 MiB")
    present = bytearray(size)
    data = bytearray(size)
    base = 0
    eof = entry = False
    for line, text in enumerate(raw.splitlines(), 1):
        if eof:
            raise ValueError(f"Line {line} follows EOF")
        if not re.fullmatch(rb":(?:[0-9a-fA-F]{2}){5,260}", text):
            raise ValueError(f"Invalid record syntax on line {line}")
        record = bytes.fromhex(text[1:].decode("ascii"))
        count, kind = record[0], record[3]
        offset = int.from_bytes(record[1:3], "big")
        payload = record[4:-1]
        if count != len(payload) or sum(record) % 256:
            raise ValueError(f"Check record length or checksum on line {line}")
        if kind == 0 and count:
            start = base + offset
            end = start + count
            if offset + count > 65536 or end > size:
                raise ValueError(f"Line {line} exceeds a segment or ordinary flash")
            if any(present[start:end]):
                raise ValueError(f"Overlapping data on line {line}")
            present[start:end] = b"\x01" * count
            data[start:end] = payload
        elif kind == 1 and not count and not offset:
            eof = True
        elif kind == 4 and count == 2 and not offset:
            base = int.from_bytes(payload, "big") << 16
        elif kind == 5 and count == 4 and not offset and not entry:
            entry = True  # Execution metadata never counts as ordinary bytes.
        else:
            raise ValueError(f"Unsupported or malformed record on line {line}")
    if not eof or not any(present):
        raise ValueError("Require data and one final EOF record")
    return present, data, entry


def compare_binary(present, data, binary):
    """Account for every binary byte. A hole has no value, even if the binary reads zero."""
    if len(binary) != len(present):
        raise ValueError(f"Expected exactly {len(present)} bytes in the binary")
    gaps = zeros = ff = conflicts = 0
    examples = []
    for offset, value in enumerate(binary):
        if not present[offset]:
            gaps += 1
            zeros += value == 0
            ff += value == 255
        elif value != data[offset]:
            conflicts += 1
            if len(examples) < 8:
                examples.append(offset)
    return dict(sha256=sha256(binary).hexdigest(), agreed_bytes=len(binary)-gaps-conflicts,
                conflict_bytes=conflicts, first_conflict_offsets=examples,
                binary_only_bytes=gaps, zeros_without_hex=zeros, ff_without_hex=ff)
