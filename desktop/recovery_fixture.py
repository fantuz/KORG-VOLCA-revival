"""Hosted Windows rehearsal for the prior ZIP and per-user Setup releases."""

from contextlib import ExitStack, contextmanager
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import sys
import subprocess
from tempfile import TemporaryDirectory
import time
from unittest.mock import patch
from zipfile import ZipFile

from . import file_users, guard, install_check, pack, recover_windows as recovery, upgrade
from .install_check import running_copy


def exercise_profile(driver, work, stage, folder, earlier):
    """One fresh profile, identical draft, optional project import and a clean exit."""
    upgrade.copy_profile(work / "profile", work / folder)
    with ThreadPoolExecutor(max_workers=1) as pool:
        visit = pool.submit(driver.drive, stage, upgrade.PREVIOUS)
        try:
            deadline = time.monotonic() + 90
            while not (work / (stage + "-ready")).is_file():
                if visit.done() or time.monotonic() > deadline:
                    raise ValueError("Missing profile control")
                time.sleep(.025)
        finally:
            (work / (stage + "-finished")).touch(exist_ok=False)
        visit.result()
    expected = dict(earlier, samples=3)
    if stage.startswith("launch-"):
        del expected["project"]
    if json.loads((work / (stage + ".json")).read_bytes()) != expected:
        raise ValueError("Unexpected profile after launch or reopen")


def restart_samples(exe, start, stage, phase):
    """Capture late readers at the first unexpected denial, before opening another handle."""
    row = guard.release_samples(exe, "executable", start)
    if row["codes"] != [0, 0, 0]:
        # No reader from this test is open in either clear window. Record
        # the original decision even if the later measurements fail.
        print(json.dumps(dict(fixture="restart-relock", stage=stage, phase=phase, denied=row)), flush=True)
        if row["codes"][-1] in (32, 33):
            snapshot = file_users.snapshot(exe)
            later = guard.quiet_samples(exe, "executable", start)
            print(json.dumps(dict(fixture="restart-relock-evidence", stage=stage, phase=phase,
                                  snapshot=snapshot, later=later)), flush=True)
        raise ValueError("Unexpected restart reader outside controlled window")
    return row


def restart_visits(driver, work, earlier, refused):
    """Only observe the old app, never turn a prior refusal into a retry."""
    exe = driver.executable
    original = pack.checksum(exe)
    visits = []
    for stage in ("launch-after", "reopen-after", "reopen-final", "launch-final"):
        exercise_profile(driver, work, stage, stage + "-profile", earlier)
        start = time.monotonic()
        gate, = guard.observe_roles({"executable": exe}, start=start)
        if not guard.released(gate):
            # Retain the decision before observing the reader. Even a later
            # clear sample cannot authorize another launch in this trial.
            print(json.dumps(dict(fixture="blocked-restart", stage=stage, gate=gate)), flush=True)
            owners = file_users.after_conflict({"executable": exe}, [gate], start)
            later = guard.quiet_samples(exe, "executable", start) if owners else None
            try:
                preserved = pack.checksum(work / "Performance.mid") == earlier["project"]
            except OSError:
                preserved = None
            print(json.dumps(dict(fixture="blocked-restart-evidence", stage=stage, owners=owners,
                                  later=later, projectPreserved=preserved)), flush=True)
            raise ValueError("New refusal after controlled reader closed")
        clear = restart_samples(exe, start, stage, "before-control")
        ordinary = file_users.snapshot(exe)
        # A fresh reader can acquire the file after a successful read.
        # Make a deterministic second conflict on the disposable installation.
        with exe.open("rb"):
            busy = guard.release_samples(exe, "executable", start)
        fresh = restart_samples(exe, start, stage, "after-control")
        row = dict(stage=stage, gate=gate, clear=clear, reacquired=busy, fresh=fresh, ordinary=ordinary)
        visits.append(row)
        print(json.dumps(dict(fixture="restart-observation", **row)), flush=True)
        if (clear["codes"] != [0, 0, 0] or busy["codes"] != [32] or fresh["codes"] != [0, 0, 0]):
            raise ValueError("Restart reader evidence incomplete")
    if (len(refused) != 4 or any(guard.released(v["refused"]) for v in refused)
            or pack.checksum(exe) != original or pack.checksum(work / "Performance.mid") != earlier["project"]):
        raise ValueError("Prior refusals or executable changed")
    print(json.dumps(dict(fixture="restart-after-reader", visits=visits,
                          priorRefusals=len(refused), preserved=True)), flush=True)


