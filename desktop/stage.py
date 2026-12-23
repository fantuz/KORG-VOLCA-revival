"""Assemble a fixed release inventory from the four successful native jobs."""

from hashlib import file_digest, sha256
import json
import os
from pathlib import Path
from shutil import copyfile

from workstation import package
from . import release, setup_steps, upgrade


MIN_NATIVE_SIZE = 20_000_000


def digest(path):
    with path.open("rb") as f:
        return file_digest(f, sha256).hexdigest()


def prepare(review):
    checks = []
    for path in sorted(review.iterdir()):
        with path.open("rb") as handle:
            checks.append(f"{file_digest(handle, sha256).hexdigest()}  {path.name}\n")
    (review / release.CHECKSUMS).write_text("".join(checks), encoding="ascii", newline="\n")
    title, notes = release.render({p.name: p.stat().st_size for p in review.iterdir()})
    (review.parent / "RELEASE.md").write_text(notes, encoding="utf-8", newline="\n")
    return title


def verify_install(path, runner, commit, digests, edition="all", *, require_steps=False):
    """Only stage the exact bytes a separate host installed and removed."""
    if not path.is_file() or path.is_symlink():
        raise ValueError("Missing installation receipt on " + runner)
    data = json.loads(path.read_bytes())
    expected = dict(format="studio-install/1", version=release.VERSION, runner=runner,
                    commit=commit, digests=digests)
    launches = data.get("launches", {})
    if require_steps and data.get("setupSteps") != setup_steps.STEPS:
        raise ValueError("Missing or incomplete Windows setup steps")
    if (not commit or any(data.get(key) != value for key, value in expected.items())
            or data.get("edition", "all") != edition
            or data.get("removed") is not True or data.get("projectPreserved") is not True
            or not isinstance(launches, dict) or launches.keys() != digests.keys()
            or any(r.get("loop") != 32 or r.get("parts") != 23 or r.get("restoreTrials") != 13
                   for r in launches.values())):
        raise ValueError("Unverified installation on " + runner)
    upgrade.verify(runner, digests, data.get("upgrades"))
    if require_steps:
        setup, = data["upgrades"].values()
        setup_steps.verify_busy(data.get("busyDestination"), setup["snapshotSha256"])
        setup_steps.verify_exit_reads(data.get("exitReads"))
    print("Verified installation, interruption, rollback, retry and removal", runner, *digests)


def verify_receipts(checks, runner, commit, digests, *, split_windows=False):
    """Keep combined inventories readable. Never fill a missing split job from one."""
    base = "install-" + runner
    if runner != upgrade.WINDOWS:
        verify_install(checks / base / "install-receipt.json", runner, commit, digests)
        return
    found = {path.name for path in checks.glob(base + "*")}
    if not split_windows and found == {base}:
        verify_install(checks / base / "install-receipt.json", runner, commit, digests)
        return
    if found != {base + "-" + edition for edition in upgrade.EDITIONS}:
        raise ValueError("Expected separate Windows setup and portable receipts")
    verified = set()
    for edition in upgrade.EDITIONS:
        files = upgrade.select_packages(runner, digests, edition)
        verify_install(checks / (base + "-" + edition) / "install-receipt.json",
                       runner, commit, files, edition, require_steps=split_windows and edition == "setup")
        verified.update(files)
    if verified != digests.keys():
        raise ValueError("Incomplete Windows installation coverage")


def stage(build=Path("build"), *, commit=None, split_windows=None, checks=None):
    checks = checks or build / "checks"
    commit = commit or os.getenv("GITHUB_SHA")
    if split_windows is None:
        split_windows = os.getenv("STUDIO_SPLIT_WINDOWS") == "1"
    review = build / "review"
    review.mkdir(parents=True, exist_ok=False)
    raw = package.archive(package.payload())
    portable = package.NAME + ".zip"
    (review / portable).write_bytes(raw)
    for runner, names in release.native_files().items():
        source = checks / ("studio-" + runner)
        sums, = source.glob(f"releases/{package.DEST.name}/*/SHA256SUMS.txt")
        if sums.read_bytes() != package.checksums({portable: raw}):
            raise ValueError("Portable ZIP differs on " + runner)
        directory = source / "desktop/dist"
        if sorted(p.name for p in directory.iterdir()) != sorted(names):
            raise ValueError("Unexpected asset list on " + runner)
        digests = {}
        for name in names:
            asset = directory / name
            if not asset.is_file() or asset.is_symlink() or asset.stat().st_size < MIN_NATIVE_SIZE:
                raise ValueError("Missing or undersized asset " + name)
            with asset.open("rb") as handle:
                digests[name] = file_digest(handle, sha256).hexdigest()
            copyfile(asset, review / name)
        verify_receipts(checks, runner, commit, digests, split_windows=split_windows)
    title = prepare(review)
    inventory = {
        "format": "studio-handoff/1", "commit": commit, "title": title, "tag": release.TAG,
        "notes": sha256((build / "RELEASE.md").read_bytes()).hexdigest(),
        "files": {p.name: {"sha256": digest(p), "bytes": p.stat().st_size}
                  for p in sorted(review.iterdir())},
    }
    (build / "manifest.json").write_text(json.dumps(inventory, indent=2) + "\n",
                                         encoding="utf8", newline="\n")
    if output := os.environ.get("GITHUB_OUTPUT"):
        with open(output, "a", encoding="utf-8") as handle:
            handle.write(f"tag={release.TAG}\ntitle={title}\n")


if __name__ == "__main__":
    stage()
