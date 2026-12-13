"""Ordinary export geometry and optional provider block checks, without device access."""

from hashlib import sha256


# Sizes in KiB, in ascending user address order. Sources and limits in bench.md.
PROFILES = {
    "bass": ("TMPM330FWFG", "CY8C20436A-24LQXIT", (16, 16, 32, 64)),
    "keys": ("TMPM330FYFG", "CY8C20636A-24LQXIT", (32, 32, 64, 128)),
}
MAIN_IDS = {"bass": (2, 3, 1, 0), "keys": (4, 5, 3, 2)}
PANEL_BLOCKS = 64
PANEL_BYTES = 128
VIEWS = {"main": "user-boot-bytes", "panel": "program-bytes"}


def layout(model, controller):
    """Ordinary blocks in ascending file order, shared with HEX comparisons."""
    if model not in PROFILES or controller not in VIEWS:
        raise ValueError("Choose bass or keys and main or panel")
    if controller == "main":
        return MAIN_IDS[model], [s * 1024 for s in PROFILES[model][2]]
    return range(PANEL_BLOCKS), [PANEL_BYTES] * PANEL_BLOCKS


def repeats(model, controller, data):
    """List identical aligned regions by location without reporting their contents."""
    ids, sizes = layout(model, controller)
    if len(data) != sum(sizes):
        raise ValueError(f"Expected exactly {sum(sizes)} bytes for {controller}")
    # Eight equal main windows also catch repeats inside the larger main blocks.
    # Each panel window covers one ordinary program block. Compare bytes exactly.
    width = min(sizes)
    locations = {}
    start = 0
    for number, size in zip(ids, sizes, strict=True):
        for offset in range(start, start + size, width):
            chunk = bytes(data[offset:offset + width])
            locations.setdefault(chunk, []).append(dict(block_id=number, offset=offset))
        start += size
    return dict(window_bytes=width, windows=len(data) // width,
                groups=[group for group in locations.values() if len(group) > 1])


def check(model, controller, data, view, rows, label):
    """Compare pre-assembly observations with their exact locations in an export."""
    ids, sizes = layout(model, controller)
    if view != VIEWS[controller]:
        raise ValueError(f"Unconfirmed {label} address view")
    if len(data) != sum(sizes):
        raise ValueError(f"Expected exactly {sum(sizes)} bytes for {label}")
    if not isinstance(rows, list) or len(rows) != len(ids):
        raise ValueError(f"Expected {len(ids)} {label} block digests")
    # A provider can list the blocks in any order. Derive every slice from the
    # profile, never from a supplied offset or the row position in the report.
    by_id = {}
    for row in rows:
        if (not isinstance(row, dict) or set(row) != {"block_id", "offset", "bytes", "sha256"}
                or any(type(row[key]) is not int for key in ("block_id", "offset", "bytes"))):
            raise ValueError(f"Check {label} block fields")
        number = row["block_id"]
        if number not in ids or number in by_id:
            raise ValueError(f"Unexpected or repeated {label} block ID {number}")
        by_id[number] = row
    start = 0
    mismatches = []
    for number, size in zip(ids, sizes, strict=True):
        row = by_id[number]
        if (row["offset"], row["bytes"]) != (start, size):
            raise ValueError(f"Check {label} block {number} offset and length")
        if row["sha256"] != sha256(data[start:start + size]).hexdigest():
            mismatches.append(str(number))
        start += size
    if mismatches:
        raise ValueError(f"{label} digest mismatch for block IDs " + ", ".join(mismatches))
    return len(ids)
