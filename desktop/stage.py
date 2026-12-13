"""Assemble a fixed release inventory from the four successful native jobs."""

from hashlib import file_digest, sha256
from pathlib import Path
from shutil import copyfile

from workstation import package

NAME = "Volca-Revival-Studio-1.1.0-beta.1-"
EXPECTED = {
    "Windows-X64": [NAME + "windows-x64.zip", NAME + "windows-x64-setup.exe"],
    "macOS-X64": [NAME + "macos-x64.dmg"],
    "macOS-ARM64": [NAME + "macos-arm64.dmg"],
    "Linux-X64": [NAME + "linux-amd64.tar.gz", "volca-revival-studio_1.1.0-beta.1_amd64.deb"],
}


def stage():
    review = Path("build/review")
    review.mkdir(parents=True, exist_ok=False)
    raw = package.archive(package.payload())
    portable = package.NAME + ".zip"
    (review / portable).write_bytes(raw)
    for runner, names in EXPECTED.items():
        source = Path("build/checks") / ("studio-" + runner)
        sums, = source.glob("releases/studio-1.1-beta.1/*/SHA256SUMS.txt")
        if sums.read_bytes() != package.checksums({portable: raw}):
            raise ValueError("Portable ZIP differs on " + runner)
        directory = source / "desktop/dist"
        if sorted(p.name for p in directory.iterdir()) != sorted(names):
            raise ValueError("Unexpected asset list on " + runner)
        for name in names:
            asset = directory / name
            if not asset.is_file() or asset.is_symlink() or asset.stat().st_size < 20_000_000:
                raise ValueError("Missing or undersized asset " + name)
            copyfile(asset, review / name)
    checks = []
    for path in sorted(review.iterdir()):
        with path.open("rb") as handle:
            checks.append(f"{file_digest(handle, sha256).hexdigest()}  {path.name}\n")
    print("".join(checks))
    (review / "SHA256SUMS.txt").write_text("".join(checks), encoding="ascii")


if __name__ == "__main__":
    stage()
