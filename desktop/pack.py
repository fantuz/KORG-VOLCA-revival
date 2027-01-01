"""Assemble and smoke-test one native build on the matching Python 3.12 runner."""

from hashlib import file_digest
import json
import os
from pathlib import Path
import platform
import plistlib
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import zipfile


ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "build" / "desktop"
VERSION = "2.51.0"
TITLE = "Volca Revival Studio"
SLUG = "volca-revival-studio"
STEM = f"Volca-Revival-Studio-{VERSION}"
ELECTRON = "45.7.0"
CHECKSUMS = {
    "darwin-arm64": "6ccded869a1211225ae94258a0988429fe02aedbdafd979e09fb91c9445a01b3",
    "darwin-x64": "1c1610dd4f2176690ad8b89a4db62f1beef155c05db372bd5c5c4493f5bc3091",
    "linux-x64": "12d485d751fd7b301898d7186704f8826e639d9d246be12edc7f3bb0090e768d",
    "win32-x64": "911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82",
}


def run(*args, timeout=600):
    print("+", *args, flush=True)
    subprocess.run(args, check=True, timeout=timeout)


def checksum(path):
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def download(work, target):
    name = f"electron-v{ELECTRON}-{target}.zip"
    url = f"https://github.com/electron/electron/releases/download/v{ELECTRON}/{name}"
    archive = work / name
    run("curl.exe" if sys.platform == "win32" else "curl",
        "--fail", "--location", "--proto", "=https", "--retry", "3",
        "--silent", "--show-error", "--output", archive, url)
    if checksum(archive) != CHECKSUMS[target]:
        raise ValueError(f"Unverified Electron runtime for {target}")
    return archive


def install_app(resources, runtime):
    # The release contains only the bundled public page and local entry point.
    app = resources / "app"
    app.mkdir()
    for path in (ROOT / "desktop/main.cjs", ROOT / "desktop/solo_wake.cjs", ROOT / "desktop/package.json",
                 ROOT / "studio.html", ROOT / "docs/monotribe.html", ROOT / "docs/solo.html", ROOT / "docs/bass.html", ROOT / "docs/keys-solo.html", ROOT / "docs/beats.html", ROOT / "docs/kick-solo.html", ROOT / "docs/nubass.html", ROOT / "docs/drum.html", ROOT / "docs/fm-solo.html", ROOT / "LICENSE", ROOT / "NOTICE.md"):
        shutil.copyfile(path, app / path.name)
    shutil.copyfile(runtime / "LICENSE", resources / "ELECTRON-LICENSE.txt")
    shutil.copyfile(runtime / "LICENSES.chromium.html", resources / "LICENSES.chromium.html")


