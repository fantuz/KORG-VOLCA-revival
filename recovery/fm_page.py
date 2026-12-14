"""Create the local FM pair checker from public fingerprints and aggregate counts."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TARGET = ROOT.parent / "docs" / "fm.html"


def reference():
    inventory = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
    hashes = {}
    expected = []
    for package in inventory["packages"]:
        model, version = package["model"], package["version"]
        if model not in ("fm", "fm2"):
            continue
        for stage, item in enumerate([package, *package["payloads"]]):
            digest = item["sha256"]
            if digest in hashes:
                raise ValueError("Ambiguous FM file")
            hashes[digest] = dict(model=model, version=version, stage=stage, size=item["size"])
            if stage and model == "fm" and version == "1.07":
                expected.append(dict(name=item["name"], sha256=digest, size=item["size"]))
    if [item["name"] for item in expected] != [f"volca_fm_sys_{i}_0107.wav" for i in (1, 2)]:
        raise ValueError("Expected both original FM 1.07 payloads in order")
    return dict(expected=expected, hashes=hashes, snapshot=inventory["snapshot_date"])


def page():
    template = (ROOT / "fm.html").read_text(encoding="utf-8")
    if template.count("__FM_REFERENCE__") != 1:
        raise ValueError("Expected one FM data block")
    data = json.dumps(reference(), ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c")
    return template.replace("__FM_REFERENCE__", data)


if __name__ == "__main__":
    TARGET.write_text(page(), encoding="utf-8", newline="\n")
