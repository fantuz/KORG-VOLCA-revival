"""Copy a closed Studio installation, profile and Project MIDI without starting Studio.

Run as python -m desktop.recover_windows from a trusted source checkout on Windows.
All copies go to fresh locations. No installation, launch, overwrite or cleanup.
"""

import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

from . import guard, install_check, upgrade


class SourceChanged(ValueError):
    """Keep a source mutation distinct from a temporary sharing violation."""


class Busy(PermissionError):
    def __init__(self, role, code):
        self.role = role
        self.code = code
        super().__init__(f"Busy {role}, Windows code {code}")


def available(app):
    conflict = install_check.portable_conflict(app)
    if conflict:
        raise Busy(*conflict)


def members(folder):
    return folder / "application", folder / "profile", folder / "Performance.mid"


def check_path(path):
    if (not path.is_absolute() or path.resolve(strict=True) != path
            or any(p.is_symlink() or p.is_junction() for p in (path, *path.parents))):
        raise ValueError("Expected a direct local path")


def check_installed(app, version):
    # Registry values are comparisons only, never a source of paths to copy.
    location = install_check.windows_registration("InstallLocation")
    if (not location or Path(location) != app or install_check.windows_registration() != version
            or not (app / "unins000.exe").is_file()):
        raise ValueError("Unexpected registered application or version")


class InvalidProject(ValueError):
    pass


def project_digest(song):
    limit = 16 * 1024 * 1024
    if not song.is_file() or song.suffix.lower() != ".mid":
        raise InvalidProject("Expected a saved Project MIDI")
    with song.open("rb") as stream:
        data = stream.read(limit + 1)
    if len(data) > limit or not data.startswith(b"MThd"):
        raise InvalidProject("Invalid Project MIDI size or header")
    # Hash exactly the bytes parsed, with no second read of a changing file.
    validator = Path(__file__).with_name("recovery_project.cjs")
    result = subprocess.run(["node", validator], input=data, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, timeout=30)
    if result.returncode or result.stdout != b"project-ok":
        raise InvalidProject("Missing or unreadable Studio project")
    return sha256(data).hexdigest()


def distinct(*paths):
    for i, path in enumerate(paths):
        if any(path.is_relative_to(other) or other.is_relative_to(path) for other in paths[:i]):
            raise ValueError("Expected separate trees")


