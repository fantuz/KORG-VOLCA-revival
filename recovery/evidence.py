"""Pin two independent service exports and check a later readback offline."""

import argparse
import json
from pathlib import Path
from random import Random
import sys
from tempfile import TemporaryDirectory

from librarian import catalog
from . import blocks, snapshots, sources
from .blocks import MAIN_IDS, PANEL_BLOCKS, PANEL_BYTES


def coverage(path):
    with (path / "coverage.json").open("rb") as stream:
        raw = stream.read(catalog.LIMIT+1)
    expected = {"main": ["read"] * 4, "panel": ["read"] * PANEL_BLOCKS}
    if catalog.loads(raw) != expected:
        raise ValueError(f"{path.name} needs confirmed reads of 4 main and 64 panel blocks")
    return snapshots.digest(raw)


def baseline(root, *, require_sources=False, require_blocks=False):
    report = snapshots.audit([root / "first", root / "second"],
                             require_sources=require_sources, require_blocks=require_blocks)
    if report["panel"] != "compared":
        raise ValueError("Both main and panel exports are required")
    report["coverage_sha256"] = {stage: coverage(root / stage) for stage in ("first", "second")}
    # The quick snapshot check treats the panel as one file. Localize changes
    # at the PSoC block size here, keeping the full-file hash as well.
    panel = report["files"]["panel"]
    data = (root / "first" / "panel.bin").read_bytes()
    if snapshots.digest(data) != panel["sha256"]:
        raise ValueError("Panel changed during comparison")
    panel["ranges"] = []
    for start in range(0, len(data), PANEL_BYTES):
        block = data[start:start + PANEL_BYTES]
        panel["ranges"].append(dict(offset=start, bytes=PANEL_BYTES,
                                    sha256=snapshots.digest(block), uniform=len(set(block)) == 1))
    for name, part in report["files"].items():
        ids = MAIN_IDS[report["identity"]["model"]] if name == "main" else range(PANEL_BLOCKS)
        for block, number in zip(part["ranges"], ids, strict=True):
            block["block_id"] = number
            if block["uniform"]:
                raise ValueError(f"Review uniform {name} block at {block['offset']:#x}")
    return report


def encode(report):
    return (json.dumps(report, indent=2, sort_keys=True) + "\n").encode("utf-8")


def pin(root, *, require_sources=False, require_blocks=False):
    data = encode(baseline(root, require_sources=require_sources, require_blocks=require_blocks))
    with (root / "baseline.json").open("xb") as out:
        out.write(data)
    return snapshots.digest(data)


def pinned(root, trusted):
    """Rebuild the expected manifest from the original pair, never from 'after'."""
    saved = (root / "baseline.json").read_bytes()
    if snapshots.digest(saved) != trusted.lower():
        raise ValueError("Manifest SHA-256 differs from the protected record")
    report = baseline(root)
    if encode(report) != saved:
        raise ValueError("Original captures no longer match the pinned manifest")
    return report


def repeats(root, trusted):
    """Inspect an existing matched pair without changing the protected manifest."""
    report = pinned(root, trusted)
    model = report["identity"]["model"]
    regions = {}
    # The pinned comparison established exact agreement between first and second.
    # Check that the bytes being scanned still match that same protected pair.
    for name, expected in report["files"].items():
        with (root / "first" / (name + ".bin")).open("rb") as stream:
            data = stream.read(expected["bytes"] + 1)
        if snapshots.digest(data) != expected["sha256"]:
            raise ValueError(f"{name} changed during repeat review")
        regions[name] = blocks.repeats(model, name, data)
    flagged = any(item["groups"] for item in regions.values())
    return dict(model=model, baseline_repeats=regions,
                status="review_repeats" if flagged else "no_aligned_repeats",
                whole_instrument="unverified", physical_restore="unverified")


def verify(root, trusted, *, require_sources=False, require_blocks=False):
    report = pinned(root, trusted)
    return compare_capture(root, report, root / "after", require_sources=require_sources,
                           require_blocks=require_blocks)


