"""Install the same-run packages on a separate, disposable GitHub-hosted machine."""

from contextlib import contextmanager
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

from . import guard, pack, release, upgrade
from .progress import event, phase, recording

APP_ID = "org.fantuz." + pack.SLUG
WIN_EXE = "VolcaRevivalStudio.exe"
PACKAGE_DIR = pack.ROOT / "build/install/desktop/dist"
RECEIPT = pack.ROOT / "build/install-receipt.json"


@contextmanager
def scratch(area, parent, prefix=None):
    temp = TemporaryDirectory(dir=parent, prefix=prefix)
    try:
        yield Path(temp.name)
    finally:
        with phase("cleanup", 60, area=area):
            temp.cleanup()


def approved_event(env):
    """Explicit main dispatch or the opt-in full Studio merge in this repository."""
    if env.get("GITHUB_EVENT_NAME") == "workflow_dispatch":
        return True
    if (env.get("GITHUB_EVENT_NAME") != "push" or env.get("GITHUB_REF") != "refs/heads/main"
            or env.get("GITHUB_REPOSITORY", "").lower() != "fantuz/korg-volca-revival"
            or not re.fullmatch("[0-9a-f]{40}", env.get("GITHUB_SHA", ""))):
        return False
    try:
        payload = json.loads(Path(env["GITHUB_EVENT_PATH"]).read_bytes())
        head = payload["head_commit"]
        return (payload["ref"] == env["GITHUB_REF"] and head["id"] == env["GITHUB_SHA"]
                and "[studio-full]" in head["message"].split("\n", 1)[0])
    except (OSError, KeyError, TypeError, ValueError, AttributeError):
        return False


def check_runner(env):
    required = {
        "GITHUB_ACTIONS": "true", "RUNNER_ENVIRONMENT": "github-hosted",
        "GITHUB_REF": "refs/heads/main",
        "STUDIO_INSTALL_CHECK": "1",
    }
    if (not approved_event(env) or any(env.get(k) != v for k, v in required.items())
            or not re.fullmatch("[0-9a-f]{40}", env.get("GITHUB_SHA", ""))):
        raise RuntimeError("Install tests require an approved main-branch event on a fresh GitHub-hosted runner")
    runner = f"{env.get('RUNNER_OS')}-{env.get('RUNNER_ARCH')}"
    host = {"linux": "Linux", "win32": "Windows", "darwin": "macOS"}.get(sys.platform)
    arch = {"amd64": "X64", "x86_64": "X64", "arm64": "ARM64"}.get(platform.machine().lower())
    if runner != f"{host}-{arch}" or runner not in release.native_files():
        raise RuntimeError(f"Unexpected install host {runner}")
    return runner


def running_copy(exe):
    """Count only the hosted test installation. Do not log process names, paths or IDs."""
    if sys.platform != "win32" or check_runner(os.environ) != upgrade.WINDOWS:
        raise RuntimeError("Hosted Windows fixture only")
    command = ("@(Get-Process -Name VolcaRevivalStudio -ErrorAction SilentlyContinue | "
               "Where-Object { $_.Path -eq $env:STUDIO_OBSERVED_EXE }).Count")
    result = subprocess.run(["pwsh", "-NoProfile", "-NonInteractive", "-Command", command],
                            env={**os.environ, "STUDIO_OBSERVED_EXE": str(exe)},
                            capture_output=True, text=True, timeout=8, check=True)
    return int(result.stdout.strip())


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


def versions(package, trial):
    if not trial:
        yield package, pack.VERSION
        return
    # In-place install, rollback and retry. Recheck each source immediately
    # before using it, including the previously installed release.
    for _ in range(2):
        for source, version in ((trial.old, upgrade.PREVIOUS), (package, pack.VERSION)):
            if pack.checksum(source) != trial.packages[source]:
                raise ValueError("Upgrade package changed before installation")
            yield source, version


