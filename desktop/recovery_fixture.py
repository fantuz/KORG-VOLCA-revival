"""Hosted Windows rehearsal with the prior portable app and a disposable project."""

from contextlib import ExitStack
import json
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

from . import install_check, pack, recover_windows as recovery, upgrade


def late_reader(snapshot, digest, destination, role):
    # A real reader arrives immediately after verification of the new copy.
    stage = destination.with_name(destination.name + ".partial")
    name = "studio.html" if role == "editor" else "package.json"
    original = recovery.verify
    with ExitStack() as held:
        def verify(path, expected):
            report = original(path, expected)
            if path == stage:
                held.enter_context((stage / "application/resources/app" / name).open("rb"))
            return report

        with patch.object(recovery, "verify", verify):
            try:
                recovery.restore(snapshot, digest, destination)
            except recovery.Busy as error:
                if (error.role, error.code) != (role, 32) or destination.exists():
                    raise
            else:
                raise ValueError("A second reader failed to stop recovery")
    return recovery.verify(stage, digest)


def occupied(snapshot, digest, destination):
    # Let another process win the race after the destination check.
    stage = destination.with_name(destination.name + ".partial")
    original = Path.rename
    marker = destination / "existing"

    def occupy(path, target):
        if path == stage and target == destination:
            destination.mkdir()
            marker.write_bytes(b"unrelated")
        return original(path, target)

    with patch.object(Path, "rename", occupy):
        try:
            recovery.restore(snapshot, digest, destination)
        except FileExistsError:
            pass
        else:
            raise ValueError("Occupied recovery destination accepted")
    if list(destination.iterdir()) != [marker] or marker.read_bytes() != b"unrelated":
        raise ValueError("Occupied destination changed")
    return recovery.verify(stage, digest)


def trial(work, archive, role):
    with ZipFile(archive) as package:
        package.extractall(work)
    app = work / archive.stem
    resources = app / "resources/app"
    if pack.checksum(resources / "studio.html") != upgrade.EDITOR_SHA:
        raise ValueError("Unexpected prior editor")
    driver = upgrade.Upgrade(None, work, {})
    driver.executable = app / install_check.WIN_EXE
    driver.drive("seed", upgrade.PREVIOUS)
    earlier = json.loads((work / "earlier.json").read_bytes())
    profile, song, snapshot = work / "profile", work / "Performance.mid", work / "snapshot"
    before = recovery.save(app, profile, song, snapshot)
    digest = before["sha256"]
    if (before["project"] != earlier["project"] or before["version"] != upgrade.PREVIOUS
            or recovery.verify(snapshot, digest) != before):
        raise ValueError("Unverified application or music")

    # Only these disposable copies are faulted. Never launch the mixed tree.
    broken = resources / ("studio.html" if role == "editor" else "package.json")
    broken.write_bytes(broken.read_bytes()[:32])
    (resources / "main.cjs").rename(work / "unavailable.cjs")
    with (profile / "later-change").open("xb") as new:
        new.write(b"working profile")

    def state():
        return [upgrade.profile_digest(p, exclude_session=False) for p in (app, profile)] + [pack.checksum(song)]

    damaged = state()
    if damaged[0] == before["application"] or damaged[1] == before["profile"]:
        raise ValueError("Fault not reproduced")
    failure = late_reader if role == "editor" else occupied
    failed = work / "refused"
    refused = (failure(snapshot, digest, failed, role) if role == "editor"
               else failure(snapshot, digest, failed))
    if refused != before or state() != damaged:
        raise ValueError("Recovery refusal did not preserve the copies")

    # Use a new application path and a new user-data folder, with the same
    # earlier-state expectations as the normal installation rollback driver.
    with TemporaryDirectory(dir=pack.BUILD) as name:
        restored = Path(name).resolve(strict=True)
        destination = restored / "fresh"
        result = recovery.restore(snapshot, digest, destination)
        if result != before:
            raise ValueError("Recovery changed application or profile contents")
        # Match the existing driver's fixed profile and project locations.
        (destination / "profile").rename(restored / "recovered")
        (destination / "Performance.mid").rename(restored / "Performance.mid")
        (restored / "earlier.json").write_bytes((work / "earlier.json").read_bytes())
        driver.work = restored
        driver.executable = destination / "application" / install_check.WIN_EXE
        driver.drive("rollback", upgrade.PREVIOUS)
        reopened = json.loads((restored / "rollback.json").read_bytes())
        if (reopened != {**earlier, "samples": 3} or state() != damaged
                or recovery.verify(snapshot, digest) != before
                or upgrade.profile_digest(destination / "application", exclude_session=False) != before["application"]):
            raise ValueError("Restored project, application or retained original changed")
        print(json.dumps(dict(fixture="independent-recovery", fileRole=role, version=upgrade.PREVIOUS,
                              packageSha256=pack.checksum(archive), launcherAbsent=True,
                              refusal="reader" if role == "editor" else "occupied",
                              readerCode=32 if role == "editor" else None,
                              refusedSha256=refused["sha256"], snapshot=before,
                              restoredSha256=result["sha256"], workingPreserved=True,
                              snapshotPreserved=True, reopened=reopened)), flush=True)


def main():
    if (os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted" or sys.platform != "win32"
            or os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch"
            or os.environ.get("GITHUB_REF") != "refs/heads/main"
            or os.environ.get("STUDIO_INSTALL_CHECK") != "1"):
        raise RuntimeError("Hosted Windows fixture only")
    pack.BUILD.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=pack.BUILD) as temp:
        downloads = Path(temp).resolve(strict=True)
        upgrade.fetch_previous(upgrade.WINDOWS, downloads, "portable")
        archive, = downloads.glob("*.zip")
        for role in ("editor", "metadata"):
            with TemporaryDirectory(dir=pack.BUILD) as path:
                trial(Path(path).resolve(strict=True), archive, role)


if __name__ == "__main__":
    main()
