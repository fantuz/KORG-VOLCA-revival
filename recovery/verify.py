"""Read-only comparison against the KORG download snapshot in catalog.json."""

import argparse
import hashlib
import io
import json
from pathlib import Path
import zipfile
import zlib


ROOT = Path(__file__).resolve().parent
GROUPS = {
    "sample-okgo": {"sample"},
    "sample2": {"sample2-win", "sample2-mac"},
    "monotribe": {"monotribe", "monotribe-jp"},
}


def select(packages, model):
    if model == "all":
        return packages
    names = GROUPS.get(model, {model})
    return [p for p in packages if p["model"] in names]


def check_bytes(raw, expected):
    if len(raw) != expected["size"]:
        raise ValueError(f"size mismatch for {expected['name']}")
    if hashlib.sha256(raw).hexdigest() != expected["sha256"]:
        raise ValueError(f"SHA-256 mismatch for {expected['name']}")


def verify(package, root=ROOT):
    """Check a pinned file before opening the container. Never extract files."""
    path = (root / package["path"]).resolve()
    if not path.is_relative_to(root.resolve() / "private"):
        raise ValueError("invalid package path")
    with path.open("rb") as f:
        raw = f.read(package["size"] + 1)
    check_bytes(raw, package)
    if path.suffix.lower() == ".dmg":
        if len(raw) < 512 or raw[-512:-508] != b"koly":
            raise ValueError("missing DMG trailer")
    elif path.suffix.lower() == ".zip":
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            bad = archive.testzip()
            if bad is not None:
                raise ValueError(f"ZIP CRC failed for {bad}")
            if not package["payloads"]:
                raise ValueError("no pinned update payload")
            for member in package["payloads"]:
                check_bytes(archive.read(member["name"]), member)
    else:
        raise ValueError("unknown container type")


def main(argv=None):
    packages = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))["packages"]
    parser = argparse.ArgumentParser(description=__doc__)
    choices = {p["model"] for p in packages} | set(GROUPS) | {"all"}
    parser.add_argument("model", nargs="?", type=str.lower, default="all",
                        choices=sorted(choices), help="default: all current and older files")
    selected = select(packages, parser.parse_args(argv).model)
    if not selected:
        parser.error("No packages selected")
    passed = 0
    for package in selected:
        path = package["path"]
        try:
            verify(package)
        except FileNotFoundError:
            print(f"MISSING  {path}")
        except (OSError, zipfile.BadZipFile, ValueError, KeyError, RuntimeError, zlib.error) as error:
            print(f"FAILED   {path} ({error})")
        else:
            passed += 1
            print(f"OK       {path}")
    print(f"{passed}/{len(selected)} files match the catalog. No installation performed.")
    print("File integrity alone does not establish compatibility or recovery.")
    return 0 if passed == len(selected) else 1


if __name__ == "__main__":
    raise SystemExit(main())
