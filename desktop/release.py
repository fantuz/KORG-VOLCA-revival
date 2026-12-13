"""Render the Studio download table and release draft. No network or uploads."""

import argparse
import json
from pathlib import Path
import re
from typing import NamedTuple

from workstation import package


HERE = Path(__file__).resolve().parent
REPO = "https://github.com/fantuz/KORG-VOLCA-revival"
VERSION = json.loads((HERE / "package.json").read_text(encoding="utf-8"))["version"]
TAG = "studio-v" + VERSION
WEB_TAG = "studio-v" + package.VERSION
NOTES = HERE / "RELEASE.md"
WEB_NOTES = HERE.parent / "workstation" / "RELEASE.md"
GUIDE = HERE.parent / "workstation" / "distribution.md"
START = "<!-- studio-downloads -->"
END = "<!-- /studio-downloads -->"
CHECKSUMS = "SHA256SUMS.txt"


class Download(NamedTuple):
    runner: str
    platform: str
    label: str
    hint: str
    name: str


def downloads(version):
    if not re.fullmatch(r"\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?", version):
        raise ValueError("Invalid Studio version")
    full = f"Volca-Revival-Studio-{version}-"
    # The browser package omits a zero patch number, including before -rc or -beta.
    compact = re.sub(r"\.0(?=-|$)", "", version)
    return [
        Download("", "Desktop browser", "Offline ZIP", "Extract and open **studio.html**",
                 f"Volca-Revival-Studio-{compact}-portable.zip"),
        Download("Windows-X64", "Windows x64", "Installer (EXE)", "Install for your account",
                 full + "windows-x64-setup.exe"),
        Download("Windows-X64", "Windows x64", "Portable ZIP", "Extract and run the app",
                 full + "windows-x64.zip"),
        Download("macOS-ARM64", "macOS · Apple silicon", "ARM64 DMG", "Drag Studio to Applications",
                 full + "macos-arm64.dmg"),
        Download("macOS-X64", "macOS · Intel", "Intel DMG", "Drag Studio to Applications",
                 full + "macos-x64.dmg"),
        Download("Linux-X64", "Linux amd64", "Debian package (DEB)", "Install on Debian or Ubuntu",
                 f"volca-revival-studio_{version}_amd64.deb"),
        Download("Linux-X64", "Linux amd64", "Portable tar.gz", "Extract and run the app",
                 full + "linux-amd64.tar.gz"),
    ]


def native_files():
    if not re.fullmatch(re.escape(package.VERSION) + r"-beta\.\d+", VERSION):
        raise ValueError("Desktop preview must match the web release")
    if downloads(package.VERSION)[0].name != package.NAME + ".zip":
        raise ValueError("Browser package name disagrees with its version")
    runners = {}
    for item in downloads(VERSION):
        if item.runner:
            runners.setdefault(item.runner, []).append(item.name)
    return runners


def download_table(version, sizes=None, *, web=False):
    """Use exact bytes from the staged files for release sizes, never estimates."""
    items = [d for d in downloads(version) if bool(d.runner) != web]
    if sizes is not None:
        required = {d.name for d in items} | {CHECKSUMS}
        if set(sizes) != required or any(type(n) is not int or n <= 0 for n in sizes.values()):
            raise ValueError("Unexpected release inventory or missing checksum file")
    base = f"{REPO}/releases/download/studio-v{version}/"
    lines = ["| Platform | Download | Getting started |", "| --- | --- | --- |"]
    for item in items:
        link = f"[{item.label}]({base}{item.name})"
        if sizes is not None:
            n = sizes[item.name]
            link += f" · {n / 1_000_000:.1f} MB" if n >= 1_000_000 else f" · {n / 1000:.0f} KB"
        lines.append(f"| {item.platform} | {link} | {item.hint} |")
    lines.extend(["", f"[SHA-256 checksums]({base}{CHECKSUMS}) · "
                  f"[How to verify a download]({REPO}/blob/studio-v{version}/workstation/distribution.md"
                  "#check-the-download-before-opening-it)"])
    return "\n".join(lines)


def update_table(text, table):
    if text.count(START) != 1 or text.count(END) != 1 or text.index(END) < text.index(START):
        raise ValueError("Expected one marked Studio download table")
    return text.split(START)[0] + START + "\n" + table + "\n" + END + text.split(END)[1]


def sync_documents(write=False):
    native_files()
    desktop = download_table(VERSION)
    web = download_table(package.VERSION, web=True)
    guide = f"### Stable web edition\n\n{web}\n\n### Desktop previews\n\n{desktop}"
    for path, table in ((NOTES, desktop), (WEB_NOTES, web), (GUIDE, guide)):
        text = path.read_text(encoding="utf-8")
        updated = update_table(text, table)
        if text != updated:
            if not write:
                raise ValueError(f"Stale links in {path.name}. Run python -m desktop.release --update")
            path.write_text(updated, encoding="utf-8", newline="\n")


def render(sizes, *, web=False):
    """Keep editorial copy in Markdown. Only the heading, links and sizes are generated."""
    sync_documents()
    path, version, tag = (WEB_NOTES, package.VERSION, WEB_TAG) if web else (NOTES, VERSION, TAG)
    headline, _, copy = path.read_text(encoding="utf-8").partition("\n")
    if not headline.startswith("# ") or not headline[2:].strip():
        raise ValueError(f"Start {path} with a short release headline")
    edition = "Web" if web else "Desktop Preview " + version.rsplit(".", 1)[1]
    title = f"Volca Revival Studio {package.PUBLIC} {edition} · {headline[2:].strip()}"
    text = update_table(copy, download_table(version, sizes, web=web))
    text = text.replace(START + "\n", "").replace("\n" + END, "")
    text = text.replace("](../", f"]({REPO}/blob/{tag}/")
    return title, text.strip() + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--update", action="store_true", help="Refresh the guide and both release templates")
    sync_documents(parser.parse_args().update)
