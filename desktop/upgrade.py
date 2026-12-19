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

PREVIOUS = "2.10.0"
# Pin the published packages. The independent rebuild has different hashes.
HISTORY = pack.ROOT / "workstation/installations-2.10.json"
HISTORY_SHA = "568d0ef0b84c77d0efbd98a48a02c175efa906add0c101a1d52364268a453f3d"
EDITOR_SHA = "b4dbcdfa4384bca9ec7f3d277e45968a7c288f66a9c38c7313e3bd43306eedc3"
DRIVER = Path(__file__).with_suffix(".cjs")
INTERRUPTED = "after-first-close"
INTERRUPT_EXIT = 75
STAGES = ["seed", "open", "restart", "rollback", "retry", "retry-restart"]
# Chromium can leave process-specific symlinks in an otherwise closed profile.
SESSION_FILES = {"SingletonCookie", "SingletonLock", "SingletonSocket", "DevToolsActivePort", "RunningChromeVersion"}


def previous_packages(runner):
    if pack.checksum(HISTORY) != HISTORY_SHA:
        raise ValueError("Unexpected prior installation receipts")
    jobs = json.loads(HISTORY.read_bytes())["release"]["jobs"]
    job, = (j for j in jobs.values() if j["runner"] == runner)
    expected = {d.name for d in release.downloads(PREVIOUS) if d.runner == runner}
    if job["version"] != PREVIOUS or job["digests"].keys() != expected:
        raise ValueError("Unexpected prior package list")
    return job["digests"]


def fetch_previous(runner, work):
    for name, digest in previous_packages(runner).items():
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
                       for k in ("draft", "checkpoint", "project", "snapshotSha256"))):
            raise ValueError("Unverified installation upgrade on " + runner)


def profile_digest(root):
    """Hash paths, directories and file content without traversing links."""
    if root.resolve(strict=True) != root or not root.is_dir():
        raise ValueError("Unexpected profile path")
    files = []

    def visit(folder):
        for path in sorted(folder.iterdir()):
            if folder == root and path.name in SESSION_FILES:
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
        for stage in phases[self.step]:
            self.run_stage(stage, version)
            report = "pending" if stage == "open" else stage
            result = json.loads((self.work / (report + ".json")).read_bytes())
            if result != {**self.before, "samples": 3}:
                raise ValueError("Draft, checkpoint or Project MIDI did not survive " + stage)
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

    def drive(self, phase, version):
        print(f"Testing {phase} on installed {version}", flush=True)
        try:
            pack.run("node", DRIVER, self.executable, self.work, version, phase, timeout=150)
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