def compare_capture(root, report, after, *, require_sources=False, require_blocks=False):
    """Compare a third capture with an already verified baseline."""
    info, parts = snapshots.read_folder(after)
    capture = info.pop("capture")
    if info != report["identity"]:
        raise ValueError("Readback identity differs from the original unit")
    if capture.strip().casefold() in {s.strip().casefold() for s in report["captures"]}:
        raise ValueError("Readback needs a distinct capture identifier")
    if set(parts) != set(report["files"]):
        raise ValueError("Readback requires both main and panel exports")
    originals = [root / "first", root / "second"]
    for name in parts:
        filename = name + ".bin"
        if any((after / filename).samefile(folder / filename) for folder in originals):
            raise ValueError(f"Reused {filename} in readback")
    coverage_hash = coverage(after)
    companions = snapshots.check_hex(after, parts, originals)
    source_record = None
    if "read_sources" in report:
        source_record = sources.check(after, dict(info, capture=capture), parts,
                                      report["read_sources"], require_blocks=require_blocks)
    elif require_sources or require_blocks or sources.present(after):
        raise ValueError("Baseline lacks read-sources.json for the two original captures")

    # Check every region, even if a previous part was corrupt or truncated.
    changed = {}
    repeated = {}
    for name, expected in report["files"].items():
        filename = name + ".bin"
        if any((after / filename).samefile(root / stage / filename)
               for stage in ("first", "second")):
            raise ValueError(f"Reused original {filename} for readback")
        data = parts[name]
        repeated[name] = (blocks.repeats(info["model"], name, data)
                          if len(data) == expected["bytes"] else None)
        if snapshots.digest(data) != expected["sha256"] or len(data) != expected["bytes"]:
            ranges = []
            for block in expected["ranges"]:
                start, size = block["offset"], block["bytes"]
                if snapshots.digest(data[start:start + size]) != block["sha256"]:
                    ranges.append(dict(block_id=block["block_id"], offset=start, bytes=size))
            changed[name] = dict(changed_ranges=ranges,
                                 length_mismatch=len(data) != expected["bytes"])
    return dict(identity=info, capture=capture, coverage_sha256=coverage_hash,
                hex_sha256=companions, differences=changed, read_sources=source_record,
                readback_repeats=repeated,
                ordinary_flash="different" if changed else "matched",
                whole_instrument="unverified", physical_restore="unverified")


def _swapped_demo(model, name, original):
    # The synthetic provider observed these digests before joining the chunks.
    ids, sizes = blocks.layout(model, name)
    start, rows = 0, []
    for number, size in zip(ids, sizes, strict=True):
        rows.append(dict(block_id=number, offset=start, bytes=size,
                         sha256=snapshots.digest(original[start:start + size])))
        start += size
    size = sizes[0]
    swapped = original[size:2*size] + original[:size] + original[2*size:]
    try:
        blocks.check(model, name, swapped, blocks.VIEWS[name], rows, model + "/" + name)
    except ValueError as error:
        if not str(error).endswith(f"block IDs {ids[0]}, {ids[1]}"):
            raise
        print("Expected rejection:", error)
    else:
        raise RuntimeError("Missed a synthetic block swap")