def inspect(app, profile, song):
    distinct(app, profile, song)
    for path in (app, profile, song):
        check_path(path)
    available(app)
    # Reject links throughout the trees before inspecting individual files.
    application = upgrade.profile_digest(app, exclude_session=False)
    saved = upgrade.profile_digest(profile, exclude_session=False)
    package = app / "resources/app"
    metadata = json.loads((package / "package.json").read_bytes())
    version = metadata["version"]
    if (metadata["name"] != "volca-revival-studio" or metadata["main"] != "main.cjs"
            or not re.fullmatch(r"\d+\.\d+\.\d+", version)
            or not (app / install_check.WIN_EXE).stat().st_size):
        raise ValueError("Unexpected desktop package")
    launcher = (package / "main.cjs").read_text(encoding="utf-8")
    editor = (package / "studio.html").read_text(encoding="utf-8")
    edition = version.removesuffix(".0")
    if (f"const releaseVersion = '{version}'" not in launcher
            or f"<title>Volca Revival Studio {edition}</title>" not in editor
            or not editor.rstrip().endswith("</html>")):
        raise ValueError("Unexpected desktop edition")
    result = dict(format="studio-windows-copy/1", version=version, application=application,
                  profile=saved, project=project_digest(song))
    result["sha256"] = sha256(json.dumps(result, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    return result


def verify(folder, digest):
    check_path(folder)
    if set(folder.iterdir()) != set(members(folder)):
        raise ValueError("Unexpected recovery contents")
    result = inspect(*members(folder))
    if result["sha256"] != digest:
        raise ValueError("Recovery digest mismatch")
    return result


def new_file(source, destination):
    with open(source, "rb") as src, open(destination, "xb") as out:
        shutil.copyfileobj(src, out, 1024 * 1024)


def review(snapshot, digest, partial):
    """Read only. Report individual matches without approving any staging tree."""
    if not partial.name.endswith(".partial"):
        raise ValueError("Expected an interrupted staging folder")
    distinct(snapshot, partial)
    saved = verify(snapshot, digest)
    check_path(partial)
    if not set(partial.iterdir()).issubset(members(partial)):
        raise ValueError("Unexpected staging contents")
    result = dict(format="studio-windows-partial/1", action="preserve-and-retry")
    for key, path in zip(("application", "profile", "project"), members(partial)):
        if not os.path.lexists(path):
            result[key] = "missing"
            continue
        check_path(path)
        try:
            value = project_digest(path) if key == "project" else upgrade.profile_digest(path, exclude_session=False)
        except InvalidProject:
            result[key] = "invalid"
        except ValueError:
            # A newly created profile directory may be empty. Reject other errors,
            # including unexpected links and unreadable entries.
            if not path.is_dir() or any(path.iterdir()):
                raise
            result[key] = "different"
        else:
            result[key] = "match" if saved[key] == value else "different"
    return result


def copy_set(sources, destination, report):
    expected = report["sha256"]
    stage = destination.with_name(destination.name + ".partial")
    check_path(destination.parent)
    distinct(*sources, destination, stage)
    if os.path.lexists(destination):
        raise FileExistsError("Destination occupied")
    stage.mkdir()
    app, profile, song = members(stage)
    # Stage and check both music sources before writing any executable.
    # All writes and the final rename take place on the destination volume.
    new_file(sources[2], song)
    if project_digest(song) != report["project"]:
        raise ValueError("Staged project changed")
    shutil.copytree(sources[1], profile, symlinks=True, copy_function=new_file)
    if upgrade.profile_digest(profile, exclude_session=False) != report["profile"]:
        raise ValueError("Staged profile changed")
    # The two music copies may have taken several seconds. A reader that
    # arrived since inspection must not be given another two-second window.
    # Leave both verified music copies in .partial if the app is busy.
    available(sources[0])
    shutil.copytree(sources[0], app, symlinks=True, copy_function=new_file)
    # An ordinary reader can arrive while the large executable streams.
    # Recheck once the file handles close, before accepting the staged tree.
    available(sources[0])
    verify(stage, expected)
    if inspect(*sources)["sha256"] != expected:
        raise SourceChanged("Source changed during copy")
    # Hashing the source takes time. Refuse a newly held source even if its
    # bytes still match. This is a point-in-time check, not an exclusive lease.
    available(sources[0])
    available(app)
    # This tool is Windows-only. Path.rename on Windows refuses an occupied
    # destination even when another process created an empty directory.
    if os.path.lexists(destination):
        raise FileExistsError("Destination occupied")
    stage.rename(destination)
    return verify(destination, expected)


def wait_closed(app):
    """Allow transient sharing and lock errors immediately after Studio closes."""
    paths = {"executable": app / install_check.WIN_EXE, "editor": app / "resources/app/studio.html",
             "metadata": app / "resources/app/package.json"}
    for path in paths.values():
        check_path(path)
        if not path.is_file():
            raise ValueError("Unexpected application file")
    rows = guard.observe_roles(paths)
    for role, row in zip(guard.ROLES, rows, strict=True):
        if not guard.released(row, role):
            if row["result"] == "late":
                raise TimeoutError(f"Exclusive read of {role} finished after the two-second deadline")
            raise Busy(role, row["codes"][-1])
    return rows


def save(app, profile, song, destination, *, installed=False, exit_reads=None):
    sources = (app, profile, song)
    rows = wait_closed(app)
    if exit_reads is not None:
        exit_reads.extend(rows)
    # Keep the immediate probes too. A new reader never restarts the wait.
    report = inspect(*sources)
    if installed or (app / "unins000.exe").exists():
        check_installed(app, report["version"])
    return copy_set(sources, destination, report)


def restore(folder, digest, destination):
    distinct(folder, destination, destination.with_name(destination.name + ".partial"))
    report = verify(folder, digest)
    return copy_set(members(folder), destination, report)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="action", required=True)
    for action in ("save", "verify", "restore", "review"):
        command = actions.add_parser(action)
        if action == "save":
            command.add_argument("--installed", action="store_true",
                                 help="require the registered per-user Setup installation")
            for name in ("application", "profile", "project"):
                command.add_argument(name, type=Path)
        else:
            command.add_argument("snapshot", type=Path)
            command.add_argument("sha256")
        if action == "review":
            command.add_argument("partial", type=Path, help="read a .partial folder without resuming it")
        elif action != "verify":
            command.add_argument("destination", type=Path)
    args = parser.parse_args()
    if sys.platform != "win32" or sys.version_info < (3, 12):
        parser.error("Requires Windows and Python 3.12 or newer")
    try:
        if args.action == "save":
            result = save(args.application, args.profile, args.project, args.destination, installed=args.installed)
        elif args.action == "verify":
            result = verify(args.snapshot, args.sha256)
        elif args.action == "review":
            result = review(args.snapshot, args.sha256, args.partial)
        else:
            result = restore(args.snapshot, args.sha256, args.destination)
    except (OSError, ValueError, KeyError, TypeError, RuntimeError, subprocess.TimeoutExpired) as error:
        reason = str(error) if isinstance(error, (Busy, SourceChanged)) else type(error).__name__
        if isinstance(error, SourceChanged):
            parser.exit(1, "Source changed during copy. Keep the partial folder. Verify the original snapshot "
                           "against its saved SHA-256 before retrying to a new destination.\n")
        parser.exit(1, f"Copy unverified ({reason}). Keep the originals. Use a fresh destination for any retry.\n")
    print(json.dumps(result))


if __name__ == "__main__":
    main()