def launch(executable, resources, version, trial):
    if trial and version == upgrade.PREVIOUS:
        return trial.visit(executable, resources, version)
    # A different version could launch successfully too. Match the release inputs.
    for src in ("studio.html", "docs/monotribe.html", "docs/solo.html", "docs/bass.html", "docs/keys-solo.html", "docs/beats.html", "docs/kick-solo.html", "docs/nubass.html", "docs/drum.html", "docs/fm-solo.html", "desktop/solo_wake.cjs", "desktop/main.cjs", "desktop/package.json", "LICENSE", "NOTICE.md"):
        file = resources / "app" / Path(src).name
        if file.is_symlink() or pack.checksum(file) != pack.checksum(pack.ROOT / src):
            raise ValueError(f"Installed {src} differs from checkout")
    if trial:
        return trial.visit(executable, resources, version)
    with phase("clean-launch", version=version):
        return pack.smoke(executable, install_only=True)


def windows_registration(field="DisplayVersion"):
    import winreg

    name = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\" + APP_ID + "_is1"
    try:
        key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, name)
    except FileNotFoundError:
        return None
    with key:
        return winreg.QueryValueEx(key, field)[0]


class WindowsInstall:
    """Forward and rollback visits all use the same per-user installation."""

    flags = ("/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART")

    def __init__(self):
        self.target = Path(os.environ["LOCALAPPDATA"]) / "Programs" / pack.TITLE
        self.shortcut = Path(os.environ["APPDATA"]) / "Microsoft/Windows/Start Menu/Programs" / (pack.TITLE + ".lnk")
        self.executable = self.target / WIN_EXE
        self.resources = self.target / "resources"

    def unused(self):
        absent(self.target, self.shortcut)
        if windows_registration() is not None or self.target.resolve() != self.target:
            raise RuntimeError("Expected an unused per-user install path and registration")

    def verify(self, version):
        if (not self.shortcut.is_file() or self.shortcut.resolve(strict=True) != self.shortcut
                or windows_registration() != version
                or not self.executable.is_file() or self.executable.resolve(strict=True) != self.executable):
            raise RuntimeError("Missing or unexpected installed version, app or shortcut")
        app = self.resources / "app"
        editor = app / "studio.html"
        metadata = app / "package.json"
        expected = upgrade.EDITOR_SHA if version == upgrade.PREVIOUS else pack.checksum(pack.ROOT / "studio.html")
        if (editor.resolve(strict=True) != editor or metadata.resolve(strict=True) != metadata
                or json.loads(metadata.read_bytes())["version"] != version or pack.checksum(editor) != expected):
            raise ValueError("Installed Studio changed between Windows steps")

    def invoke(self, package, log, timeout):
        # Inno's native log can contain local paths. Do not echo the command,
        # include it in the exception or attach the file to an artifact.
        try:
            subprocess.run([package, "/SP-", *self.flags, "/LOG=" + str(log)], check=True, timeout=timeout)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
            exc.cmd = package.name
            raise

    def probe_paths(self):
        # Derive the target locally. Never use a path read from the native log.
        return {"executable": self.executable, "editor": self.resources / "app/studio.html",
                "metadata": self.resources / "app/package.json"}

    def recheck(self, package, role):
        observation = guard.observe(self.probe_paths()[role], role)
        event("setup-recheck", observation["result"], package=package.name, **observation)
        return observation

    def setup(self, package, version, *, busy=False):
        """Retain typed diagnostics even when Setup refuses an ordinary retry."""
        failed = None
        with TemporaryDirectory() as folder:
            log = Path(folder) / "setup.log"
            try:
                self.invoke(package, log, 60 if busy else 120)
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
                failed = exc
            try:
                raw = log.read_bytes()
            except OSError:
                raw = b""
            # Starting with 2.16, both the prior and current installers can
            # extend an uninterrupted sequence of sharing violations.
            rows = guard.parse(raw)
            final = guard.parse(raw, final=True)
            placed = guard.placements(raw)
            marker = guard.BUSY in guard.decode(raw)
        transition = getattr(self, "transition", None)
        if transition:
            self.transition = None
            exe = [r for r in rows if r["fileRole"] == "executable"]
            match = exe[0] if len(exe) == 1 else None
            event("setup-transition", match["decision"] if match else "unknown", **transition,
                  codes=match["codes"] if match else [],
                  exitCode=failed.returncode if isinstance(failed, subprocess.CalledProcessError)
                  else None if failed else 0)
        for row in rows:
            event("setup-probe", row["decision"], package=package.name, **row)
        for row in final:
            event("setup-final", row["decision"], package=package.name, **row)
        for role, state in placed.items():
            event("setup-placement", state, package=package.name, fileRole=role)
        if not rows:
            # Older packages had a generic refusal marker only. Neither an
            # exit code nor a partial or unparseable log identifies a lock.
            prior = version == upgrade.PREVIOUS
            result = "legacy-refusal" if prior and marker else "unconfirmed"
            if failed or not prior:
                event("setup-probe", result, package=package.name)
        if busy:
            if not failed:
                raise ValueError("Setup unexpectedly accepted a busy destination")
            if not isinstance(failed, subprocess.CalledProcessError) or failed.returncode != 7:
                raise failed
            if placed or final or not marker or rows != [guard.decision("executable", "refused", [32] * guard.SHARING_ATTEMPTS)]:
                raise ValueError("Installer refusal did not identify the busy destination")
            return rows[0]
        if failed:
            # Observe only a confirmed refusal. A later successful read must
            # never convert this failed visit to a pass or re-run Setup.
            last = final or rows
            if (isinstance(failed, subprocess.CalledProcessError) and (final or failed.returncode == 7)
                    and marker and last and last[-1]["decision"] == "refused"
                    and last[-1]["reason"] in ("sharing", "lock")):
                self.recheck(package, last[-1]["fileRole"])
            elif guard.confirmed(rows, final) and "interrupted" in placed.values():
                # An incomplete copy alone does not prove a sharing violation.
                self.recheck(package, next(k for k, v in placed.items() if v == "interrupted"))
            raise failed
        if version == pack.VERSION and (marker or not guard.confirmed(rows, final)):
            raise ValueError("Missing Windows Setup preflight evidence")
        if version == pack.VERSION and placed != dict.fromkeys(guard.ROLES, "complete"):
            raise ValueError("Missing Windows Setup replacement evidence")

    def install(self, package, version):
        with phase("setup", package=package.name):
            self.setup(package, version)
            self.verify(version)

    def remove(self, setup):
        uninstaller = self.target / "unins000.exe"
        if uninstaller.resolve(strict=True) != uninstaller:
            raise RuntimeError("Refusing redirected uninstaller")
        with phase("uninstall", package=setup.name):
            pack.run(uninstaller, *self.flags, timeout=90)
        # Inno can defer deletion of the uninstaller while exiting.
        with phase("cleanup", 35, area="registration"):
            for _ in range(120):
                if not self.target.exists() and not self.shortcut.exists():
                    break
                time.sleep(0.25)
            self.unused()