def demo():
    """Exercise the file checks with invented contents in disposable folders."""
    for model, (main, panel, sizes) in snapshots.PROFILES.items():
        rng = Random(20261213)
        original = {"main": rng.randbytes(sum(sizes) * 1024), "panel": rng.randbytes(8192)}
        with TemporaryDirectory() as temp:
            root = Path(temp)
            for stage in ("first", "second", "after"):
                folder = root / stage
                folder.mkdir()
                info = dict(model=model, unit="DEMO", revision="synthetic", main_chip=main,
                            panel_chip=panel, capture=stage)
                (folder / "identity.json").write_bytes(encode(info))
                (folder / "coverage.json").write_bytes(encode(
                    {"main": ["read"] * len(sizes), "panel": ["read"] * PANEL_BLOCKS}))
                for name, data in original.items():
                    (folder / (name + ".bin")).write_bytes(data)

            trusted = pin(root)
            # Inject one bit error per block in a mock service readback.
            # Offsets here are independently derived from the model sizes.
            for name, lengths in [("main", [s * 1024 for s in sizes]),
                                  ("panel", [PANEL_BYTES] * PANEL_BLOCKS)]:
                changed = bytearray(original[name])
                end = 0
                for length in lengths:
                    end += length
                    changed[end - 1] ^= 1
                (root / "after" / (name + ".bin")).write_bytes(changed)
            faults = verify(root, trusted)["differences"]
            for name, ids in (("main", MAIN_IDS[model]), ("panel", range(PANEL_BLOCKS))):
                found = [b["block_id"] for b in faults[name]["changed_ranges"]]
                if found != list(ids):
                    raise RuntimeError(f"Missed synthetic {name} corruption")
                (root / "after" / (name + ".bin")).write_bytes(original[name])
            if verify(root, trusted)["differences"]:
                raise RuntimeError("Synthetic comparison failed")
            print(f"{model}: detected all 68 changed blocks, then matched both mock files")
        # Different synthetic case. The two files cover all addresses, but a
        # cache supplied 256 bytes on the second pass across a block boundary.
        boundary = sizes[0] * 1024
        full = len(original["main"])
        rows = [[0, boundary-1, "device"], [boundary-1, 256, "cache"],
                [boundary+255, full-boundary-255, "device"]]
        try:
            sources.check_ranges(rows, full, f"{model} second/main")
        except ValueError as error:
            if "256 bytes, first cache" not in str(error):
                raise
            print("Expected rejection:", error)
        else:
            raise RuntimeError("Synthetic cached bytes missed")
        for name, data in original.items():
            _swapped_demo(model, name, data)
            width = min(blocks.layout(model, name)[1])
            repeated = data[:-width] + data[:width]
            groups = blocks.repeats(model, name, repeated)["groups"]
            if [[row["offset"] for row in group] for group in groups] != [[0, len(data)-width]]:
                raise RuntimeError("Missed a synthetic repeated region")
            print(f"{model} {name}: review repeated {width}-byte regions at 0 and {len(data)-width}")
    print("No device accessed. Whole-instrument restoration unverified.")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("demo", help="Exercise all blocks using disposable synthetic files")
    before = commands.add_parser("pin", help="Create baseline.json from first/ and second/")
    before.add_argument("root", type=Path)
    review = commands.add_parser("repeats", help="Look for repeated regions in a protected pair")
    review.add_argument("root", type=Path)
    review.add_argument("--sha256", required=True, help="Previously protected manifest digest")
    after = commands.add_parser("verify", help="Recheck the pair and compare after/")
    after.add_argument("root", type=Path)
    after.add_argument("--sha256", required=True, help="Previously protected manifest digest")
    for command in (before, after):
        command.add_argument("--require-sources", action="store_true",
                             help="Require read-sources.json for every pass")
        command.add_argument("--require-blocks", action="store_true",
                             help="Require source records with block digests")
    args = parser.parse_args(argv)
    try:
        if args.action == "demo":
            demo()
            return 0
        if args.action == "repeats":
            result = repeats(args.root, args.sha256)
            print(json.dumps(result, indent=2))
            return int(result["status"] == "review_repeats")
        options = dict(require_sources=args.require_sources, require_blocks=args.require_blocks)
        if args.action == "pin":
            print("Keep this baseline.json SHA-256 separately:", pin(args.root, **options))
            return 0
        report = verify(args.root, args.sha256, **options)
    except (OSError, ValueError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 1
    print(json.dumps(report, indent=2, sort_keys=True))
    return int(bool(report["differences"]))


if __name__ == "__main__":
    raise SystemExit(main())