def smoke(executable, *, install_only=False, legacy_live=False, show=False):
    # GUI executables can exit without printing anything on Windows. Require
    # a fresh receipt written only after the renderer has completed every test.
    with tempfile.TemporaryDirectory(dir=BUILD) as folder:
        path = Path(folder) / "receipt.json"
        print("Testing", executable, flush=True)
        long_mode = os.environ.get("STUDIO_LONG_MODE") if sys.platform == "darwin" and not install_only else None
        subprocess.run([executable, "--studio-smoke"], timeout=720 if long_mode and os.environ.get("STUDIO_BUFFER_CONTROL") else 480 if long_mode or show else 300, check=True,
                       env={**os.environ, "STUDIO_SMOKE_RECEIPT": str(path),
                            "STUDIO_SHOW_CHECK": "1" if show else "0",
                            "STUDIO_INSTALL_CHECK": "1" if install_only else "0"})
        result = json.loads(path.read_text(encoding="utf-8"))
        for sample in result.pop("liveWindows", []):
            print(json.dumps({"format": "live-window/1", "browser": "electron", **sample}, separators=(",", ":")), flush=True)
        if "keysWake" in result:
            print(json.dumps({"format": "keys-wake/1", **result.pop("keysWake")}, separators=(",", ":")), flush=True)
        if show:
            observation = result.pop("show")
            print(json.dumps(observation, separators=(",", ":")), flush=True)
            if (observation.get("format") != "studio-show/1" or observation.get("ordered") is not True
                    or len(observation.get("markers", [])) != 144 or observation.get("controllers") != 297
                    or observation.get("sets") != 3 or observation.get("boundaryEdits") != 99
                    or observation.get("pauses") != 2):
                raise ValueError("Incomplete set-list rehearsal")
        if long_mode:
            if os.environ.get("STUDIO_SHORT_PAIR") == "1":
                pair = result.pop("shortPair")
                print("Studio short pair", json.dumps(pair, separators=(",", ":")), flush=True)
                if len(pair) != 2:
                    raise ValueError("Expected two short Mac probes")
                for hint, sample in zip(("playback", "interactive"), pair):
                    if (sample.get("mode") != long_mode or sample.get("buffer") != hint
                            or sample.get("format") != "studio-rehearsal/1" or sample.get("cycles") != 1
                            or sample.get("voices") != 688 or len(sample.get("clocks", [])) != 1):
                        raise ValueError("Incomplete short Mac probe")
            if os.environ.get("STUDIO_INTEL_REPEAT") == "1":
                repeat = result.pop("intelRepeat")
                print("Studio Intel repeat", json.dumps(repeat, separators=(",", ":")), flush=True)
                if (repeat.get("mode") != long_mode or repeat.get("format") != "studio-rehearsal/1"
                        or repeat.get("buffer") != "interactive" or repeat.get("voices") != 5504
                        or len(repeat.get("clocks", [])) != 8):
                    raise ValueError("Incomplete Intel repeat")
            if os.environ.get("STUDIO_BUFFER_CONTROL") in ("before", "after"):
                control = result.pop("bufferRehearsal")
                print("Studio playback buffer", json.dumps(control, separators=(",", ":")), flush=True)
                if (control.get("mode") != long_mode or control.get("format") != "studio-rehearsal/1"
                        or control.get("buffer") != "playback" or control.get("voices") != 5504 or len(control.get("clocks", [])) != 8):
                    raise ValueError("Incomplete Playback buffer check")
            rehearsal = result.pop("longRehearsal")
            print("Studio desktop rehearsal", json.dumps(rehearsal, separators=(",", ":")), flush=True)
            if rehearsal.get("mode") != long_mode or rehearsal.get("status") not in ("ok", "incomplete", "unavailable"):
                raise ValueError("Unexpected desktop rehearsal")
            if rehearsal["status"] != "unavailable" and (rehearsal.get("format") != "studio-rehearsal/1"
                    or rehearsal.get("workload") != "dense" or rehearsal.get("voices") != 5504
                    or len(rehearsal.get("clocks", [])) != 8):
                raise ValueError("Missing desktop rehearsal measurements")
        trials = result.pop("trials")
        if result.get("restoreTrials") != 13 or result.get("fmReferences") != 16 or result.get("rollbacks") != 10:
            raise ValueError("Incomplete virtual restore or FM comparison receipt")
        if result.get("interruptionVerified") is not True:
            raise ValueError("Missing persistent recovery rehearsal")
        intel_mac = sys.platform == "darwin" and platform.machine().lower() == "x86_64"
        expected = 0 if install_only else (12 if intel_mac else 9)
        if not isinstance(trials, list) or len(trials) != expected or result["routes"] != 2 or result["scanned"] != 23:
            raise ValueError("Incomplete routing or timing receipt")
        for index, trial in enumerate(trials, 1):
            if trial.get("format") != "studio-timing/1":
                raise ValueError("Unexpected timing probe")
            sustained = index >= 9
            dense = index > 4
            if trial.get("workload") != ("sustained" if sustained else "dense" if dense else "reference"):
                raise ValueError("Missing workload label")
            alternate = ("stage", 100) if 6 < index < 9 else ("live", 44 if dense and not legacy_live else 24)
            if trial["first"] != ("balanced" if index % 2 else alternate[0]):
                raise ValueError("Incorrect order of timing comparisons")
            for mode, lead in (alternate, ("balanced", 128 if dense else 35)):
                sample = trial[mode]
                if sample["status"] == "ok" and (sample["leadMs"] != lead
                        or sample["voices"] != (20 if sustained else 6) + (sample["loadVoices"] if dense else 0)
                        or (sustained and (sample["steps"] != 56 or sample["loadVoices"] != 668))
                        or (dense and (sample["loadVoices"] <= 0 or sample["loadPeak"] <= 0))
                        or sample["minMarginMs"] is None):
                    raise ValueError("Unexpected first start or missing voice measurements")
            report = dict(browser="electron", version=result["runtime"], engine=result["chromium"],
                          platform=result["platform"], arch=result["arch"], run=index-8 if sustained else (index-1) % 2 + 1 if dense else index, **trial)
            print(json.dumps(report, separators=(",", ":")), flush=True)
        if (result["parts"] != 23 or result["bars"] != 4 or result["midi"] <= 0 or result["wav"] <= 44
                or result["loop"] != 32 or result["stems"] < 3000000 or result["sequence"] <= 0
                or result["rehearsal"] != 26460 or result["cues"] != 4 or result["pitch"] != "C3"
                or result["halfSpeed"] != 52920 or result["csvRows"] != 3 or result["profiles"] != 13
                or result["songs"] != 3 or result["runtime"] != ELECTRON or result["platform"] != sys.platform
                or result["arch"] != ("arm64" if platform.machine().lower() == "arm64" else "x64")):
            raise ValueError(f"Unexpected Studio receipt {result}")
        print("Verified launch", result, flush=True)
        return result


