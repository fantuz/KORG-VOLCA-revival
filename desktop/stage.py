"""Assemble a fixed release inventory from the four successful native jobs."""

from hashlib import file_digest, sha256
import os
from pathlib import Path
from shutil import copyfile

from workstation import package
from . import release


MIN_NATIVE_SIZE = 20_000_000


def prepare(review):
    checks = []
    for path in sorted(review.iterdir()):
        with path.open("rb") as handle:
            checks.append(f"{file_digest(handle, sha256).hexdigest()}  {path.name}\n")
    (review / release.CHECKSUMS).write_text("".join(checks), encoding="ascii", newline="\n")
    title, notes = release.render({p.name: p.stat().st_size for p in review.iterdir()})
    (review.parent / "RELEASE.md").write_text(notes, encoding="utf-8", newline="\n")
    return title


def stage(build=Path("build")):
    review = build / "review"
    review.mkdir(parents=True, exist_ok=False)
    raw = package.archive(package.payload())
    portable = package.NAME + ".zip"
    (review / portable).write_bytes(raw)
    for runner, names in release.native_files().items():
        source = build / "checks" / ("studio-" + runner)
        sums, = source.glob(f"releases/{package.DEST.name}/*/SHA256SUMS.txt")
        if sums.read_bytes() != package.checksums({portable: raw}):
            raise ValueError("Portable ZIP differs on " + runner)
        directory = source / "desktop/dist"
        if sorted(p.name for p in directory.iterdir()) != sorted(names):
            raise ValueError("Unexpected asset list on " + runner)
        for name in names:
            asset = directory / name
            if not asset.is_file() or asset.is_symlink() or asset.stat().st_size < MIN_NATIVE_SIZE:
                raise ValueError("Missing or undersized asset " + name)
            copyfile(asset, review / name)
    title = prepare(review)
    if output := os.environ.get("GITHUB_OUTPUT"):
        with open(output, "a", encoding="utf-8") as handle:
            handle.write(f"tag={release.TAG}\ntitle={title}\n")


if __name__ == "__main__":
    stage()