def windows(setup, trial=None):
    app = WindowsInstall()
    app.unused()
    installed = False
    try:
        for package, version in versions(setup, trial):
            app.install(package, version)
            installed = True
            result = launch(app.executable, app.resources, version, trial)
    finally:
        if installed:
            app.remove(setup)
    return result


def portable_conflict(folder):
    """Do not rely on a portable directory rename to detect a busy child."""
    for role, name in zip(guard.ROLES, (WIN_EXE, "resources/app/studio.html", "resources/app/package.json"),
                          strict=True):
        path = folder / name
        if path.resolve(strict=True) != path or not path.is_file():
            raise RuntimeError("Refusing redirected portable file")
        code = guard.exclusive_error(path)
        if code:
            return role, code
    return None


def require_portable(folder, action):
    """A new conflict after acceptance cancels this visit without restarting the wait."""
    conflict = portable_conflict(folder)
    if conflict:
        role, code = conflict
        event("portable-final", "refused", action=action, fileRole=role, winerror=code)
        raise PermissionError(f"Portable {role} unavailable before {action}, Windows error {code}")
    event("portable-final", "ready", action=action)


def check_placement(folder, action):
    """Probe after the rename call. A directory error alone cannot identify a file."""
    conflict = portable_conflict(folder)
    if conflict:
        role, code = conflict
        event("portable-placement", "refused", action=action, fileRole=role, winerror=code)
        raise PermissionError(f"Portable {role} unavailable at {action}, Windows error {code}") from None
    event("portable-placement", "ready", action=action)


