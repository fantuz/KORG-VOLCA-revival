"""Exercise an in-place update on disposable hosts and check the resulting evidence."""

import json
from pathlib import Path
import re
import sys

from . import pack, release

PREVIOUS = "2.8.0"
# Pin the release receipts, not the independently rebuilt 2.8 packages.
HISTORY = pack.ROOT / "workstation/installations-2.8.json"
HISTORY_SHA = "f03a6459bdae6c37d2b3d83246a3a108ef0b7a9099e28f4d80db927182115dcb"
EDITOR_SHA = "b3e07fe4591c05f79a11e59c36a8c3bc0503e5739344d93e10271b6844e7d6d6"
DRIVER = Path(__file__).with_suffix(".cjs")


def previous_packages(runner):
    if pack.checksum(HISTORY) != HISTORY_SHA:
        raise ValueError("Unexpected 2.8 installation receipts")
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
        pack.run("curl.exe" if sys.platform == "win32" else "curl",
                 "--fail", "--location", "--proto", "=https", "--retry", "3",
                 "--silent", "--show-error", "--output", target, url)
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
                or any(item.get(k) is not True for k in ("reopened", "restarted", "removed"))
                or any(not isinstance(item.get(k), str) or not re.fullmatch("[0-9a-f]{64}", item[k])
                       for k in ("draft", "checkpoint", "project"))):
            raise ValueError("Unverified installation upgrade on " + runner)


class Upgrade:
    """One seeded profile, reused for opening the update and restarting it."""

    def __init__(self, old, work):
        self.old = old
        self.work = work
        self.before = None
        self.executable = None

    def visit(self, executable, resources, version):
        app = resources / "app"
        if json.loads((app / "package.json").read_bytes())["version"] != version:
            raise ValueError("Unexpected installed version")
        if version == PREVIOUS:
            if self.before or pack.checksum(app / "studio.html") != EDITOR_SHA:
                raise ValueError("Unexpected prior editor")
            self.executable = executable
            self.drive("seed", version)
            self.before = json.loads((self.work / "earlier.json").read_bytes())
            return
        if not self.before or executable != self.executable or version != pack.VERSION:
            raise ValueError("Expected an update at the original executable path")
        for stage in ("open", "restart"):
            self.drive(stage, version)
            result = json.loads((self.work / (stage + ".json")).read_bytes())
            if result != {**self.before, "samples": 3}:
                raise ValueError("Draft, checkpoint or Project MIDI did not survive " + stage)
        return dict(result, reopened=True, restarted=True)

    def drive(self, phase, version):
        print(f"Testing {phase} on installed {version}", flush=True)
        pack.run("node", DRIVER, self.executable, self.work, version, phase, timeout=150)
