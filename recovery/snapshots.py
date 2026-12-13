"""Compare previously exported Volca service files offline. No device or file writes."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import sys

from librarian import catalog
from . import hexfile, sources
from .blocks import PROFILES


SYSTEM_HASHES = {
    "c60221ac1f5bf20aa083e3ce7f9ef6dc6605416426c19dbb3c93924d80b8e628": "Bass 1.02",
    "33442d687f130fb937d606df2ba45fe0eba2b5288d9a1d918ca016d7c021b625": "Bass Revival 0.1 lab",
    "72380bb2bf3635a8a98b5f81ca59537a1d34465ec84a2a8beea556c309bf8d0a": "Bass Groove 0.2 lab",
    "c00b9400e73b2eb6f56c44213b647212d02f73dfe07bf714b19c976481fab302": "Keys 1.03",
}
FIELDS = {"model", "unit", "revision", "main_chip", "panel_chip", "capture"}


def digest(data):
    return sha256(data).hexdigest()


def checked_profile(info):
    if (not isinstance(info, dict) or set(info) != FIELDS or
            any(not isinstance(v, str) or not v.strip() for v in info.values())):
        raise ValueError("Check identity.json against the six required text fields")
    if info["model"] not in PROFILES:
        raise ValueError("Only bass and keys profiles are defined")
    main, panel, blocks = PROFILES[info["model"]]
    if (info["main_chip"], info["panel_chip"]) != (main, panel):
        raise ValueError("Controller identity disagrees with the selected profile")
    return blocks


def read_folder(path):
    info = catalog.read(path / "identity.json")
    blocks = checked_profile(info)
    parts = {}
    for name, length in (("main", sum(blocks) * 1024), ("panel", 8192)):
        source = path / (name + ".bin")
        if name == "panel" and not source.exists():
            continue
        if not source.is_file():
            raise ValueError(f"Expected a regular file for {name}.bin")
        with source.open("rb") as f:
            parts[name] = f.read(length + 1)
    return info, parts


def check_hex(folder, parts, previous):
    """Check each supplied companion against its own binary before trusting the pass."""
    hashes = {}
    for name, binary in parts.items():
        path = folder / (name + ".hex")
        if not path.exists() and not path.is_symlink():
            continue
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Expected a regular {path.name} file")
        if any((other / path.name).exists() and path.samefile(other / path.name)
               for other in previous):
            raise ValueError(f"Reused {path.name} across captures")
        with path.open("rb") as stream:
            raw = stream.read(hexfile.LIMIT+1)
        present, data, _ = hexfile.parse(raw, len(binary))
        pair = hexfile.compare_binary(present, data, binary)
        gaps, conflicts = pair["binary_only_bytes"], pair["conflict_bytes"]
        if gaps or conflicts:
            raise ValueError(f"{folder.name}/{path.name} versus {name}.bin · "
                             f"missing bytes {gaps}, conflicts {conflicts}")
        hashes[name] = digest(raw)
    return hashes


def inspect_part(name, data, blocks):
    sizes = blocks if name == "main" else (8,)
    length = sum(sizes) * 1024
    fingerprint = digest(data)
    if fingerprint in SYSTEM_HASHES:
        raise ValueError(f"Recognized {SYSTEM_HASHES[fingerprint]} updater body in {name}.bin")
    if len(data) != length:
        raise ValueError(f"Expected exactly {length} bytes in {name}.bin")
    if data[:length//2] == data[length//2:]:
        raise ValueError(f"{name}.bin has identical halves or a uniform fill. Review the export")
    ranges = []
    start = 0
    for kib in sizes:
        chunk = data[start:start + 1024*kib]
        ranges.append(dict(offset=start, bytes=len(chunk), sha256=digest(chunk),
                           uniform=len(set(chunk)) == 1))
        start += len(chunk)
    return dict(bytes=length, sha256=fingerprint, ranges=ranges)


def compare(first, second, after=None):
    """Report exact equality only. Supplied metadata cannot establish provenance."""
    info, original = first
    blocks = checked_profile(info)
    identity = {k: v for k, v in info.items() if k != "capture"}
    ids = [info["capture"]]
    if set(original) not in ({"main"}, {"main", "panel"}):
        raise ValueError("Expected main and optional panel data")
    parts = {k: inspect_part(k, v, blocks) for k, v in original.items()}
    comparisons = [("repeat", second)]
    if after is not None:
        comparisons.append(("after", after))
    for stage, (meta, candidate) in comparisons:
        checked_profile(meta)
        if any(meta[k] != identity[k] for k in identity):
            raise ValueError(f"{stage} unit, revision or model mismatch")
        if meta["capture"].strip().casefold() in {s.strip().casefold() for s in ids}:
            raise ValueError("Capture identifiers must be distinct")
        ids.append(meta["capture"])
        if set(candidate) != set(original):
            raise ValueError(f"{stage} coverage mismatch. Check panel exports")
        for name, reference in original.items():
            actual = candidate[name]
            if len(actual) != len(reference):
                raise ValueError(f"{stage} {name} length mismatch")
            if actual != reference:
                offset = next(i for i, (a, b) in enumerate(zip(reference, actual)) if a != b)
                raise ValueError(f"{stage} {name} first mismatch at file offset {offset:#x}")
    return dict(identity=identity, captures=ids, files=parts,
                repeat="identical", after="identical" if after else "not supplied",
                panel="compared" if "panel" in parts else "missing",
                whole_instrument="unverified", physical_restore="unverified")


def audit(paths, *, require_sources=False, require_blocks=False):
    reads = [read_folder(p) for p in paths]
    for i, path in enumerate(paths):
        for name in reads[i][1]:
            filename = name + ".bin"
            if any(name in reads[j][1] and (path / filename).samefile(other / filename)
                   for j, other in enumerate(paths[:i])):
                raise ValueError(f"Same {filename} supplied more than once")
    report = compare(*reads)
    # Older binary-only manifests must reproduce byte for byte.
    companions = {}
    for i, path in enumerate(paths):
        hashes = check_hex(path, reads[i][1], paths[:i])
        if hashes:
            companions[report["captures"][i]] = hashes
    if companions:
        report["hex_sha256"] = companions
    if require_sources or require_blocks or any(sources.present(path) for path in paths):
        records = {}
        for path, (info, parts) in zip(paths, reads, strict=True):
            records[info["capture"]] = sources.check(path, info, parts, records,
                                                    require_blocks=require_blocks)
        report["read_sources"] = records
    return report


def demo():
    """Exercise comparisons with artificial byte strings entirely in memory."""
    from random import Random
    rng = Random(42)
    for model, (main, panel, blocks) in PROFILES.items():
        info = dict(model=model, main_chip=main, panel_chip=panel, unit="DEMO", revision="test")
        parts = dict(main=rng.randbytes(sum(blocks)*1024), panel=rng.randbytes(8192))
        reads = [(dict(info, capture=label), parts.copy()) for label in ("A", "B", "C")]
        result = compare(*reads)
        print(model, "synthetic repeat and comparison:", result["after"])
        for name in parts:
            data = parts[name]
            damaged = data[:-1] + bytes([data[-1] ^ 1])
            try:
                compare(*reads[:2], (reads[2][0], dict(parts, **{name: damaged})))
            except ValueError as error:
                if "first mismatch" not in str(error):
                    raise
                print("  Expected rejection:", error)
            else:
                raise RuntimeError("Synthetic corruption missed")
    print("No hardware tested. Whole-instrument recovery unverified.")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("demo", help="Use synthetic data without any files")
    check = sub.add_parser("compare", help="Compare existing private capture folders")
    check.add_argument("first", type=Path)
    check.add_argument("second", type=Path)
    check.add_argument("--after", type=Path, help="Optional independent service readback")
    check.add_argument("--require-sources", action="store_true", help="Require read-sources.json for every pass")
    check.add_argument("--require-blocks", action="store_true", help="Require source records with block digests")
    args = parser.parse_args(argv)
    if args.action == "demo":
        demo()
        return 0
    paths = [args.first, args.second] + ([args.after] if args.after else [])
    try:
        report = audit(paths, require_sources=args.require_sources, require_blocks=args.require_blocks)
    except (OSError, ValueError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 1
    print(json.dumps(report, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