def reader_exits(driver, work, earlier):
    """Hold one independent reader through four exits in mirrored order on disposable Setup profiles."""
    exe = driver.executable
    original = pack.checksum(exe)
    paths = {"executable": exe}
    if not guard.released(guard.observe(exe, "executable")):
        raise ValueError("Test executable already in use")
    # The child only opens the test executable for reading. EOF on the
    # private pipe ends the hold even if the test driver fails.
    child = ("import sys\nwith open(sys.argv[1], 'rb') as reader:\n"
             " print('ready', flush=True)\n sys.stdin.buffer.read(1)")
    visits = []
    with subprocess.Popen([sys.executable, "-c", child, str(exe)],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as reader:
        try:
            if reader.stdout.readline().strip() != b"ready" or guard.exclusive_error(exe) != 32:
                raise ValueError("Independent reader failed to open")
            for stage, folder in (("launch-only", "launched-only"), ("reopen-only", "reopened-only"),
                                  ("reopen-repeat", "reopened-repeat"), ("launch-repeat", "launched-repeat")):
                exercise_profile(driver, work, stage, folder, earlier)
                start = time.monotonic()
                gate, = guard.observe_roles(paths, start=start)
                if (reader.poll() is not None or gate["result"] != "still-busy"
                        or set(gate["codes"]) != {32}):
                    raise ValueError("Reader gate failed")
                held = file_users.snapshot(exe)
                if guard.exclusive_error(exe) != 32:
                    raise ValueError("Unbracketed reader observation")
                visits.append(dict(stage=stage, refused=gate, controlled=held))
                print(json.dumps(dict(fixture="held-exit", **visits[-1])), flush=True)
        finally:
            reader.stdin.close()
        if reader.wait(timeout=10):
            raise ValueError("Reader did not exit cleanly")
    # A fresh check is independent. Never convert a refusal to success.
    later = after_exit(exe.parent, "setup", "reader-closed")
    if pack.checksum(exe) != original or pack.checksum(work / "Performance.mid") != earlier["project"]:
        raise ValueError("Reader control changed installed files")
    print(json.dumps(dict(fixture="four-reader-exits", version=upgrade.PREVIOUS,
                          visits=visits, later=later, preserved=earlier)), flush=True)
    restart_visits(driver, work, earlier, visits)


def after_exit(app, edition, stage):
    """Observe the disposable seed or restored launch before the next operation."""
    paths = {"executable": app / install_check.WIN_EXE, "editor": app / "resources/app/studio.html",
             "metadata": app / "resources/app/package.json"}
    start = time.monotonic()
    files = guard.observe_roles(paths, start=start)
    follow = []
    running = None
    if any(row["result"] != "available" for row in files):
        running = running_copy(paths["executable"])
        follow = guard.follow_sharing(paths, files, start)
    record = dict(stage=stage, files=files, matchingProcesses=running, follow=follow)
    print(json.dumps(dict(phase="recovery-exit", edition=edition, **record)), flush=True)
    status = {row["fileRole"]: row["result"] for row in files + follow}
    if status != dict.fromkeys(guard.ROLES, "available"):
        raise ValueError("Disposable application files still busy after exit")
    # This is a driver observation only. The original helper must still
    # perform its own complete check, including all immediate refusal points.
    return record


def reacquire(work, archive, app, edition):
    """A fresh reader can arrive after an accepted exit. Disposable runners only."""
    exe = app / install_check.WIN_EXE
    profile, song = work / "profile", work / "Performance.mid"
    files = (exe, app / "resources/app/studio.html", app / "resources/app/package.json")
    source = work / "retry-source"
    if edition == "portable":
        with ZipFile(archive) as package:
            package.extractall(source)
        candidate = source / archive.stem
    else:
        installer = install_check.WindowsInstall()
        if app != installer.target:
            raise ValueError("Unexpected Setup destination")

    def inventory():
        return (upgrade.profile_digest(app, exclude_session=False),
                upgrade.profile_digest(profile, exclude_session=False), pack.checksum(song))

    before = inventory()
    expected = [pack.checksum(f) for f in files]
    clear = after_exit(app, edition, "before-reacquire")
    with exe.open("rb"):
        if guard.exclusive_error(exe) != 32:
            raise ValueError("Expected a new executable reader")
        if edition == "setup":
            refusal = installer.setup(archive, upgrade.PREVIOUS, busy=True)
        else:
            try:
                install_check.require_portable(app, "retire")
            except PermissionError as exc:
                if "executable" not in str(exc) or "error 32" not in str(exc):
                    raise
                refusal = dict(fileRole="executable", decision="refused", codes=[32])
            else:
                raise ValueError("Retirement accepted a file that was reopened")
    if inventory() != before:
        raise ValueError("Refused replacement changed the working files")
    # A new operation checks every role again. Never retry a failed user upgrade.
    retry = after_exit(app, edition, "new-attempt")
    if edition == "setup":
        installer.install(archive, upgrade.PREVIOUS)
    else:
        install_check.replace_folder(candidate, app, "reacquired", check_portable=True)
    if ([pack.checksum(f) for f in files] != expected or inventory()[1:] != before[1:]):
        raise ValueError("New replacement lost project or package data")
    print(json.dumps(dict(fixture="reader-reacquired", version=upgrade.PREVIOUS, edition=edition,
                          before=clear["files"], refusal=refusal, originalPreserved=True,
                          retry=retry["files"], verified=True, profilePreserved=True,
                          projectSha256=before[2])), flush=True)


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


def partial_copy(snapshot, digest, destination):
    """Interrupt the project copy before any application or profile is staged."""
    stage = destination.with_name(destination.name + ".partial")
    app, profile, song = recovery.members(stage)
    source = snapshot / song.name
    original = recovery.new_file

    def shorten(src, dst):
        if dst != song:
            return original(src, dst)
        with src.open("rb") as reader, dst.open("xb") as writer:
            writer.write(reader.read(32))
        raise InterruptedError("Interrupted project copy")

    with patch.object(recovery, "new_file", shorten):
        try:
            recovery.restore(snapshot, digest, destination)
        except InterruptedError:
            pass
        else:
            raise ValueError("Partial restore was not interrupted")
    try:
        recovery.restore(snapshot, digest, destination)
    except FileExistsError:
        pass
    else:
        raise ValueError("Partial restore reused the same destination")
    review = recovery.review(snapshot, digest, stage)
    if (destination.exists() or source.stat().st_size <= 32 or song.read_bytes() != source.read_bytes()[:32]
            or review["project"] != "invalid" or app.exists() or profile.exists()):
        raise ValueError("Unexpected interrupted restore contents")
    return upgrade.profile_digest(stage, exclude_session=False)


def partial_profile(snapshot, digest, destination):
    """Stop in a Chromium storage file after checking the staged MIDI export."""
    stage = destination.with_name(destination.name + ".partial")
    app, profile, song = recovery.members(stage)
    saved = recovery.verify(snapshot, digest)
    original = snapshot / "profile"
    files = [p for p in original.rglob("*") if p.is_file() and p.suffix in (".ldb", ".log")
             and p.relative_to(original).parts[0] in ("Local Storage", "IndexedDB") and p.stat().st_size > 32]
    if not files:
        raise ValueError("No populated profile store to interrupt")
    chosen = max(files, key=lambda p: p.stat().st_size)
    relative = chosen.relative_to(original)
    fragment = profile / relative
    copy = recovery.new_file

    class InterruptedProfile(RuntimeError):
        pass

    def interrupt(src, dst):
        if Path(src) != chosen:
            return copy(src, dst)
        if Path(dst) != fragment or app.exists() or recovery.project_digest(song) != saved["project"]:
            raise ValueError("Project verification must precede the profile copy")
        with chosen.open("rb") as reader, fragment.open("xb") as writer:
            writer.write(reader.read(32))
        # A plain OSError is aggregated by shutil.copytree, which would continue
        # with later files. Stop immediately to model an interrupted driver.
        raise InterruptedProfile

    with patch.object(recovery, "new_file", interrupt):
        try:
            recovery.restore(snapshot, digest, destination)
        except InterruptedProfile:
            pass
        else:
            raise ValueError("Profile interruption missed")
    prior = upgrade.profile_digest(stage, exclude_session=False)
    for check, error in ((lambda: recovery.verify(stage, digest), ValueError),
                         (lambda: recovery.restore(snapshot, digest, destination), FileExistsError)):
        try:
            check()
        except error:
            pass
        else:
            raise ValueError("Incomplete profile verified or reused")
    review = recovery.review(snapshot, digest, stage)
    with chosen.open("rb") as reader:
        if fragment.read_bytes() != reader.read(32):
            raise ValueError("Profile fragment changed")
    if (destination.exists() or app.exists() or review["project"] != "match"
            or review["profile"] != "different" or review["application"] != "missing"
            or prior != upgrade.profile_digest(stage, exclude_session=False)):
        raise ValueError("Unexpected incomplete profile or modified stage")
    return dict(store=relative.parts[0], sourceBytes=chosen.stat().st_size, copiedBytes=fragment.stat().st_size,
                project=pack.checksum(song), sha256=prior, verificationRefused=True, reuseRefused=True, review=review)


def separate_volumes(snapshot, target):
    # Different drive letters alone do not establish different volumes.
    for folder in (snapshot, target):
        recovery.check_path(folder)
        if len(folder.drive) != 2 or not folder.drive.endswith(":") or not folder.is_dir():
            raise ValueError("Expected a local Windows volume")
    volumes = [folder.stat().st_dev for folder in (snapshot, target)]
    if snapshot.drive.lower() == target.drive.lower() or not all(volumes) or volumes[0] == volumes[1]:
        raise ValueError("Recovery test requires two distinct Windows volumes")


@contextmanager
def application(work, archive, edition):
    if edition == "portable":
        with ZipFile(archive) as package:
            package.extractall(work)
        yield work / archive.stem
    elif edition == "setup":
        installation = install_check.WindowsInstall()
        installation.unused()
        installation.install(archive, upgrade.PREVIOUS)
        try:
            yield installation.target
        finally:
            installation.remove(archive)
    else:
        raise ValueError("Unexpected edition")


def before_copy(snapshot, digest, destination):
    """Open a fresh reader after music verification, immediately before application staging."""
    source = snapshot / "application"
    stage = destination.with_name(destination.name + ".partial")
    report = recovery.verify(snapshot, digest)
    original = upgrade.profile_digest
    with ExitStack() as handles:
        def acquire(path, **options):
            result = original(path, **options)
            if path == stage / "profile":
                recovery.available(source)
                handles.enter_context((source / install_check.WIN_EXE).open("rb"))
            return result
        with patch.object(upgrade, "profile_digest", acquire):
            try:
                recovery.restore(snapshot, digest, destination)
            except recovery.Busy as exc:
                if (exc.role, exc.code) != ("executable", 32):
                    raise
            else:
                raise ValueError("Recovery accepted a newly occupied source")
    if (destination.exists() or set(stage.iterdir()) != {stage / "profile", stage / "Performance.mid"}
            or original(stage / "profile", exclude_session=False) != report["profile"]
            or recovery.project_digest(stage / "Performance.mid") != report["project"]
            or recovery.verify(snapshot, digest) != report):
        raise ValueError("Reader conflict changed a snapshot or staged music")
    return dict(code=32, verifiedMusic=True, applicationCopied=False, snapshotPreserved=True)


def during_copy(snapshot, digest, destination, *, last_block=False):
    """Keep a second reader open after one chunk of the disposable executable."""
    source = snapshot / "application" / install_check.WIN_EXE
    stage = destination.with_name(destination.name + ".partial")
    report = recovery.verify(snapshot, digest)
    original = recovery.shutil.copyfileobj
    count = 0
    with ExitStack() as handles:
        def acquire(src, out, length):
            nonlocal count
            if Path(src.name) == source:
                # The small inert unit-test executable needs a smaller chunk.
                if last_block:
                    # Leave one final block, including a possibly short last block.
                    size = source.stat().st_size
                    stop = (size - 1) // length * length or size - 1
                    while src.tell() < stop:
                        chunk = src.read(min(length, stop - src.tell()))
                        if not chunk:
                            raise ValueError("Source shortened before final block")
                        out.write(chunk)
                    part = b""
                else:
                    part = src.read(min(length, source.stat().st_size // 2))
                if not src.tell() or src.tell() >= source.stat().st_size or count:
                    raise ValueError("Missing large-file copy boundary")
                out.write(part)
                count = src.tell()
                handles.enter_context(source.open("rb"))
            original(src, out, length)
        with patch.object(recovery.shutil, "copyfileobj", acquire):
            try:
                recovery.restore(snapshot, digest, destination)
            except recovery.Busy as exc:
                if (exc.role, exc.code) != ("executable", 32):
                    raise
            else:
                raise ValueError("New reader did not prevent promotion")
    if (not count or destination.exists() or recovery.verify(snapshot, digest) != report
            or recovery.verify(stage, digest) != report):
        raise ValueError("Unexpected staged content during a copy refusal")
    return dict(code=32, bytesAtOpen=count, snapshotPreserved=True, partialVerified=True, promoted=False)


def verification_reader(snapshot, digest, destination):
    """Acquire a reader after the final source digest, before promotion."""
    source = snapshot / "application"
    stage = destination.with_name(destination.name + ".partial")
    original = recovery.inspect
    with ExitStack() as handles:
        def inspect(*paths):
            report = original(*paths)
            if paths[0] == source and stage.is_dir():
                handles.enter_context((source / install_check.WIN_EXE).open("rb"))
            return report

        with patch.object(recovery, "inspect", inspect):
            try:
                recovery.restore(snapshot, digest, destination)
            except recovery.Busy as exc:
                if (exc.role, exc.code) != ("executable", 32):
                    raise
            else:
                raise ValueError("Late verification reader did not stop the copy")
    if destination.exists() or recovery.verify(stage, digest) != recovery.verify(snapshot, digest):
        raise ValueError("Late reader changed staged data")
    return dict(code=32, snapshotPreserved=True, partialVerified=True, promoted=False)


def source_change(snapshot, digest, destination):
    """Mutate only a disposable copy after the staged digest, never the backup."""
    original = recovery.verify
    before = original(snapshot, digest)
    stage = destination.with_name(destination.name + ".partial")
    with TemporaryDirectory(dir=snapshot.parent) as folder:
        disposable = Path(folder).resolve(strict=True) / "copy"
        recovery.restore(snapshot, digest, disposable)
        marker = disposable / "profile" / "synthetic-change-243"

        def verify(folder, expected):
            result = original(folder, expected)
            if folder == stage:
                with marker.open("xb") as stream:
                    stream.write(b"changed")
            return result

        with patch.object(recovery, "verify", verify):
            try:
                recovery.restore(disposable, digest, destination)
            except recovery.SourceChanged:
                pass
            else:
                raise ValueError("Changed source was accepted")
        if (not marker.is_file() or destination.exists() or original(stage, digest) != before
                or original(snapshot, digest) != before):
            raise ValueError("Unexpected source change outcome")
    return dict(snapshotPreserved=True, partialVerified=True, changed=True, promoted=False)


def before_launch(work, executable, earlier, *, after_read=False):
    """Exercise the retry guard on a disposable verified copy without opening the app."""
    from . import setup_steps

    with TemporaryDirectory(dir=work) as folder, ExitStack() as holds:
        probe = Path(folder)
        (probe / "Performance.mid").write_bytes((work / "Performance.mid").read_bytes())
        (probe / "rollback.json").write_text(json.dumps(dict(earlier, samples=3)), encoding="utf8")

        def reader():
            holds.enter_context(executable.open("rb"))

        def unexpected():
            raise AssertionError("Late reader passed the pre-launch guard")

        def after_verification():
            reader()
            setup_steps.final_launch_read(executable)
            unexpected()

        with patch.object(setup_steps, "event") as report:
            try:
                if after_read:
                    setup_steps.retry_install(probe, earlier, executable, lambda: None, after_verification)
                else:
                    setup_steps.retry_install(probe, earlier, executable, reader, unexpected)
            except RuntimeError:
                *first, refusal, evidence = report.call_args_list
                if after_read and (len(first) != 1 or first[0].kwargs["winerror"] != 0
                                   or refusal.args[0] != "final-launch-read"):
                    raise
                code = refusal.kwargs["winerror"]
                stage = "launch" if after_read else "before-launch"
                if (code not in (32, 33) or evidence.kwargs["stage"] != stage
                        or evidence.kwargs["projectPreserved"] is not True):
                    raise
            else:
                raise ValueError("Expected a late reader refusal")
        setup_steps.verify_rollback(probe, earlier)
    return dict(winerror=code, launched=False, projectPreserved=True)


def trial(work, archive, app, edition, unavailable, backup_root):
    separate_volumes(backup_root, work)
    role = "editor" if edition == "portable" else "metadata"
    resources = app / "resources/app"
    if pack.checksum(resources / "studio.html") != upgrade.EDITOR_SHA:
        raise ValueError("Unexpected prior editor")
    driver = upgrade.Upgrade(None, work, {})
    driver.executable = app / install_check.WIN_EXE
    driver.drive("seed", upgrade.PREVIOUS)
    observed = [after_exit(app, edition, "seed")]
    earlier = json.loads((work / "earlier.json").read_bytes())
    if edition == "setup":
        reader_exits(driver, work, earlier)
    reacquire(work, archive, app, edition)
    profile, song, snapshot = work / "profile", work / "Performance.mid", backup_root / "snapshot"
    exit_reads = []
    before = recovery.save(app, profile, song, snapshot, installed=edition == "setup", exit_reads=exit_reads)
    digest = before["sha256"]
    if (before["project"] != earlier["project"] or before["version"] != upgrade.PREVIOUS
            or recovery.verify(snapshot, digest) != before):
        raise ValueError("Unverified application or music")

    late_launch = before_launch(work, driver.executable, earlier)
    print(json.dumps(dict(fixture="retry-reader", edition=edition, **late_launch)), flush=True)
    after_read = before_launch(work, driver.executable, earlier, after_read=True)
    print(json.dumps(dict(fixture="retry-final-reader", edition=edition, firstRead=0, **after_read)), flush=True)
    refusal = before_copy(snapshot, digest, work / "new-reader")
    print(json.dumps(dict(fixture="before-copy", edition=edition, **refusal)), flush=True)
    during = during_copy(snapshot, digest, work / "during-copy")
    if during["bytesAtOpen"] != 1024 * 1024:
        raise ValueError("Expected a full megabyte before the reader arrived")
    print(json.dumps(dict(fixture="during-copy", edition=edition, **during)), flush=True)
    final = during_copy(snapshot, digest, work / "last-block", last_block=True)
    size = (snapshot / "application" / install_check.WIN_EXE).stat().st_size
    if not 0 < size - final["bytesAtOpen"] <= 1024 * 1024:
        raise ValueError("Reader missed the last application block")
    print(json.dumps(dict(fixture="last-block", edition=edition, bytesTotal=size, **final)), flush=True)
    late = verification_reader(snapshot, digest, work / "verification-reader")
    print(json.dumps(dict(fixture="verification-reader", edition=edition, **late)), flush=True)
    # A successful open is only a sample. Observe both a quiet interval
    # and a reader which returns after the first three clear reads.
    exe = snapshot / "application" / install_check.WIN_EXE
    start = time.monotonic()
    initial = guard.release_samples(exe, "executable", start)
    with exe.open("rb"):
        repeated = guard.release_samples(exe, "executable", start)
    clear = guard.release_samples(exe, "executable", start)
    if initial["codes"] != [0, 0, 0] or repeated["codes"] != [32] or clear["codes"] != [0, 0, 0]:
        raise ValueError("Unexpected verification reader observations")
    print(json.dumps(dict(fixture="verification-return", edition=edition, initial=initial,
                          repeated=repeated, clear=clear)), flush=True)
    # Allow the file to look clear at the first and last samples, with a
    # controlled second reader at the middle sample. No scheduler races.
    original_probe = guard.exclusive_error
    probes = []

    def returning_reader(path):
        probes.append(path)
        if len(probes) == 2:
            with path.open("rb"):
                return original_probe(path)
        return original_probe(path)

    with patch.object(guard, "exclusive_error", returning_reader):
        recurrence = guard.quiet_samples(exe, "executable", start)
    if (recurrence["codes"] != [0, 32, 0] or recurrence["result"] != "busy again"
            or recovery.verify(snapshot, digest) != before):
        raise ValueError("Intermittent reader was missed or snapshot changed")
    print(json.dumps(dict(fixture="intermittent-reader", edition=edition,
                          recurrence=recurrence, snapshotPreserved=True)), flush=True)
    changed = source_change(snapshot, digest, work / "changed-source")
    print(json.dumps(dict(fixture="source-change", edition=edition, **changed)), flush=True)
    # Only these disposable copies are faulted. Never launch the mixed tree.
    broken = resources / ("studio.html" if role == "editor" else "package.json")
    broken.write_bytes(broken.read_bytes()[:32])
    (resources / "main.cjs").rename(unavailable / "main.cjs")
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

    partial = partial_copy(snapshot, digest, work / "interrupted")
    interrupted = partial_profile(snapshot, digest, work / "profile-copy")
    stopped = work / "profile-copy.partial"
    separate_volumes(snapshot, stopped)

    # Use a new application path and a new user-data folder, with the same
    # earlier-state expectations as the normal installation rollback driver.
    with TemporaryDirectory(dir=pack.BUILD) as name:
        restored = Path(name).resolve(strict=True)
        destination = restored / "fresh"
        separate_volumes(snapshot, restored)
        result = recovery.restore(snapshot, digest, destination)
        again = restored / "second"
        repeated = recovery.restore(snapshot, digest, again)
        if (repeated != before or recovery.verify(destination, digest) != before
                or recovery.verify(again, digest) != before or recovery.verify(snapshot, digest) != before):
            raise ValueError("Second fresh restore disagrees with the original")
        print(json.dumps(dict(fixture="two-restores", edition=edition, sameSnapshot=True,
                              distinctVolumes=True, bothVerified=True)), flush=True)
        if result != before:
            raise ValueError("Recovery changed application or profile contents")
        # Match the existing driver's fixed profile and project locations.
        (destination / "profile").rename(restored / "recovered")
        (destination / "Performance.mid").rename(restored / "Performance.mid")
        (restored / "earlier.json").write_bytes((work / "earlier.json").read_bytes())
        driver.work = restored
        driver.executable = destination / "application" / install_check.WIN_EXE
        driver.drive("rollback", upgrade.PREVIOUS)
        observed.append(after_exit(destination / "application", edition, "rollback"))
        reopened = json.loads((restored / "rollback.json").read_bytes())
        if (reopened != {**earlier, "samples": 3} or state() != damaged
                or recovery.verify(work / "refused.partial", digest) != refused
                or upgrade.profile_digest(work / "interrupted.partial", exclude_session=False) != partial
                or upgrade.profile_digest(stopped, exclude_session=False) != interrupted["sha256"]
                or recovery.review(snapshot, digest, stopped) != interrupted["review"]
                or recovery.verify(snapshot, digest) != before
                or upgrade.profile_digest(destination / "application", exclude_session=False) != before["application"]):
            raise ValueError("Restored project, application or retained original changed")
        print(json.dumps(dict(fixture="independent-recovery", fileRole=role, version=upgrade.PREVIOUS,
                              edition=edition, registeredPathChecked=edition == "setup",
                              projectValidated=True, interruptedProjectBytes=32, partialSha256=partial,
                              partialPreserved=True, reuseRefused=True,
                              profileInterruption=interrupted, seed=earlier, exitReads=exit_reads, observed=observed,
                              drives=dict(application=app.drive, working=work.drive, snapshot=snapshot.drive,
                                          interrupted=stopped.drive, restored=restored.drive, distinctVolumes=True),
                              packageSha256=pack.checksum(archive), launcherAbsent=True,
                              refusal="reader" if role == "editor" else "occupied",
                              readerCode=32 if role == "editor" else None,
                              refusedSha256=refused["sha256"], snapshot=before,
                              restoredSha256=result["sha256"], workingPreserved=True,
                              snapshotPreserved=True, reopened=reopened)), flush=True)


def main():
    if sys.platform != "win32" or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted":
        raise RuntimeError("Hosted Windows fixture only")
    if install_check.check_runner(os.environ) != upgrade.WINDOWS:
        raise RuntimeError("Hosted Windows fixture only")
    pack.BUILD.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=pack.BUILD) as temp:
        downloads = Path(temp).resolve(strict=True)
        upgrade.fetch_previous(upgrade.WINDOWS, downloads)
        for edition in ("portable", "setup"):
            archive, = downloads.glob("*" + upgrade.EDITIONS[edition])
            with TemporaryDirectory(dir=pack.BUILD) as path, patch.dict(os.environ, STUDIO_INSTALL_EDITION=edition):
                work = Path(path).resolve(strict=True)
                with application(work, archive, edition) as app:
                    # Setup can live on C: while the checkout is on D:.
                    # Keep this disposable rename on the installation volume.
                    with (TemporaryDirectory(dir=app.parent, prefix="studio-unavailable-") as stash,
                          TemporaryDirectory(dir=Path(os.environ["LOCALAPPDATA"]), prefix="studio-snapshot-") as root):
                        trial(work, archive, app, edition, Path(stash), Path(root).resolve(strict=True))


if __name__ == "__main__":
    main()