def rename_folder(source, target, *, check_portable=False, retired_portable=None):
    # Windows can retain a handle after the last Electron window closes.
    # Never merge trees, modify permissions or retry unrelated errors.
    for attempt in range(41):
        absent(target)
        if source.resolve(strict=True) != source or target.resolve() != target:
            raise RuntimeError("Refusing redirected installation")
        if check_portable:
            locked = portable_conflict(source)
            if locked:
                role, code = locked
                blocked = code not in (32, 33) or attempt == 40
                event("portable-probe", "refused" if blocked else "waiting", fileRole=role,
                      winerror=code, attempt=attempt + 1)
                if blocked:
                    raise PermissionError(f"Portable {role} unavailable, Windows error {code}")
                time.sleep(0.25)
                continue
            event("portable-probe", "ready", attempt=attempt + 1)
            require_portable(source, "retire")
        if retired_portable is not None:
            # A directory rename can succeed with a child still open. Repeat
            # both checks on each promotion attempt, including rename retries.
            require_portable(retired_portable, "retired")
            require_portable(source, "promote")
            candidate = source.stat()
        try:
            source.rename(target)
        except PermissionError as exc:
            if retired_portable is not None:
                # The final read released its handle. Check the actual source
                # again on refusal, before any retry can hide a short conflict.
                check_placement(source, "blocked")
            if attempt == 40 or getattr(exc, "winerror", None) not in (5, 32, 33):
                raise
            if not attempt:
                event("rename", "waiting", winerror=exc.winerror, limitSeconds=10)
            time.sleep(0.25)
            continue
        if retired_portable is not None:
            # A Windows directory may move with an open child. If the candidate
            # is still ours, undo only that rename before restoring the old tree.
            try:
                check_placement(target, "promoted")
            except (OSError, RuntimeError):
                if (not os.path.lexists(source) and target.resolve(strict=True) == target
                        and os.path.samestat(candidate, target.stat())):
                    target.rename(source)
                raise
        return


def replace_folder(source, target, replacing, *, check_portable=False):
    # The old installation has already exited. Never merge two runtime trees.
    if replacing:
        if target.resolve(strict=True) != target:
            raise RuntimeError("Refusing redirected installation")
        # Keep each retired portable tree separate until its owning
        # temporary directory is removed. The same name is installed twice.
        retired = source.parent / f"previous-{replacing}"
        with phase("rename", 15, action="retire"):
            rename_folder(target, retired, check_portable=check_portable)
    try:
        with phase("rename", 15, action="promote"):
            rename_folder(source, target, retired_portable=retired if check_portable and replacing else None)
    except (OSError, RuntimeError):
        if replacing:
            if os.path.lexists(target):
                event("rename", "occupied", action="restore")
                if check_portable:
                    # Do not launch into a destination that another writer took.
                    # The retired folder and the candidate remain separate.
                    event("portable-placement", "preserved", action="retired")
                    raise FileExistsError("Portable destination occupied. Retired installation retained.") from None
            else:
                with phase("rename", 15, action="restore"):
                    rename_folder(retired, target)
        raise


