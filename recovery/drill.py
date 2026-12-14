"""Rehearse losing a synthetic archive, offline and without any device or user files."""

import argparse
from hashlib import shake_256
import json
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory

from . import blocks, evidence, snapshots, sources


def _ranges(model, part):
    ids, sizes = blocks.layout(model, part)
    offset = 0
    for number, size in zip(ids, sizes, strict=True):
        yield dict(block_id=number, offset=offset, bytes=size)
        offset += size


def _mock_capture(folder, model, parts, *, unit="synthetic"):
    """Invent all records, including the simulated source declarations."""
    folder.mkdir(exist_ok=True)
    main, panel, _ = blocks.PROFILES[model]
    identity = dict(model=model, unit=unit, revision="invented", capture=folder.name,
                    main_chip=main, panel_chip=panel)
    record = dict(format=sources.BLOCK_FORMAT, identity=identity)
    coverage = {}
    for name, data in parts.items():
        (folder / (name + ".bin")).write_bytes(data)
        rows = []
        for row in _ranges(model, name):
            start = row["offset"]
            rows.append(dict(row, sha256=snapshots.digest(data[start:start + row["bytes"]])))
        coverage[name] = ["read"] * len(rows)
        record[name] = dict(session=f"simulated-{folder.name}-{name}",
                            binary_sha256=snapshots.digest(data), ranges=[[0, len(data), "device"]],
                            address_view=blocks.VIEWS[name], blocks=rows)
    for filename, obj in (("identity.json", identity), ("coverage.json", coverage),
                          (sources.FILENAME, record)):
        (folder / filename).write_bytes(evidence.encode(obj))


def _make_mirror(model, mirror):
    # No source bytes escape this function. After it returns the only surviving
    # archive is the mirror, and its expected manifest digest is held separately.
    with TemporaryDirectory() as temp:
        original = Path(temp)
        parts = {}
        for name in blocks.VIEWS:
            size = sum(blocks.layout(model, name)[1])
            parts[name] = shake_256(f"synthetic-{model}-{name}".encode()).digest(size)
        for stage in ("first", "second"):
            _mock_capture(original / stage, model, parts)
        trusted = evidence.pin(original, require_blocks=True)
        copytree(original, mirror)
        evidence.pinned(mirror, trusted)
        return trusted


def _recover(mirror, destination, trusted):
    evidence.pinned(mirror, trusted)
    # Preserve both capture identities. Never present the extra archive copy as
    # an additional controller read. Rebuild the manifest from the copied files.
    destination.mkdir()
    for stage in ("first", "second"):
        copytree(mirror / stage, destination / stage)
    if evidence.pin(destination, require_blocks=True) != trusted:
        raise RuntimeError("Rebuilt synthetic archive differs from the protected digest")
    return evidence.pinned(destination, trusted)


def _reject(root, report, model, parts, message, **kwargs):
    _mock_capture(root / "after", model, parts, **kwargs)
    try:
        evidence.compare_capture(root, report, root / "after", require_blocks=True)
    except ValueError as error:
        if message not in str(error):
            raise
        return True
    raise RuntimeError("Synthetic negative control escaped detection")


def run(model):
    """Reconstruct a disposable archive and localize one independent fault per block."""
    if not isinstance(model, str) or model not in blocks.PROFILES:
        raise ValueError("Choose bass or keys")
    with TemporaryDirectory() as temp:
        mirror, root = Path(temp) / "mirror", Path(temp) / "recovered"
        trusted = _make_mirror(model, mirror)
        report = _recover(mirror, root, trusted)
        _, parts = snapshots.read_folder(root / "second")
        after = root / "after"
        _mock_capture(after, model, parts)
        clean = evidence.verify(root, trusted, require_blocks=True)
        if clean["differences"] or clean["ordinary_flash"] != "matched":
            raise RuntimeError("Unexpected difference in the clean synthetic comparison")

        counts = {"main": 0, "panel": 0}
        tested = 0
        for name, data in parts.items():
            for row in _ranges(model, name):
                candidate = bytearray(data)
                candidate[row["offset"] + row["bytes"] - 1] ^= 1
                # Recompute the synthetic source and file hashes each trial.
                # Only the separately pinned baseline establishes the mismatch.
                _mock_capture(after, model, {**parts, name: candidate})
                tested += 1
                result = evidence.compare_capture(root, report, after, require_blocks=True)
                expected = {name: dict(changed_ranges=[row], length_mismatch=False)}
                if result["differences"] != expected or result["ordinary_flash"] != "different":
                    raise RuntimeError(f"Incorrect fault location in synthetic {name} file")
                counts[name] += 1
        wrong = _reject(root, report, model, parts, "Readback identity", unit="different")
        short = _reject(root, report, model, {**parts, "panel": parts["panel"][:-1]},
                        "Expected exactly")
        return dict(model=model, synthetic=True, sync="unavailable_in_scenario",
                    archive="recovered", ordinary_bytes=sum(map(len, parts.values())),
                    main_bytes=len(parts["main"]), panel_bytes=len(parts["panel"]),
                    faults_tested=tested, faults_localized=sum(counts.values()),
                    main_faults=counts["main"], panel_faults=counts["panel"],
                    wrong_unit_rejected=wrong, truncation_rejected=short,
                    physical_restore="unverified", whole_instrument="unverified")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", nargs="?", choices=tuple(blocks.PROFILES))
    args = parser.parse_args(argv)
    models = (args.model,) if args.model else blocks.PROFILES
    print(json.dumps([run(model) for model in models], indent=2))


if __name__ == "__main__":
    main()
