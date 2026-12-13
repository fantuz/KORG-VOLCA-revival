"""Check ordinary byte coverage in a service HEX file. Read-only, no conversion."""

import argparse
import json
from pathlib import Path
import re
import sys

from . import evidence, snapshots
from .hexfile import LIMIT, compare_binary, parse as _parse


def layout(model, controller):
    """Ordinary blocks in ascending file order, shared with the pass comparison."""
    if model not in snapshots.PROFILES or controller not in ("main", "panel"):
        raise ValueError("Choose bass or keys and main or panel")
    if controller == "main":
        return evidence.MAIN_IDS[model], [s * 1024 for s in snapshots.PROFILES[model][2]]
    return range(evidence.PANEL_BLOCKS), [evidence.PANEL_BYTES] * evidence.PANEL_BLOCKS


def audit(model, controller, raw, *, baseline=None, trusted=None, binary=None):
    ids, sizes = layout(model, controller)
    if (baseline is None) != (trusted is None):
        raise ValueError("Supply --baseline and --sha256 together")
    size = sum(sizes)
    present, data, entry = _parse(raw, size)
    paired = None
    if binary is not None:
        paired = compare_binary(present, data, binary)
        if paired["sha256"] in snapshots.SYSTEM_HASHES:
            raise ValueError("Recognized updater contents. No service export established")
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
                entry_metadata=entry, binary_comparison=paired,
                source_identity="unverified", physical_restore="unverified")


def demo():
    # Two adjacent bytes, then a single byte after a hole. No real device data.
    sample = b":020000001234B8\n:0100030056A6\n:00000001FF\n"
    for model in snapshots.PROFILES:
        for part in ("main", "panel"):
            report = audit(model, part, sample)
            print(model, part, "3 bytes present,", report["missing_bytes"], "missing,",
                  "first gap", report["first_gaps"][0])
    # Transpose the first two bytes. A byte sum cannot tell the difference.
    binary = bytes([0x34, 0x12, 0, 0x56]) + bytes(8192-4)
    result = audit("bass", "panel", sample, binary=binary)["binary_comparison"]
    print("Panel with equal byte sums,", result["agreed_bytes"], "agreed,",
          result["conflict_bytes"], "conflicts,", result["binary_only_bytes"], "binary only")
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
    cmd.add_argument("--binary", type=Path, help="Ordinary binary from this same capture")
    args = parser.parse_args(argv)
    if args.action == "demo":
        demo()
        return 0
    try:
        if not args.file.is_file():
            raise ValueError("Supply an existing service HEX file")
        with args.file.open("rb") as stream:
            raw = stream.read(LIMIT+1)
        binary = None
        if args.binary is not None:
            if not args.binary.is_file() or args.file.samefile(args.binary):
                raise ValueError("Supply a separate binary file")
            with args.binary.open("rb") as stream:
                binary = stream.read(sum(layout(args.model, args.controller)[1])+1)
        report = audit(args.model, args.controller, raw,
                       baseline=args.baseline, trusted=args.sha256, binary=binary)
    except (OSError, ValueError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 2
    print(json.dumps(report, indent=2))
    if binary is not None and report["binary_comparison"]["conflict_bytes"]:
        return 1
    return int(any(report[name] for name in ("missing_bytes", "changed_blocks",
                                              "uniform_blocks", "repeated_halves")))


if __name__ == "__main__":
    raise SystemExit(main())