def macos(image, work, trial=None):
    parent = Path.home() / "Applications"
    parent.mkdir(exist_ok=True)
    app = parent / (pack.TITLE + ".app")
    absent(app, Path("/Applications") / app.name)
    if app.resolve() != app:
        raise RuntimeError("Refusing redirected Applications folder")
    try:
        for package, version in versions(image, trial):
            with scratch("bundle", parent) as folder, scratch("mount", work) as mount:
                copy = folder / app.name
                with phase("extract", package=package.name):
                    pack.run("hdiutil", "attach", "-readonly", "-nobrowse", "-mountpoint", mount, package, timeout=60)
                    try:
                        pack.run("ditto", mount / app.name, copy, timeout=90)
                    finally:
                        pack.run("hdiutil", "detach", mount, timeout=45)
                replace_folder(copy, app, trial and trial.step)
            # Launch only the installed copy, after ejecting the image.
            pack.run("codesign", "--verify", "--deep", "--strict", app, timeout=60)
            info = plistlib.loads((app / "Contents/Info.plist").read_bytes())
            if info["CFBundleIdentifier"] != APP_ID or info["CFBundleShortVersionString"] != version:
                raise ValueError("Wrong installed macOS bundle")
            result = launch(app / "Contents/MacOS/Electron", app / "Contents/Resources", version, trial)
    finally:
        if app.exists():
            if app.resolve(strict=True) != app:
                raise RuntimeError("Refusing redirected installed bundle")
            with phase("cleanup", 60, area="installed-bundle"):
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


def linux(deb, trial=None):
    target = Path("/opt") / pack.SLUG
    shortcut = Path("/usr/share/applications") / (pack.SLUG + ".desktop")
    icon = Path("/usr/share/icons/hicolor/scalable/apps") / (pack.SLUG + ".svg")
    absent(target, shortcut, icon)
    if os.geteuid() == 0 or deb_status() is not None:
        raise RuntimeError("Expected a non-root runner with no Studio registration")
    try:
        for package, version in versions(deb, trial):
            for field, expected in (("Package", pack.SLUG), ("Version", version), ("Architecture", "amd64")):
                value = subprocess.check_output(["dpkg-deb", "--field", package, field], text=True, timeout=30)
                if value.strip() != expected:
                    raise ValueError(f"Unexpected DEB {field}")
            with phase("setup", package=package.name):
                pack.run("sudo", "-n", "dpkg", "--install", package, timeout=120)
            exe = target / pack.SLUG
            if (deb_status() != f"install ok installed {version} amd64"
                    or f"Exec={exe}" not in shortcut.read_text(encoding="utf-8").splitlines()
                    or not icon.is_file()):
                raise RuntimeError("Incomplete DEB installation or launcher")
            result = launch(exe, target / "resources", version, trial)
    finally:
        if deb_status() is not None:
            with phase("uninstall", package=deb.name):
                pack.run("sudo", "-n", "dpkg", "--purge", pack.SLUG, timeout=90)
    absent(target, shortcut, icon)
    if deb_status() is not None:
        raise RuntimeError("DEB registration still present")
    return result


def portable(archive, work, trial=None):
    with scratch("portable", work, prefix="Studio portable ") as extracted:
        app = extracted / "Current"
        for source, version in versions(archive, trial):
            if source.suffix == ".zip":
                with phase("extract", 90, package=source.name), ZipFile(source) as package:
                    package.extractall(extracted)
                replace_folder(extracted / source.stem, app, trial and trial.step,
                               check_portable=sys.platform == "win32")
                executable = app / WIN_EXE
            else:
                with phase("extract", 90, package=source.name), tarfile.open(source) as package:
                    package.extractall(extracted, filter="data")
                replace_folder(extracted / source.name.removesuffix(".tar.gz"), app, trial and trial.step)
                executable = app / pack.SLUG
            result = launch(executable, app / "resources", version, trial)
    absent(extracted)
    return result


