"""Check ordinary byte coverage in a service HEX file. Read-only, no conversion."""

import argparse
import json
from pathlib import Path
import re
import sys

from . import evidence, snapshots


LIMIT = 4 * 1024 * 1024


def _parse(raw, size):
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


def layout(model, controller):
    """Ordinary blocks in ascending file order, shared with the pass comparison."""
    if model not in snapshots.PROFILES or controller not in ("main", "panel"):
        raise ValueError("Choose bass or keys and main or panel")
    if controller == "main":
        return evidence.MAIN_IDS[model], [s * 1024 for s in snapshots.PROFILES[model][2]]
    return range(evidence.PANEL_BLOCKS), [evidence.PANEL_BYTES] * evidence.PANEL_BLOCKS


def audit(model, controller, raw, *, baseline=None, trusted=None):
    ids, sizes = layout(model, controller)
    if (baseline is None) != (trusted is None):
        raise ValueError("Supply --baseline and --sha256 together")
    size = sum(sizes)
    present, data, entry = _parse(raw, size)
    reference = None
    if baseline is not None:
        manifest = evidence.pinned(baseline, trusted)
        if manifest["identity"]["model"] != model:
            raise ValueError("Baseline profile differs from the requested model")
        reference = manifest["files"][controller]["ranges"]

    # Only hash complete blocks. The backing buffer at missing offsets is meaningless.
    partial, changed, uniform = [], [], []
    offset = 0
    for i, (block, length) in enumerate(zip(ids, sizes, strict=True)):
        end = offset + length
        if not all(present[offset:end]):
            partial.append(block)
        else:
            region = data[offset:end]
            if region.count(region[0]) == length:
                uniform.append(block)
            if reference is not None and snapshots.digest(region) != reference[i]["sha256"]:
                changed.append(block)
        offset = end
    repeated = False
    if not partial:
        if snapshots.digest(data) in snapshots.SYSTEM_HASHES:
            raise ValueError("Recognized updater contents. No service export established")
        repeated = data[:size//2] == data[size//2:]
    count, gaps = 0, []
    for hole in re.finditer(rb"\x00+", present):
        count += 1
        if count <= 8:
            gaps.append([hole.start(), hole.end()-hole.start()])
    comparison = ("not_requested" if reference is None else "different" if changed
                  else "incomplete" if partial else "matched")
    return dict(model=model, controller=controller, source_sha256=snapshots.digest(raw),
                expected_bytes=size, missing_bytes=present.count(0), gap_count=count,
                first_gaps=gaps, incomplete_blocks=partial, changed_blocks=changed,
                uniform_blocks=uniform, repeated_halves=repeated, baseline_comparison=comparison,
                entry_metadata=entry, source_identity="unverified", physical_restore="unverified")


def demo():
    # Two adjacent bytes, then a single byte after a hole. No real device data.
    sample = b":020000001234B8\n:0100030056A6\n:00000001FF\n"
    for model in snapshots.PROFILES:
        for part in ("main", "panel"):
            report = audit(model, part, sample)
            print(model, part, "3 bytes present,", report["missing_bytes"], "missing,",
                  "first gap", report["first_gaps"][0])
    print("Synthetic example. Physical restoration unverified.")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("demo")
    cmd = commands.add_parser("audit")
    cmd.add_argument("model", choices=snapshots.PROFILES)
    cmd.add_argument("controller", choices=("main", "panel"))
    cmd.add_argument("file", type=Path)
    cmd.add_argument("--baseline", type=Path)
    cmd.add_argument("--sha256")
    args = parser.parse_args(argv)
    if args.action == "demo":
        demo()
        return 0
    try:
        if not args.file.is_file():
            raise ValueError("Supply an existing service HEX file")
        with args.file.open("rb") as stream:
            raw = stream.read(LIMIT+1)
        report = audit(args.model, args.controller, raw,
                       baseline=args.baseline, trusted=args.sha256)
    except (OSError, ValueError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 2
    print(json.dumps(report, indent=2))
    return int(any(report[name] for name in ("missing_bytes", "changed_blocks",
                                              "uniform_blocks", "repeated_halves")))


if __name__ == "__main__":
    raise SystemExit(main())
