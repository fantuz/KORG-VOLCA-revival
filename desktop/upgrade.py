"""Rehearse an interruption, rollback and retry on disposable installation hosts."""

from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

from . import pack, release
from .progress import phase

PREVIOUS = "2.45.0"
# Pin the published packages. The independent rebuild has different hashes.
HISTORY = pack.ROOT / "workstation/installations-2.45.json"
HISTORY_SHA = "6374f0ba3c50813f1c0144745d3c7effaa6960e617f6a571ca12740b3f2d6a9a"
EDITOR_SHA = "fdd7194852c0c979dc4ee8dfda33acc4d3c67cd0ce9f54b062cda3f157de5d0a"
WINDOWS = "Windows-X64"
EDITIONS = {"setup": "-setup.exe", "portable": ".zip"}
DRIVER = Path(__file__).with_suffix(".cjs")
INTERRUPTED = "after-first-close"
INTERRUPT_EXIT = 75
STAGES = ["seed", "open", "restart", "rollback", "retry", "retry-restart"]
# Chromium can leave process-specific symlinks in an otherwise closed profile.
SESSION_FILES = {"SingletonCookie", "SingletonLock", "SingletonSocket", "DevToolsActivePort", "RunningChromeVersion"}


def select_packages(runner, digests, edition):
    """Select from an already verified, complete inventory."""
    if edition == "all":
        return digests
    if runner != WINDOWS or edition not in EDITIONS:
        raise ValueError("Unexpected installation edition")
    files = {name: value for name, value in digests.items() if name.endswith(EDITIONS[edition])}
    if len(files) != 1:
        raise ValueError("Expected one Windows package per edition")
    return files


def previous_packages(runner):
    if pack.checksum(HISTORY) != HISTORY_SHA:
        raise ValueError("Unexpected prior installation receipts")
    jobs = json.loads(HISTORY.read_bytes())["release"]["jobs"]
    expected = {d.name for d in release.downloads(PREVIOUS) if d.runner == runner}
    # Read both the original combined receipts and the separate Windows jobs.
    packages = {}
    for job in jobs.values():
        if job["runner"] != runner:
            continue
        if job["version"] != PREVIOUS or packages.keys() & job["digests"].keys():
            raise ValueError("Unexpected prior package version or duplicate")
        packages.update(job["digests"])
    if not expected or packages.keys() != expected:
        raise ValueError("Unexpected prior package list")
    return packages


def fetch_previous(runner, work, edition="all"):
    for name, digest in select_packages(runner, previous_packages(runner), edition).items():
        target = work / name
        if target.exists():
            raise FileExistsError(target)
        url = f"{release.REPO}/releases/download/studio-v{PREVIOUS}/{name}"
        with phase("download", package=name):
            pack.run("curl.exe" if sys.platform == "win32" else "curl",
                     "--fail", "--location", "--proto", "=https", "--retry", "2",
                     "--connect-timeout", "15", "--max-time", "90", "--retry-max-time", "90",
                     "--silent", "--show-error", "--output", target, url, timeout=185)
            if pack.checksum(target) != digest:
                raise ValueError(f"Unverified prior download {name}")


def verify(runner, digests, upgrades):
    if not isinstance(upgrades, dict) or upgrades.keys() != digests.keys():
        raise ValueError("Missing installation upgrade results")
    prior = previous_packages(runner)
    for name, digest in digests.items():
        item = upgrades[name]
        source = name.replace(pack.VERSION, PREVIOUS)
        if (source not in prior or not isinstance(item, dict)
                or item.get("fromVersion") != PREVIOUS or item.get("fromSha256") != prior[source]
                or item.get("toSha256") != digest or item.get("samples") != 3
                or item.get("interruptedAt") != INTERRUPTED
                or item.get("verifiedExits") != STAGES
                or item.get("snapshotSha256") != item.get("restoredSha256")
                or any(item.get(k) is not True for k in ("reopened", "restarted", "rolledBack", "retried", "removed"))
                or any(not isinstance(item.get(k), str) or not re.fullmatch("[0-9a-f]{64}", item[k])
                       for k in ("draft", "checkpoint", "project", "sampleDigest", "snapshotSha256"))):
            raise ValueError("Unverified installation upgrade on " + runner)


def profile_digest(root, *, exclude_session=True):
    """Hash paths, directories and file content without traversing links."""
    if root.resolve(strict=True) != root or not root.is_dir():
        raise ValueError("Unexpected profile path")
    files = []

    def visit(folder):
        for path in sorted(folder.iterdir()):
            if exclude_session and folder == root and path.name in SESSION_FILES:
                continue
            if path.is_symlink() or getattr(path, "is_junction", lambda: False)():
                raise ValueError("Unexpected profile link")
            name = path.relative_to(root).as_posix()
            if path.is_dir():
                files.append((name, None))
                visit(path)
            elif path.is_file():
                files.append((name, pack.checksum(path)))
            else:
                raise ValueError("Unexpected profile entry")

    visit(root)
    if not any(digest for _, digest in files):
        raise ValueError("Empty profile")
    return sha256(json.dumps(files, separators=(",", ":")).encode()).hexdigest()


