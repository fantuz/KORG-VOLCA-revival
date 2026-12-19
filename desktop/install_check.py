"""Install the same-run packages on a separate, disposable GitHub-hosted machine."""

import json
import os
from pathlib import Path
import platform
import plistlib
import re
import shutil
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory
import time
from zipfile import ZipFile

from . import pack, release

APP_ID = "org.fantuz." + pack.SLUG
WIN_EXE = "VolcaRevivalStudio.exe"
PACKAGE_DIR = pack.ROOT / "build/install/desktop/dist"
RECEIPT = pack.ROOT / "build/install-receipt.json"


def check_runner(env):
    required = {
        "GITHUB_ACTIONS": "true", "RUNNER_ENVIRONMENT": "github-hosted",
        "GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_REF": "refs/heads/main",
        "STUDIO_INSTALL_CHECK": "1",
    }
    if (any(env.get(k) != v for k, v in required.items())
            or not re.fullmatch("[0-9a-f]{40}", env.get("GITHUB_SHA", ""))):
        raise RuntimeError("Install tests require an explicit main-branch dispatch on a fresh GitHub-hosted runner")
    runner = f"{env.get('RUNNER_OS')}-{env.get('RUNNER_ARCH')}"
    host = {"linux": "Linux", "win32": "Windows", "darwin": "macOS"}.get(sys.platform)
    arch = {"amd64": "X64", "x86_64": "X64", "arm64": "ARM64"}.get(platform.machine().lower())
    if runner != f"{host}-{arch}" or runner not in release.native_files():
        raise RuntimeError(f"Unexpected install host {runner}")
    return runner


def inventory(directory, expected):
    names = sorted(p.name for p in directory.iterdir())
    if directory.resolve() != directory or names != sorted(expected):
        raise ValueError("Unexpected native download directory or inventory")
    result = {}
    for name in names:
        path = directory / name
        if not path.is_file() or path.is_symlink() or path.stat().st_size == 0:
            raise ValueError(f"Invalid artifact {name}")
        result[name] = pack.checksum(path)
    return result


def absent(*paths):
    for path in paths:
        if os.path.lexists(path):
            raise FileExistsError(f"Unexpected existing Studio installation or residue at {path}")


def launch(executable, resources):
    # A different version could launch successfully too. Match the release inputs.
    for src in ("studio.html", "desktop/main.cjs", "desktop/package.json", "LICENSE", "NOTICE.md"):
        file = resources / "app" / Path(src).name
        if file.is_symlink() or pack.checksum(file) != pack.checksum(pack.ROOT / src):
            raise ValueError(f"Installed {src} differs from checkout")
    return pack.smoke(executable, install_only=True)


def windows_registration():
    import winreg

    name = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\" + APP_ID + "_is1"
    try:
        key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, name)
    except FileNotFoundError:
        return None
    with key:
        return winreg.QueryValueEx(key, "DisplayVersion")[0]


def windows(setup):
    target = Path(os.environ["LOCALAPPDATA"]) / "Programs" / pack.TITLE
    shortcut = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs" / (pack.TITLE + ".lnk")
    uninstaller = target / "unins000.exe"
    absent(target, shortcut)
    if windows_registration() is not None or target.resolve() != target:
        raise RuntimeError("Expected an unused per-user install path and registration")
    flags = ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART"]
    # Exercise Inno's default destination and Start menu entry, without overrides.
    pack.run(setup, "/SP-", *flags)
    try:
        if not shortcut.is_file() or windows_registration() != pack.VERSION:
            raise RuntimeError("Missing Start menu shortcut or wrong installed version")
        result = launch(target / WIN_EXE, target / "resources")
    finally:
        if uninstaller.resolve(strict=True) != uninstaller:
            raise RuntimeError("Refusing redirected uninstaller")
        pack.run(uninstaller, *flags)
    # Inno can defer deletion of the uninstaller while exiting.
    for _ in range(120):
        if not target.exists() and not shortcut.exists():
            break
        time.sleep(0.25)
    absent(target, shortcut)
    if windows_registration() is not None:
        raise RuntimeError("Uninstall registration still present")
    return result