def windows(work, archive):
    base = STEM + "-windows-x64"
    app = work / base
    exe = "VolcaRevivalStudio.exe"
    with zipfile.ZipFile(archive) as source:
        source.extractall(app)
    (app / "electron.exe").rename(app / exe)
    if (app / "electron_wer.dll").exists():
        (app / "electron_wer.dll").rename(app / "VolcaRevivalStudio_wer.dll")
    install_app(app / "resources", app)
    portable = Path(shutil.make_archive(str(app), "zip", root_dir=work, base_dir=base))
    with zipfile.ZipFile(portable) as package:
        package.extractall(work / "check")
    smoke(work / "check" / base / exe, show=True)

    # Per-user install only. Smoke the very same program tree from the ZIP.
    installer = work / "studio.iss"
    installer.write_text(rf"""[Setup]
AppId=org.fantuz.volca-revival-studio
AppName={TITLE}
AppVersion={VERSION}
DefaultDirName={{localappdata}}\Programs\{TITLE}
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={{app}}\{exe}
OutputDir=.
OutputBaseFilename={base}-setup
Compression=lzma2/fast
SolidCompression=yes
[Files]
Source: "{base}\*"; DestDir: "{{app}}"; Flags: ignoreversion recursesubdirs createallsubdirs; BeforeInstall: StudioBeginFile; AfterInstall: StudioEndFile
[Icons]
Name: "{{autoprograms}}\{TITLE}"; Filename: "{{app}}\{exe}"
#include "{ROOT / 'desktop/install_guard.iss'}"
""", encoding="utf-8-sig")
    compiler = shutil.which("ISCC.exe")
    if not compiler:
        compiler = Path(os.environ["ProgramFiles(x86)"]) / "Inno Setup 6/ISCC.exe"
    run(compiler, "/Qp", installer)
    setup = work / (base + "-setup.exe")
    if os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted":
        # Exercise a per-user install on this disposable runner only.
        target = work / "installed"
        flags = ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART"]
        run(setup, *flags, "/NOICONS", f"/DIR={target}")
        smoke(target / exe)
        run(target / "unins000.exe", *flags)
        if (target / exe).exists():
            raise ValueError("Setup did not remove the installed program")
    return portable, setup


def macos(work, archive, arch):
    runtime = work / "electron"
    run("ditto", "-x", "-k", archive, runtime)
    image = work / "image"
    image.mkdir()
    app = image / (TITLE + ".app")
    (runtime / "Electron.app").rename(app)
    install_app(app / "Contents/Resources", runtime)
    # Sign inside out. The runtime contains standalone libraries and helpers
    # within versioned frameworks, which the outer app signature cannot seal.
    frameworks = app / "Contents/Frameworks"
    def sign(path):
        run("codesign", "--force", "--sign", "-", "--timestamp=none", path)
    for item in sorted(frameworks.rglob("*"), key=lambda p: -len(p.parts)):
        if item.is_symlink():
            continue
        if item.is_file() and (item.parent.name in {"Helpers", "Libraries"} or item.name == "ShipIt"):
            # Include app_shim_loader and other Mach-O helpers without a suffix.
            with item.open("rb") as stream:
                magic = stream.read(4).hex()
            if magic in {"cffaedfe", "feedfacf", "cafebabe", "cafebabf"}:
                sign(item)
        elif item.suffix == ".framework":
            sign(item)
    # Keep Electron's helper executable paths and framework symlinks intact.
    for bundle in [*sorted(frameworks.glob("*.app")), app]:
        path = bundle / "Contents/Info.plist"
        info = plistlib.loads(path.read_bytes())
        suffix = bundle.stem.removeprefix("Electron") if bundle != app else ""
        info["CFBundleName"] = info["CFBundleDisplayName"] = TITLE + suffix
        info["CFBundleIdentifier"] = "org.fantuz." + SLUG + suffix.lower().replace(
            " ", ".").replace("(", "").replace(")", "")
        info["CFBundleVersion"] = info["CFBundleShortVersionString"] = VERSION.split("-")[0]
        path.write_bytes(plistlib.dumps(info))
        sign(bundle)
    # Ad hoc signatures provide local integrity only. No Apple signing identity.
    run("codesign", "--verify", "--deep", "--strict", app)
    (image / "Applications").symlink_to("/Applications", target_is_directory=True)
    dmg = work / f"{STEM}-macos-{arch}.dmg"
    # Spotlight may briefly hold the temporary volume during hdiutil create.
    # Leave any partial attempt in its private build directory.
    for attempt in range(4):
        candidate = work / f"candidate-{attempt}.dmg"
        try:
            run("hdiutil", "create", "-volname", TITLE, "-srcfolder", image, "-format", "UDZO", candidate)
        except subprocess.CalledProcessError:
            if attempt == 3:
                raise
            time.sleep(4 * (attempt + 1))
        else:
            candidate.rename(dmg)
            break
    mount = work / "mounted"
    mount.mkdir()
    run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, dmg)
    try:
        run("codesign", "--verify", "--deep", "--strict", mount / app.name)
        smoke(mount / app.name / "Contents/MacOS/Electron")
    finally:
        run("hdiutil", "detach", mount)
    return (dmg,)


