"""Reproduce the three public assets from the repository root, without vendor files."""

from hashlib import sha256
from html.parser import HTMLParser
from io import BytesIO
from pathlib import Path
import subprocess
import wave
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "build/releases/listening-preview-01"
NAME = "Volca-Revival-Listening-Preview-01"
NOTES = "Volca-Revival-Field-Notes-01.html"
TAG = "https://github.com/fantuz/KORG-VOLCA-revival/tree/listening-preview-01"

# A fixed list, independent of what else exists in the working directory.
MEDIA = {
    "music/four-passes.wav": ("ensemble/four-passes.wav",
        "e2a4d3811af338cc4a2dfe7d88fc996aeadcd6964f2130a20bd9ab2bf07cc902"),
    "music/classic.wav": ("bass/docs/musical-preview.wav",
        "956bd96384bc40b62fa8113c9244a889646946f810277d628563dae1a7907bf1"),
    "cards/groove.svg": ("bass/docs/groove.svg",
        "1751cc15d4206eb1538485c5c7266dd73acac743c83188c3b8d8e63cf00a24c6"),
    "cards/classic.svg": ("bass/docs/panel.svg",
        "31bf0ad431ebc3ac07888b2409797a1513fb88343dacef144127e127f7fe36ea"),
}


def digest(raw):
    return sha256(raw).hexdigest()


def manifest(files):
    return "".join(f"{digest(raw)}  {name}\n" for name, raw in sorted(files.items())).encode()


class PlayerLinks(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in ("src", "href") and value not in (*MEDIA, "LICENSE.txt", TAG):
                raise ValueError(f"Unexpected player link {value}")


def player_files():
    preview = ROOT / "preview"
    player = (preview / "player.html").read_text(encoding="utf-8")
    files = {
        "LICENSE.txt": (ROOT / "LICENSE").read_text(encoding="utf-8").encode(),
        "START-HERE.txt": (preview / "START-HERE.txt").read_text(encoding="utf-8").encode(),
    }
    for name, (source, expected) in MEDIA.items():
        raw = (ROOT / source).read_bytes()
        if name.endswith(".svg"):
            raw = raw.replace(b"\r\n", b"\n")
        if digest(raw) != expected:
            raise ValueError(f"Unreviewed media file {source}")
        if name.endswith(".wav"):
            with wave.open(BytesIO(raw)) as track:
                frames = 243000 if "classic" in name else 384000
                if track.getparams()[:4] != (1, 2, 24000, frames):
                    raise ValueError(f"Unexpected audio format {name}")
        files[name] = raw
        player = player.replace("../" + source, name)
    player = player.replace("../LICENSE", "LICENSE.txt")
    PlayerLinks().feed(player)
    files["index.html"] = player.encode()
    files["SHA256SUMS.txt"] = manifest(files)
    return files


def package(files):
    stream = BytesIO()
    with ZipFile(stream, "w") as archive:
        for name, raw in sorted(files.items()):
            info = ZipInfo(f"{NAME}/{name}", (2026, 12, 13, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, raw, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(stream) as archive:
        if archive.testzip() or len(archive.namelist()) != len(files):
            raise ValueError("ZIP verification failed")
        for name, raw in files.items():
            if archive.read(f"{NAME}/{name}") != raw:
                raise ValueError(f"ZIP mismatch for {name}")
    return stream.getvalue()


def main():
    notes = subprocess.check_output(["node", "preview/notes.cjs"], cwd=ROOT)
    if b"<script" in notes.lower() or b"MIT License" not in notes:
        raise ValueError("Unexpected notes content")
    assets = {NAME + ".zip": package(player_files()), NOTES: notes}
    assets["SHA256SUMS.txt"] = manifest(assets)
    DEST.mkdir(parents=True, exist_ok=True)
    for name, data in assets.items():
        path = DEST / name
        if path.exists() and path.read_bytes() != data:
            raise FileExistsError(f"Different asset already exists at {path}")
    for name, data in assets.items():
        path = DEST / name
        if not path.exists():
            with path.open("xb") as handle:
                handle.write(data)
        print(digest(data), name)


if __name__ == "__main__":
    main()