def copy_profile(source, target, expected=None):
    before = profile_digest(source)
    if expected is not None and before != expected:
        raise ValueError("Pre-upgrade snapshot changed")
    if source.parent != target.parent or target == source:
        raise ValueError("Profile copies must use separate sibling directories")
    shutil.copytree(source, target, symlinks=True,
                    ignore=lambda folder, names: SESSION_FILES.intersection(names) if Path(folder) == source else set())
    after = profile_digest(target)
    if before != after or profile_digest(source) != before:
        raise ValueError("Profile copy failed verification")
    return after


class Upgrade:
    """Drive the same executable path across old, new, old and new installs."""

    def __init__(self, old, work, packages):
        self.old = old
        self.packages = packages
        self.work = work
        self.before = None
        self.executable = None
        self.step = 0
        self.exits = []
        self.split_retry = False

    def visit(self, executable, resources, version):
        expected = (PREVIOUS, pack.VERSION, PREVIOUS, pack.VERSION)
        if self.step >= len(expected) or version != expected[self.step]:
            raise ValueError("Unexpected installation order")
        app = resources / "app"
        if json.loads((app / "package.json").read_bytes())["version"] != version:
            raise ValueError("Unexpected installed version")
        if version == PREVIOUS and pack.checksum(app / "studio.html") != EDITOR_SHA:
            raise ValueError("Unexpected prior editor")
        snapshot = self.work / "snapshot"
        if self.step == 0:
            self.executable = executable
            self.run_stage("seed", version)
            self.before = json.loads((self.work / "earlier.json").read_bytes())
            with phase("snapshot", 45):
                self.saved = copy_profile(self.work / "profile", snapshot)
            self.step += 1
            return
        if not self.before or executable != self.executable:
            raise ValueError("Expected an update at the original executable path")
        if self.step == 2:
            with phase("restore", 45):
                self.restored = copy_profile(snapshot, self.work / "recovered", self.saved)
        phases = {1: ("open", "restart"), 2: ("rollback",), 3: ("retry", "retry-restart")}
        if self.split_retry and self.step == 3:
            if self.exits == STAGES[:4]:
                phases[3] = ("retry",)
            elif self.exits == STAGES[:5]:
                phases[3] = ("retry-restart",)
            else:
                raise ValueError("Missing Windows retry exit evidence")
        for stage in phases[self.step]:
            self.run_stage(stage, version)
            report = "pending" if stage == "open" else stage
            result = json.loads((self.work / (report + ".json")).read_bytes())
            if result != {**self.before, "samples": 3}:
                raise ValueError("Draft, checkpoint or Project MIDI did not survive " + stage)
        if self.split_retry and self.step == 3 and self.exits == STAGES[:5]:
            return  # Next Actions step must reopen the installed app without running Setup.
        self.step += 1
        if self.step == len(expected):
            if profile_digest(snapshot) != self.saved:
                raise ValueError("Pre-upgrade snapshot changed")
            return dict(result, reopened=True, restarted=True, verifiedExits=self.exits, interruptedAt=INTERRUPTED,
                        snapshotSha256=self.saved, restoredSha256=self.restored, rolledBack=True, retried=True)

    def run_stage(self, stage, version):
        with phase("driver", stage=stage, version=version):
            self.drive(stage, version)
            self.exits.append(stage)

    def run_driver(self, phase, version):
        pack.run("node", DRIVER, self.executable, self.work, version, phase, timeout=150)

    def drive(self, phase, version):
        print(f"Testing {phase} on installed {version}", flush=True)
        try:
            self.run_driver(phase, version)
        except subprocess.CalledProcessError as error:
            if phase != "open" or error.returncode != INTERRUPT_EXIT:
                raise
            # The caller verifies the pending receipt before allowing a restart.
            if (self.work / "open.json").exists() or not (self.work / "pending.json").is_file():
                raise ValueError("Missing interruption evidence") from error
        else:
            if phase == "open":
                raise ValueError("Expected a controlled interruption before accepting the update")
        evidence = self.work / (phase + "-exit.json")
        if (not evidence.is_file() or json.loads(evidence.read_bytes()) !=
                {"stage": phase, "version": version, "exitCode": 0}):
            raise ValueError("Missing clean Electron exit for " + phase)
