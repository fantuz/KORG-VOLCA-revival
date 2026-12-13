"""Compare ordinary byte observations across two or three service exports, offline."""

import argparse
import json
from pathlib import Path
import sys

from librarian import catalog
from . import hexcheck, snapshots


def _file(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError(f"Expected a regular {path.name} file")
    return path


def _claims(folder, controller):
    path = folder / "coverage.json"
    if not path.exists() and not path.is_symlink():
        return None
    record = catalog.read(_file(path))
    if type(record) is not dict or record.keys() != {"main", "panel"}:
        raise ValueError("Expected main and panel declarations in coverage.json")
    for key, count in (("main", 4), ("panel", 64)):
        values = record[key]
        if (type(values) is not list or len(values) != count
                or any(v not in ("read", "unknown") for v in values)):
            raise ValueError(f"Expected {count} read or unknown entries for {key}")
    return record[controller]


def _observations(model, controller, raw, claims):
    ids, sizes = hexcheck.layout(model, controller)
    size = sum(sizes)
    seen, data, _ = hexcheck._parse(raw, size)
    complete = all(seen)
    if complete and snapshots.digest(data) in snapshots.SYSTEM_HASHES:
        raise ValueError("Recognized updater contents. No service export established")
    unknown, missing, uniform = [], [], []
    start = 0
    for i, (block, length) in enumerate(zip(ids, sizes, strict=True)):
        end = start + length
        full = all(seen[start:end])
        if not claims or claims[i] != "read":
            unknown.append(block)
        elif not full:
            missing.append(block)
        if full and data.count(data[start], start, end) == length:
            uniform.append(block)
        start = end
    return (seen, data), dict(source_sha256=snapshots.digest(raw), absent_bytes=seen.count(0),
                              unconfirmed_blocks=unknown, read_but_incomplete=missing,
                              uniform_blocks=uniform,
                              repeated_halves=complete and data[:size//2] == data[size//2:])


def _compare(model, controller, first, second, after=None):
    ids, sizes = hexcheck.layout(model, controller)
    before = dict(agreed=0, conflict=0, first_only=0, second_only=0, unseen=0)
    later = dict(matched=0, changed=0, missing=0, no_consensus=0) if after else None
    conflicts, changes = [], []
    first_conflicts, first_changes = [], []
    a, x = first
    b, y = second
    pos = 0
    for block, size in zip(ids, sizes, strict=True):
        end = pos + size
        while pos < end:
            # Missing bytes have no value. Never compare the parser's empty backing storage.
            if a[pos] and b[pos]:
                state = "agreed" if x[pos] == y[pos] else "conflict"
            elif a[pos] or b[pos]:
                state = "first_only" if a[pos] else "second_only"
            else:
                state = "unseen"
            before[state] += 1
            if state == "conflict":
                if not conflicts or conflicts[-1] != block:
                    conflicts.append(block)
                if len(first_conflicts) < 8:
                    first_conflicts.append(pos)
            if after:
                if state != "agreed":
                    later["no_consensus"] += 1
                elif not after[0][pos]:
                    later["missing"] += 1
                elif after[1][pos] == x[pos]:
                    later["matched"] += 1
                else:
                    later["changed"] += 1
                    if not changes or changes[-1] != block:
                        changes.append(block)
                    if len(first_changes) < 8:
                        first_changes.append(pos)
            pos += 1
    return dict(original_bytes=before, after_bytes=later, conflict_blocks=conflicts,
                changed_blocks=changes, first_conflict_offsets=first_conflicts,
                first_changed_offsets=first_changes)


def compare(controller, first, second, after=None):
    """Compare files labelled as one unit. Labels cannot establish provenance."""
    passes, labels, paths = [], {}, []
    identity = None
    for stage, folder in (("first", first), ("second", second), ("after", after)):
        if stage == "after" and folder is None:
            break
        info = catalog.read(_file(folder / "identity.json"))
        snapshots.checked_profile(info)
        capture = info.pop("capture").strip().casefold()
        if identity is not None and identity != info:
            raise ValueError("Model, unit, board revision and both chip names must match")
        identity = info
        if capture in labels:
            raise ValueError("Each pass needs a separate capture ID")
        hexcheck.layout(info["model"], controller)
        path = _file(folder / (controller + ".hex"))
        if any(path.samefile(previous) for previous in paths):
            raise ValueError("Do not use one HEX file for multiple passes")
        paths.append(path)
        with path.open("rb") as stream:
            data, summary = _observations(info["model"], controller, stream.read(hexcheck.LIMIT+1),
                                          _claims(folder, controller))
        passes.append(data)
        labels[capture] = dict(stage=stage, **summary)
    model = identity["model"]
    report = _compare(model, controller, *passes)
    files = list(labels.values())
    if report["conflict_blocks"] or report["changed_blocks"]:
        status = "differences"
    elif any(f["absent_bytes"] for f in files):
        status = "incomplete"
    elif any(f["uniform_blocks"] or f["repeated_halves"] or f["unconfirmed_blocks"]
             for f in files):
        status = "review"
    else:
        status = "consistent"
    return dict(model=model, controller=controller, status=status, passes=files, **report,
                source_identity="unverified", independent_acquisition="unverified",
                physical_restore="unverified")


def demo():
    # Two originals disagree at offset 1. A third copy cannot resolve that dispute.
    first = b":0300000011223397\n:00000001FF\n"
    second = b":020000001123CA\n:0100030044B8\n:00000001FF\n"
    after = b":0300000012223396\n:00000001FF\n"
    for model in snapshots.PROFILES:
        runs = [_observations(model, "main", raw, None)[0] for raw in (first, second, after)]
        result = _compare(model, "main", *runs)
        print(model, result["original_bytes"], result["after_bytes"])
    print("Synthetic records only. No merged file. Physical restoration unverified.")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("demo")
    cmd = commands.add_parser("compare")
    cmd.add_argument("controller", choices=("main", "panel"))
    cmd.add_argument("first", type=Path)
    cmd.add_argument("second", type=Path)
    cmd.add_argument("--after", type=Path)
    args = parser.parse_args(argv)
    if args.command == "demo":
        demo()
        return 0
    try:
        report = compare(args.controller, args.first, args.second, args.after)
    except (ValueError, OSError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 2
    print(json.dumps(report, indent=2))
    return int(report["status"] != "consistent")


if __name__ == "__main__":
    raise SystemExit(main())