def install(package, work, trial=None):
    if package.suffix == ".exe":
        return windows(package, trial)
    if package.suffix == ".dmg":
        return macos(package, work, trial)
    if package.suffix == ".deb":
        return linux(package, trial)
    return portable(package, work, trial)


def run_upgrades(runner, work, digests, edition="all"):
    if check_runner(os.environ) != runner:
        raise RuntimeError("Incorrect upgrade runner")
    if tuple(map(int, pack.VERSION.split("."))) <= tuple(map(int, upgrade.PREVIOUS.split("."))):
        raise ValueError("Upgrade tests require a newer release")
    upgrade.fetch_previous(runner, work, edition)
    prior = upgrade.previous_packages(runner)
    results = {}
    for name, digest in digests.items():
        old = work / name.replace(pack.VERSION, upgrade.PREVIOUS)
        package = PACKAGE_DIR / name
        if pack.checksum(old) != prior[old.name] or pack.checksum(package) != digest:
            raise ValueError("Upgrade package changed before installation")
        print("Checking upgrade", old.name, "to", name, flush=True)
        with scratch("profiles", pack.BUILD) as folder:
            trial = upgrade.Upgrade(old, folder, {old: prior[old.name], package: digest})
            with phase("upgrade", package=name):
                result = install(package, work, trial)
            if (pack.checksum(package) != digest or pack.checksum(old) != prior[old.name]
                    or pack.checksum(trial.work / "Performance.mid") != result["project"]):
                raise ValueError("Saved project or package changed during upgrade or removal")
            results[name] = dict(result, fromVersion=upgrade.PREVIOUS, fromSha256=pack.checksum(old),
                                 toSha256=digest, removed=True)
    upgrade.verify(runner, digests, results)
    return results


def main():
    runner = check_runner(os.environ)
    absent(RECEIPT, pack.BUILD)
    if pack.VERSION != release.VERSION:
        raise RuntimeError("Package versions do not agree")
    edition = os.environ.get("STUDIO_INSTALL_EDITION", "all")
    with recording(RECEIPT.with_name("install-progress.jsonl"), runner, os.environ["GITHUB_SHA"], edition):
        check_packages(runner, edition)


def check_packages(runner, edition):
    names = release.native_files()[runner]
    with phase("inventory", 60):
        digests = upgrade.select_packages(runner, inventory(PACKAGE_DIR, names), edition)
    pack.BUILD.mkdir()
    launches = {}
    with scratch("downloads", pack.BUILD) as work:
        # Check a separately saved Project MIDI file across each install/remove cycle.
        project = work / "Prism Circuit.mid"
        shutil.copyfile(pack.ROOT / "docs/Prism-Circuit.mid", project)
        digest = pack.checksum(project)
        for name in digests:
            print("Checking installation and removal", name, flush=True)
            package = PACKAGE_DIR / name
            with phase("clean-install", package=name):
                result = install(package, work)
            if pack.checksum(project) != digest or pack.checksum(package) != digests[name]:
                raise ValueError("Saved project or package changed during installation test")
            launches[name] = result
            print("Verified removal and external project", name, flush=True)
        upgrades = run_upgrades(runner, work, digests, edition)
        if pack.checksum(project) != digest:
            raise ValueError("Saved project changed during upgrade")
    write_receipt(runner, edition, digests, launches, upgrades)


def write_receipt(runner, edition, digests, launches, upgrades, **extra):
    report = dict(format="studio-install/1", version=pack.VERSION, runner=runner,
                  commit=os.environ["GITHUB_SHA"], digests=digests, launches=launches,
                  upgrades=upgrades, removed=True, projectPreserved=True, **extra)
    if edition != "all":
        report["edition"] = edition
    with RECEIPT.open("x", encoding="utf-8") as handle:
        json.dump(report, handle, indent=2)
    print(json.dumps(report, separators=(",", ":")), flush=True)


if __name__ == "__main__":
    main()