def linux(work, archive):
    # unzip preserves the permissions and symlinks from the verified runtime.
    base = STEM + "-linux-amd64"
    app = work / base
    run("unzip", "-q", archive, "-d", app)
    (app / "electron").rename(app / SLUG)
    install_app(app / "resources", app)
    portable = work / (base + ".tar.gz")
    with tarfile.open(portable, "w:gz", compresslevel=6) as package:
        package.add(app, arcname=base)
    with tarfile.open(portable) as package:
        package.extractall(work / "check", filter="data")
    smoke(work / "check" / base / SLUG, show=True)

    tree = work / "package"
    (tree / "opt").mkdir(parents=True)
    app.rename(tree / "opt" / SLUG)
    entries = {
        "DEBIAN/control": f"""Package: {SLUG}
Version: {VERSION.replace("-", "~", 1)}
Architecture: amd64
Section: sound
Priority: optional
Maintainer: Volca Revival contributors <fantuz@users.noreply.github.com>
Depends: libasound2, libatk-bridge2.0-0, libatk1.0-0, libatspi2.0-0, libc6, libcairo2,
 libcups2, libdbus-1-3, libdrm2, libexpat1, libgbm1, libglib2.0-0, libgtk-3-0,
 libnspr4, libnss3, libpango-1.0-0, libx11-6, libxcb1, libxcomposite1,
 libxdamage1, libxext6, libxfixes3, libxkbcommon0, libxrandr2, libxss1
Description: Offline sequencer and mixer for Volca Revival
""",
        f"usr/share/applications/{SLUG}.desktop": f"""[Desktop Entry]
Type=Application
Name={TITLE}
Exec=/opt/{SLUG}/{SLUG}
Icon={SLUG}
Categories=AudioVideo;Audio;Sequencer;
Terminal=false
""",
        f"usr/share/icons/hicolor/scalable/apps/{SLUG}.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="14" fill="#191c22"/>
<path d="M14 18v28M26 10v44M38 22v20M50 14v36" stroke="#ff986b" stroke-width="7"/>
</svg>
""",
    }
    for name, content in entries.items():
        path = tree / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    deb = work / f"{SLUG}_{VERSION}_amd64.deb"
    run("dpkg-deb", "--root-owner-group", "-Zgzip", "-z6", "--build", tree, deb)
    run("dpkg-deb", "--extract", deb, work / "deb-check")
    smoke(work / "deb-check/opt" / SLUG / SLUG)
    return portable, deb


def main():
    package = json.loads((ROOT / "desktop/package.json").read_text(encoding="utf-8"))
    if package["version"] != VERSION or package["main"] != "main.cjs":
        raise ValueError("Unexpected Studio desktop metadata")
    machine = platform.machine().lower()
    arch = {"amd64": "x64", "x86_64": "x64", "arm64": "arm64"}.get(machine)
    target = f"{sys.platform}-{arch}"
    if target not in CHECKSUMS:
        raise ValueError(f"Unsupported host {sys.platform} {machine}")
    dist = BUILD / "dist"
    if dist.resolve() != dist:
        raise ValueError("Refusing a redirected build directory")
    dist.mkdir(parents=True, exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix=target + "-", dir=BUILD))
    archive = download(work, target)
    if sys.platform == "darwin":
        outputs = macos(work, archive, arch)
    elif sys.platform == "win32":
        outputs = windows(work, archive)
    else:
        outputs = linux(work, archive)
    for output in outputs:
        if not output.stat().st_size or (dist / output.name).exists():
            raise FileExistsError(f"Empty or conflicting output {output.name}")
    for output in outputs:
        path = output.rename(dist / output.name)
        print(checksum(path), path.name)


if __name__ == "__main__":
    main()