def macos(image, work):
    parent = Path.home() / "Applications"
    parent.mkdir(exist_ok=True)
    app = parent / (pack.TITLE + ".app")
    absent(app, Path("/Applications") / app.name)
    if app.resolve() != app:
        raise RuntimeError("Refusing redirected Applications folder")
    mount = work / "mounted"
    mount.mkdir()
    pack.run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, image)
    try:
        pack.run("ditto", mount / app.name, app)
    finally:
        pack.run("hdiutil", "detach", mount)
    # Launch only the installed copy, after ejecting the image.
    try:
        pack.run("codesign", "--verify", "--deep", "--strict", app)
        info = plistlib.loads((app / "Contents/Info.plist").read_bytes())
        if info["CFBundleIdentifier"] != APP_ID or info["CFBundleShortVersionString"] != pack.VERSION:
            raise ValueError("Wrong installed macOS bundle")
        result = launch(app / "Contents/MacOS/Electron", app / "Contents/Resources")
    finally:
        if app.resolve(strict=True) != app:
            raise RuntimeError("Refusing redirected installed bundle")
        shutil.rmtree(app)
    absent(app)
    return result


def deb_status():
    status = subprocess.run(["dpkg-query", "--show", "--showformat=${Status} ${Version} ${Architecture}", pack.SLUG],
                            capture_output=True, text=True, timeout=30)
    if status.returncode == 1 and not status.stdout:
        return None
    status.check_returncode()
    return status.stdout.strip()


def linux(deb):
    target = Path("/opt") / pack.SLUG
    shortcut = Path("/usr/share/applications") / (pack.SLUG + ".desktop")
    icon = Path("/usr/share/icons/hicolor/scalable/apps") / (pack.SLUG + ".svg")
    absent(target, shortcut, icon)
    if os.geteuid() == 0 or deb_status() is not None:
        raise RuntimeError("Expected a non-root runner with no Studio registration")
    for field, expected in (("Package", pack.SLUG), ("Version", pack.VERSION), ("Architecture", "amd64")):
        value = subprocess.check_output(["dpkg-deb", "--field", deb, field], text=True, timeout=30)
        if value.strip() != expected:
            raise ValueError(f"Unexpected DEB {field}")
    try:
        pack.run("sudo", "-n", "dpkg", "--install", deb)
        exe = target / pack.SLUG
        if (deb_status() != f"install ok installed {pack.VERSION} amd64"
                or f"Exec={exe}" not in shortcut.read_text(encoding="utf-8").splitlines()
                or not icon.is_file()):
            raise RuntimeError("Incomplete DEB installation or launcher")
        result = launch(exe, target / "resources")
    finally:
        if deb_status() is not None:
            pack.run("sudo", "-n", "dpkg", "--purge", pack.SLUG)
    absent(target, shortcut, icon)
    if deb_status() is not None:
        raise RuntimeError("DEB registration still present")
    return result


def portable(archive, work):
    with TemporaryDirectory(prefix="Studio portable ", dir=work) as folder:
        extracted = Path(folder)
        if archive.suffix == ".zip":
            with ZipFile(archive) as package:
                package.extractall(extracted)
            app = extracted / archive.stem
            executable = app / WIN_EXE
        else:
            with tarfile.open(archive) as package:
                package.extractall(extracted, filter="data")
            app = extracted / archive.name.removesuffix(".tar.gz")
            executable = app / pack.SLUG
        result = launch(executable, app / "resources")
    absent(extracted)
    return result


def main():
    runner = check_runner(os.environ)
    absent(RECEIPT, pack.BUILD)
    if pack.VERSION != release.VERSION:
        raise RuntimeError("Package versions do not agree")
    names = release.native_files()[runner]
    digests = inventory(PACKAGE_DIR, names)
    pack.BUILD.mkdir()
    launches = {}
    with TemporaryDirectory(dir=pack.BUILD) as folder:
        work = Path(folder)
        # Check a separately saved Project MIDI file across each install/remove cycle.
        project = work / "Prism Circuit.mid"
        shutil.copyfile(pack.ROOT / "docs/Prism-Circuit.mid", project)
        digest = pack.checksum(project)
        for name in names:
            print("Checking installation and removal", name, flush=True)
            package = PACKAGE_DIR / name
            if name.endswith(".exe"):
                result = windows(package)
            elif name.endswith(".dmg"):
                result = macos(package, work)
            elif name.endswith(".deb"):
                result = linux(package)
            else:
                result = portable(package, work)
            if pack.checksum(project) != digest or pack.checksum(package) != digests[name]:
                raise ValueError("Saved project or package changed during installation test")
            launches[name] = result
            print("Verified removal and external project", name, flush=True)
    report = dict(format="studio-install/1", version=pack.VERSION, runner=runner,
                  commit=os.environ["GITHUB_SHA"], digests=digests, launches=launches,
                  removed=True, projectPreserved=True)
    with RECEIPT.open("x", encoding="utf-8") as handle:
        json.dump(report, handle, indent=2)
    print(json.dumps(report, separators=(",", ":")), flush=True)


if __name__ == "__main__":
    main()
