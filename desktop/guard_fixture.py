"""Controlled Windows sharing conflicts in a hosted, disposable text installation."""

import json
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from threading import Timer
import time
from unittest.mock import patch

from . import file_users, guard, install_check, upgrade
from .progress import recording


def wait_for_reader(process, log, role):
    until = time.monotonic() + 30
    marker = f"{guard.MARKER}{role} waiting 1 32"
    while not (log.exists() and marker in guard.decode(log.read_bytes())):
        if process.poll() is not None or time.monotonic() >= until:
            raise RuntimeError("Missing live sharing conflict marker")
        time.sleep(.01)


def hold_reader(command, root, path, role, log, delay, reopen=None):
    """Start timing at the first observed conflict, excluding installer startup."""
    with ExitStack() as extra, path.open("rb") as reader, subprocess.Popen(command, cwd=root) as process:
        try:
            wait_for_reader(process, log, role)
            start = time.monotonic()
            if reopen:
                # A new reader arrives on the next file while Setup waits.
                extra.enter_context(reopen.open("rb"))
            time.sleep(delay / 1000)
            reader.close()
            held = round(1000 * (time.monotonic() - start))
            return process.wait(25), held
        except BaseException:
            if process.poll() is None:
                process.kill()
            raise


def held_boundary(path, start):
    """One extra denial check for the deliberately held metadata fixture only."""
    # A coarse Windows timer can end all 21 probes at 1968 ms. Leave the
    # original gate untouched. Measure the lower bound before the read so a
    # slow call cannot masquerade as having started after the deadline.
    target = start + (guard.RECHECK_MS + 25) / 1000
    time.sleep(max(0, target - time.monotonic()))
    elapsed = int((time.monotonic() - start) * 1000)
    return dict(startedMs=elapsed, code=guard.exclusive_error(path))


def held_through_deadline(row, proof):
    return (row["result"] == "still-busy" and set(row["codes"]) == {32}
            and (row["samplesMs"][-1] >= guard.FINAL_READ_MS
                 or len(row["codes"]) == guard.RECHECK_MS // guard.POLL_MS + 1)
            and proof["startedMs"] >= guard.RECHECK_MS and proof["code"] == 32)


def trial(root, label, index=None, delay=None, denied=False, reopen=False):
    target = root / label
    paths = [target / name for name in FILES]
    log = root / (label + ".log")
    for i, path in enumerate(paths):
        path.parent.mkdir(parents=True, exist_ok=True)
        if denied and i == index:
            # No ACL mutation. A directory cannot be opened as a regular file.
            path.mkdir()
        else:
            path.write_bytes(b"old")
    cmd = [root / "probe.exe", "/SP-", "/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART",
           "/DIR=" + str(target), "/LOG=" + str(log)]
    held = None
    recheck = None
    boundary = None
    if reopen:
        rc, held = hold_reader(cmd, root, paths[0], guard.ROLES[0], log, 80, paths[index])
    elif index is None or denied:
        rc = subprocess.run(cmd, cwd=root, timeout=35).returncode
    elif delay is None:
        with paths[index].open("rb") as reader:
            rc = subprocess.run(cmd, cwd=root, timeout=35).returncode
            # The same refusal can be followed by immediate availability,
            # delayed release, or a lock lasting beyond the observation window.
            if index == 0:
                reader.close()
            if index == 1:
                release = Timer(.25, reader.close)
                release.start()
            try:
                start = time.monotonic()
                recheck = guard.observe(paths[index], guard.ROLES[index])
                if index == 2:
                    boundary = held_boundary(paths[index], start)
            finally:
                if index == 1:
                    release.join()
    else:
        rc, held = hold_reader(cmd, root, paths[index], guard.ROLES[index], log, delay)
    raw = log.read_bytes()
    rows = guard.parse(raw)
    print(json.dumps(dict(fixture=label, exitCode=rc, readerMs=held, decisions=rows,
                          recheck=recheck, **({"boundary": boundary} if boundary else {}))), flush=True)
    if not rows or any(not (p.is_dir() if denied and i == index else p.read_bytes() == b"old")
                       for i, p in enumerate(paths)):
        raise ValueError("Missing probe or changed original")
    result = target / "sample.txt"
    if index is None or delay is not None:
        if (rc != 0 or result.read_bytes() != b"new" or len(rows) != 3
                or any(d["decision"] != "ready" for d in rows)):
            raise ValueError("Available file was not accepted")
        if delay is not None and (rows[index]["attempts"] < 2
                                  or rows[index]["codes"][:-1] != [32] * (rows[index]["attempts"] - 1)):
            raise ValueError("Wrong transient conflict code")
        if delay == 900 and rows[index]["attempts"] <= 5:
            raise ValueError("Extended sharing check was not exercised")
    else:
        errors = [5] * 5 if denied else [32] * guard.SHARING_ATTEMPTS
        if (rc != 7 or result.exists()
                or rows[-1] != guard.decision(guard.ROLES[index], "refused", errors)
                or (guard.BUSY in guard.decode(raw)) == denied):
            raise ValueError("Unexpected refusal or write")
        if reopen and (len(rows) != 2 or rows[0]["codes"][:1] != [32] or rows[0]["decision"] != "ready"):
            raise ValueError("Expected an executable release before the new editor refusal")
        if recheck:
            codes = recheck["codes"]
            if ((index in (0, 1) and not guard.released(recheck, guard.ROLES[index]))
                    or (index == 0 and codes != [0])
                    or (index == 1 and (codes[0] != 32 or codes[-1] != 0))
                    or (index == 2 and not held_through_deadline(recheck, boundary))):
                raise ValueError("Unexpected post-refusal observation")


def staggered(root):
    paths = {role: root / ("sample-" + role) for role in guard.ROLES}
    for path in paths.values():
        path.write_bytes(b"old")
    with paths["executable"].open("rb") as exe, paths["metadata"].open("rb") as meta:
        timers = [Timer(.50, exe.close), Timer(.25, meta.close)]
        for timer in timers:
            timer.start()
        try:
            rows = guard.observe_roles(paths)
        finally:
            for timer in timers:
                timer.join()
    print(json.dumps(dict(fixture="staggered-releases", observations=rows)), flush=True)
    if (not all(guard.released(row, role) for row, role in zip(rows, paths, strict=True))
            or [row["codes"][0] for row in rows] != [32, 0, 32]
            or rows[2]["samplesMs"][-1] >= rows[0]["samplesMs"][-1]
            or any(p.read_bytes() != b"old" for p in paths.values())):
        raise ValueError("Role release observations incomplete")


def resource_reader(root):
    """Compare Restart Manager with a known reader in a separate process."""
    path = root / "resource-reader.txt"
    path.write_bytes(b"old")
    helper = """import sys
with open("resource-reader.txt", "rb") as reader:
    print("ready", flush=True)
    sys.stdin.buffer.read(1)
"""
    with subprocess.Popen([sys.executable, "-I", "-c", helper], cwd=root,
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as reader:
        try:
            if reader.stdout.readline().strip() != b"ready":
                raise ValueError("Resource reader failed to start")
            code = guard.exclusive_error(path)
            known = file_users.test_processes(os.getpid(), reader.pid)
            during = file_users.snapshot(path, known=known)
        finally:
            reader.stdin.close()
        if reader.wait(timeout=10) != 0:
            raise ValueError("Resource reader failed to close")
    after = file_users.snapshot(path, known=known)
    released = guard.observe(path, "editor")
    print(json.dumps(dict(fixture="resource-reader", readerCode=code, during=during,
                          after=after, recheck=released)), flush=True)
    if code != 32 or not guard.released(released, "editor") or path.read_bytes() != b"old":
        raise ValueError("Unexpected file access during resource observation")


def late_reader(root, release_ms=6890):
    """Measure a controlled late release relative to the unchanged two-second refusal."""
    path = root / f"late-reader-{release_ms}.txt"
    path.write_bytes(b"old")
    paths = {"executable": path}
    with path.open("rb") as reader:
        release = Timer(release_ms / 1000, reader.close)
        start = time.monotonic()
        release.start()
        try:
            gate, = guard.observe_roles(paths, start=start)
            later, = guard.follow_sharing(paths, [gate], start)
        finally:
            release.join()
    window = guard.release_window(gate, later)
    print(json.dumps(dict(fixture="late-window", releaseTargetMs=release_ms, gate=gate,
                          followup=later, window=window)), flush=True)
    if not window or guard.released(gate) or path.read_bytes() != b"old":
        raise ValueError("Expected an unchanged refusal and a separate release observation")


def long_reader(root):
    """Known three-second reader. Its later release must leave the gate failed."""
    path = root / "held-after-exit.txt"
    path.write_bytes(b"old")
    paths = {"executable": path}
    known = file_users.test_processes(os.getpid())
    idle = file_users.idle(paths, known)
    with path.open("rb") as reader:
        release = Timer(3, reader.close)
        start = time.monotonic()
        release.start()
        try:
            gate = guard.observe_roles(paths, start=start)
            with ThreadPoolExecutor(max_workers=1) as pool:
                users = pool.submit(file_users.after_conflict, paths, gate, start, known)
                later, samples = file_users.follow_during(paths, gate, start, known, guard.follow_sharing)
                during = users.result()
            after = file_users.after_release(paths, during, later, start, known)
            for sample in after:
                sample["controlComparison"] = file_users.control_comparison(idle, samples, sample)
                sample["recheck"] = guard.release_samples(path, "executable", start)
            with path.open("rb"):
                reacquired = guard.release_samples(path, "executable", start)
        finally:
            release.join()
    print(json.dumps(dict(fixture="long-reader", reacquired=reacquired, releaseTargetMs=3000, gate=gate, followup=later,
                          idle=idle, during=during, samples=samples, after=after)), flush=True)
    if (gate[0]["result"] != "still-busy" or set(gate[0]["codes"]) != {32} or guard.released(gate[0])
            or len(later) != 1 or later[0]["result"] != "available" or later[0]["codes"][-1] != 0
            or len(after) != 1 or after[0]["recheck"]["codes"] != [0, 0, 0]
            or reacquired["result"] != "busy again" or reacquired["codes"] != [32]
            or after[0]["firstFreeMs"] != later[0]["samplesMs"][-1]
            or later[0]["samplesMs"][0] <= gate[0]["samplesMs"][-1]
            or path.read_bytes() != b"old"):
        raise ValueError("Long reader did not survive the initial gate and clear afterward")


FILES = ("VolcaRevivalStudio.exe", "resources/app/studio.html", "resources/app/package.json")


def text_tree(root, label):
    paths = {role: root / name for role, name in zip(guard.ROLES, FILES, strict=True)}
    for role, path in paths.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes((label + "-" + role).encode("ascii"))
    return paths


def earlier_roles(root):
    """Try reopening two previously checked files while Setup waits for the third."""
    target = root / "reserved"
    paths = text_tree(target, "prior")
    before = upgrade.profile_digest(target)
    log = root / "reserved.log"
    cmd = [root / "probe.exe", "/SP-", "/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART",
           "/DIR=" + str(target), "/LOG=" + str(log)]
    with paths["metadata"].open("rb"), subprocess.Popen(cmd, cwd=root) as process:
        try:
            wait_for_reader(process, log, "metadata")
            during = {k: guard.exclusive_error(paths[k]) for k in ("executable", "editor")}
            rc = process.wait(25)
        finally:
            if process.poll() is None:
                process.kill()
    after = {k: guard.exclusive_error(p) for k, p in paths.items()}
    rows = check_transition(log.read_bytes(), 2, True)
    if (rc != 7 or list(during.values()) != [32, 32] or any(after.values())
            or upgrade.profile_digest(target) != before):
        raise ValueError("Earlier reads were not reserved, released or preserved")
    print(json.dumps(dict(fixture="reserved-during-metadata", exitCode=rc, during=during,
                          after=after, decisions=rows, originalIntact=True)), flush=True)


def portable_handoff(root):
    """Recreate a rollback exit, observe release, then let another reader take the same file."""
    current, profile, snapshot = (root / name for name in ("Current", "profile", "snapshot"))
    paths = text_tree(current, "prior")
    before = upgrade.profile_digest(current)
    profile.mkdir()
    song = profile / "song.json"
    song.write_bytes(b'{"steps":[1,4,9]}')
    saved = upgrade.copy_profile(profile, snapshot)
    newer = root / "upgrade"
    text_tree(newer, "next")
    updated = upgrade.profile_digest(newer)

    def swap(candidate, step):
        install_check.replace_folder(candidate, current, step, check_portable=True)

    swap(newer, 1)
    song.write_bytes(b'{"steps":[2,3,5]}')
    changed = upgrade.profile_digest(profile)
    swap(root / "previous-1", 2)
    restored = root / "restored"
    upgrade.copy_profile(snapshot, restored, saved)
    if upgrade.profile_digest(current) != before or changed == saved:
        raise ValueError("Unconfirmed portable rollback")

    with paths["executable"].open("rb") as first:
        timer = Timer(4.25, first.close)
        start = time.monotonic()
        timer.start()
        try:
            gate = guard.observe_roles(paths, start=start)
            later = guard.follow_sharing(paths, gate, start)
        finally:
            timer.join()
    if (gate[0]["result"] != "still-busy" or set(gate[0]["codes"]) != {32}
            or not all(guard.released(row, row["fileRole"]) for row in gate[1:])
            or len(later) != 1 or later[0]["result"] != "available" or later[0]["codes"][-1] != 0
            or later[0]["samplesMs"][-1] < 4250):
        raise ValueError("Expected a late release after the original refusal")

    def verify_profiles():
        if (upgrade.profile_digest(snapshot) != saved or upgrade.profile_digest(restored) != saved
                or upgrade.profile_digest(profile) != changed):
            raise ValueError("Original snapshot or working profile changed")

    # A successful follow-up read cannot authorize a swap. Require an
    # independent request, and check the actual files before retiring Current.
    retry = root / "previous-2"
    progress = root / "portable.jsonl"
    with paths["executable"].open("rb"):
        try:
            with recording(progress, "Windows-X64", os.environ["GITHUB_SHA"], "portable"):
                swap(retry, 3)
        except PermissionError:
            pass
        else:
            raise ValueError("A second reader failed to block the swap")
        records = [json.loads(line) for line in progress.read_text(encoding="utf-8").splitlines()]
        samples = [r for r in records if r["phase"] == "portable-probe"]
        if (len(samples) != 41 or any(r["winerror"] != 32 or r["fileRole"] != "executable" for r in samples)
                or samples[-1]["state"] != "refused" or records[-1]["state"] != "failed"
                or (root / "previous-3").exists() or upgrade.profile_digest(current) != before
                or upgrade.profile_digest(retry) != updated):
            raise ValueError("Unconfirmed portable refusal or partial replacement")
        verify_profiles()
    swap(retry, 3)
    verify_profiles()
    if (upgrade.profile_digest(current) != updated or upgrade.profile_digest(root / "previous-3") != before):
        raise ValueError("Portable retry did not preserve the retired tree")
    print(json.dumps(dict(fixture="portable-handoff", releaseTargetMs=4250, gate=gate, followup=later,
                          secondReaderCodes=[r["winerror"] for r in samples], refusal=samples[-1]["state"],
                          originalIntact=True, snapshotSha256=saved, restoredSha256=upgrade.profile_digest(restored),
                          workingProfilePreserved=True, retryAfterRefusal=True)), flush=True)


def check_transition(raw, index, refused):
    """Verify the actual prefix of the probe log, including every waiting code."""
    rows = guard.parse(raw)
    expected = 1 + index if refused else len(FILES)
    if len(rows) != expected or (guard.BUSY in guard.decode(raw)) != refused:
        raise ValueError("Unexpected transition marker")
    for i, row in enumerate(rows):
        terminal = refused and i == index
        if i == index:
            codes = [32] * guard.SHARING_ATTEMPTS if terminal else [32] * (len(row["codes"]) - 1) + [0]
            if len(codes) < 2:
                raise ValueError("Expected a real conflict followed by release")
        else:
            codes = [0]
        if row != guard.decision(guard.ROLES[i], "refused" if terminal else "ready", codes):
            raise ValueError("Unexpected lock sequence")
    return rows


# Only the text installers contain this handler. Inno runs event attributes
# before the main CurStepChanged, so the fixture opens a real reader after
# PrepareToInstall without relying on log buffering or a particular race time.
LATE_READER = r"""
<event('CurStepChanged')>
procedure InjectReader(Step: TSetupStep);
var
  FileName, Role: String;
  Reader: Integer;
begin
  if Step <> ssInstall then Exit;
  Role := ExpandConstant('{param:FixtureReader|}');
  if Role = 'executable' then
    FileName := '{app}\VolcaRevivalStudio.exe'
  else if Role = 'editor' then
    FileName := '{app}\resources\app\studio.html'
  else if Role = 'metadata' then
    FileName := '{app}\resources\app\package.json'
  else
    Exit;
  Reader := StudioOpen(ExpandConstant(FileName), $80000000, 1, 0, 3, 0, 0);
  if Reader = -1 then Abort;
  // Process-scoped fixture handle. It survives until this installer exits.
  Log('Fixture reader opened after preparation');
end;

// Install an actual reader after both successful preflights, just before
// Inno tries to replace the selected file. No callback in this fixture
// aborts a successful reader acquisition or pretends to fail the copy.
procedure FixtureBegin;
var
  Name, Role: String;
  Reader, Probe, Code: Integer;
begin
  StudioBeginFile;
  Role := StudioFileRole;
  if (Role = '') or (Role <> ExpandConstant('{param:DuringCopy|}')) then Exit;
  Name := ExpandConstant(CurrentFilename);
  Reader := StudioOpen(Name, $80000000, 1, 0, 3, 0, 0);
  if Reader = -1 then Exit;
  Probe := StudioOpen(Name, $80000000, 0, 0, 3, 0, 0);
  if Probe = -1 then
  begin
    Code := DLLGetLastError;
    Log('Fixture promotion reader: ' + Role + ' ' + IntToStr(Code));
  end
  else
    StudioClose(Probe);
end;
"""


def setup_arrival(root, target, version, role, visit):
    """Check a reader acquired between both passes of the production guard."""
    log = target.parent / f"blocked-{visit}.log"
    command = [root / (version + ".exe"), "/SP-", "/VERYSILENT", "/SUPPRESSMSGBOXES",
               "/NORESTART", "/DIR=" + str(target)]
    rc = subprocess.run([*command, "/LOG=" + str(log), "/FixtureReader=" + role],
                        cwd=root, timeout=35).returncode
    raw = log.read_bytes()
    start, final = guard.parse(raw), guard.parse(raw, final=True)
    ready = [guard.decision(k, "ready", [0]) for k in guard.ROLES]
    refused = guard.decision(role, "refused", [32] * guard.SHARING_ATTEMPTS)
    if (not rc or start != ready or final != ready[:guard.ROLES.index(role)] + [refused]
            or "Fixture reader opened after preparation" not in guard.decode(raw)
            or guard.BUSY not in guard.decode(raw)):
        raise ValueError("New reader did not block Setup at the final check")

    def retry():
        after = log.with_suffix(".retry.log")
        subprocess.run([*command, "/LOG=" + str(after)], cwd=root, timeout=35, check=True)
        data = after.read_bytes()
        if guard.parse(data) != ready or guard.parse(data, final=True) != ready:
            raise ValueError("Missing double check on the explicit retry")

    return retry, dict(exitCode=rc, initial=start, final=final)


def portable_arrival(target, candidate, role, visit, after_retire):
    """Acquire a new file reader at the real readiness event in this fixture only."""
    index = guard.ROLES.index(role)
    action = "promote" if after_retire else "retire"
    trigger = ("portable-final", "ready") if after_retire else ("portable-probe", "ready")
    opened, blocked = [], []
    expected = upgrade.profile_digest(candidate)

    def swap():
        install_check.replace_folder(candidate, target, visit, check_portable=True)

    with ExitStack() as readers:
        def observe(phase, state, **details):
            if (phase, state) == trigger and (not after_retire or details.get("action") == "retired"):
                opened.append(readers.enter_context(((candidate if after_retire else target) / FILES[index]).open("rb")))
            if phase == "portable-final" and state == "refused":
                blocked.append(details)

        with patch.object(install_check, "event", side_effect=observe):
            try:
                swap()
            except PermissionError:
                pass
            else:
                raise ValueError("Portable replacement accepted a late reader")
        if (len(opened) != 1 or blocked != [dict(action=action, fileRole=role, winerror=32)]
                or upgrade.profile_digest(candidate) != expected
                or (candidate.parent / f"previous-{visit}").exists()):
            raise ValueError("Portable replacement failed to preserve the candidate or restore Current")
    return swap, dict(blocked=blocked[0], restoredAfterRetire=after_retire)


def late_readers(root):
    """Every stage and role pair must refuse, preserve three independent copies, then retry."""
    for package in ("setup", "portable"):
        for sequence in range(3):
            folder = root / f"late-{package}-{sequence}"
            target, profile, snapshot = (folder / name for name in ("Current", "profile", "snapshot"))
            text_tree(target, "prior")
            project = folder / "external.song"
            song = b'{"notes":[3,8,12]}'
            project.write_bytes(song)
            profile.mkdir()
            draft = profile / "draft.json"
            draft.write_bytes(song)
            saved = upgrade.copy_profile(profile, snapshot)
            draft.write_bytes(b'{"notes":[2,9,13]}')
            working = upgrade.profile_digest(profile)

            def verify(digest):
                if (upgrade.profile_digest(target) != digest or project.read_bytes() != song
                        or upgrade.profile_digest(profile) != working or working == saved
                        or upgrade.profile_digest(snapshot) != saved):
                    raise ValueError("Unexpected application, project, profile or snapshot change")

            for i, (stage, version) in enumerate((("upgrade", "next"), ("rollback", "prior"), ("retry", "next"))):
                before = upgrade.profile_digest(target)
                candidate = folder / f"candidate-{i}"
                text_tree(candidate, version)
                after = upgrade.profile_digest(candidate)
                role = guard.ROLES[(i + sequence) % 3]
                if package == "setup":
                    retry, evidence = setup_arrival(root, target, version, role, i + 1)
                else:
                    retry, evidence = portable_arrival(target, candidate, role, i + 1, i != sequence)
                verify(before)
                retry()
                verify(after)
                if stage == "rollback":
                    upgrade.copy_profile(snapshot, folder / "restored", saved)
                if i and upgrade.profile_digest(folder / "restored") != saved:
                    raise ValueError("Rollback failed to retain the isolated profile copy")
                print(json.dumps(dict(fixture="late-reader", package=package, sequence=sequence, stage=stage,
                                      fileRole=role, originalIntact=True, projectPreserved=True,
                                      workingProfilePreserved=True, snapshotSha256=saved,
                                      retryAfterRefusal=True, **evidence)), flush=True)


def blocked_setup_copy(root, folder, target, version, role):
    """After two ready probes, let Inno encounter the active reader itself."""
    command = [root / (version + ".exe"), "/SP-", "/VERYSILENT", "/SUPPRESSMSGBOXES",
               "/NORESTART", "/DIR=" + str(target)]
    log = folder / "blocked.log"
    rc = subprocess.run([*command, "/LOG=" + str(log), "/DuringCopy=" + role],
                        cwd=root, timeout=35).returncode
    raw = log.read_bytes()
    placed = guard.placements(raw)
    ready = [guard.decision(k, "ready", [0]) for k in guard.ROLES]
    if (rc not in (4, 5) or guard.parse(raw) != ready or guard.parse(raw, final=True) != ready
            or f"Fixture promotion reader: {role} 32" not in guard.decode(raw)
            or placed.get(role) != "interrupted" or guard.BUSY in guard.decode(raw)):
        raise ValueError(f"Unconfirmed Inno copy conflict for {role}, exit {rc}, placement {placed}")

    def retry():
        after = folder / "retry.log"
        subprocess.run([*command, "/LOG=" + str(after)], cwd=root, timeout=35, check=True)
        data = after.read_bytes()
        if (not guard.confirmed(guard.parse(data), guard.parse(data, final=True))
                or guard.placements(data) != dict.fromkeys(guard.ROLES, "complete")):
            raise ValueError("Unconfirmed Setup retry after placement conflict")

    return retry, dict(exitCode=rc, initialReady=True, finalReady=True,
                       placement=placed, readerCode=32)


def blocked_portable_copy(target, candidate, role):
    """Open a real child after the last readiness event. Run the original rename."""
    events = []
    name = FILES[guard.ROLES.index(role)]
    ready, attempts = [], []
    original = Path.rename
    expected = upgrade.profile_digest(candidate)
    before = upgrade.profile_digest(target)

    def swap():
        install_check.replace_folder(candidate, target, 1, check_portable=True)

    with ExitStack() as readers:
        def observe(phase, state, **details):
            if phase == "portable-final" and state == "ready":
                ready.append(details["action"])
            if phase == "portable-placement" and state == "refused":
                events.append(details)

        def rename(source, dest):
            if source == candidate and dest == target:
                if ready != ["retire", "retired", "promote"] or attempts:
                    raise ValueError("Expected one real promotion after the last check")
                readers.enter_context((source / name).open("rb"))
                attempts.append(True)
            return original(source, dest)

        with patch.object(Path, "rename", rename), patch.object(install_check, "event", side_effect=observe):
            try:
                swap()
            except PermissionError:
                pass
            else:
                raise ValueError("Portable swap missed a new promotion reader")
    if (attempts != [True] or len(events) != 1 or events[0]["action"] not in ("blocked", "promoted")
            or events[0]["fileRole"] != role or events[0]["winerror"] != 32
            or upgrade.profile_digest(candidate) != expected or upgrade.profile_digest(target) != before):
        raise ValueError("Unconfirmed portable copy conflict or restoration")
    return swap, dict(placement=events[0], finalReady=True, readerCode=32)


def occupied_promotion(target, candidate):
    """Race a nonempty destination against promotion. Neither tree may be merged."""
    original = Path.rename
    before, after = map(upgrade.profile_digest, (target, candidate))
    retired = target.parent / "previous-1"
    unknown = target / "other.txt"
    events = []

    def rename(source, dest):
        if source == candidate and dest == target:
            target.mkdir()
            unknown.write_bytes(b"other application")
        return original(source, dest)

    def observe(phase, state, **details):
        if phase == "portable-placement" and state == "preserved":
            events.append(details["action"])

    with patch.object(Path, "rename", rename), patch.object(install_check, "event", side_effect=observe):
        try:
            install_check.replace_folder(candidate, target, 1, check_portable=True)
        except FileExistsError:
            pass
        else:
            raise ValueError("Occupied destination accepted")
    if (events != ["retired"] or upgrade.profile_digest(retired) != before
            or upgrade.profile_digest(candidate) != after or list(target.iterdir()) != [unknown]
            or unknown.read_bytes() != b"other application"):
        raise ValueError("Occupied destination or recoverable trees changed")


def promotion_conflicts(root):
    for i, (visit, version) in enumerate((("upgrade", "next"), ("rollback", "prior"), ("retry", "next"))):
        old = "next" if version == "prior" else "prior"
        for package in ("setup", "portable", "occupied"):
            roles = (None,) if package == "occupied" else guard.ROLES
            for role in roles:
                folder = root / f"promotion-{package}-{visit}-{role}"
                target, candidate, saved, profile, snapshot = (
                    folder / name for name in ("Current", "candidate", "backup", "profile", "snapshot"))
                text_tree(target, old)
                text_tree(candidate, version)
                before = upgrade.copy_profile(target, saved)
                expected = upgrade.profile_digest(candidate)
                profile.mkdir()
                project = folder / "song.json"
                song = b'{"steps":[1,5,7]}'
                project.write_bytes(song)
                draft = profile / "draft"
                draft.write_bytes(song)
                saved_profile = upgrade.copy_profile(profile, snapshot)
                draft.write_bytes(b'{"steps":[1,6]}')
                working = upgrade.profile_digest(profile)

                def verify():
                    if (upgrade.profile_digest(saved) != before or project.read_bytes() != song
                            or upgrade.profile_digest(profile) != working or working == saved_profile
                            or upgrade.profile_digest(snapshot) != saved_profile):
                        raise ValueError("Rollback copy, external project or profile changed")

                shared = dict(stage=visit, rollbackSha256=before, workingProfilePreserved=True,
                              projectPreserved=True, snapshotSha256=saved_profile)
                if package == "occupied":
                    occupied_promotion(target, candidate)
                    verify()
                    print(json.dumps(dict(fixture="occupied-promotion", package="portable",
                                          destinationPreserved=True, candidatePreserved=True,
                                          retiredSha256=upgrade.profile_digest(folder / "previous-1"),
                                          **shared)), flush=True)
                    continue
                if package == "setup":
                    retry, evidence = blocked_setup_copy(root, folder, target, version, role)
                else:
                    retry, evidence = blocked_portable_copy(target, candidate, role)
                verify()
                # A failing Inno copy may follow successful replacements. Never
                # assume the original folder is usable or restore over that tree.
                original_intact = target.exists() and upgrade.profile_digest(target) == before
                restored = upgrade.copy_profile(saved, folder / "restored", before)
                retry()
                verify()
                if upgrade.profile_digest(target) != expected or upgrade.profile_digest(folder / "restored") != before:
                    raise ValueError("Unverified copy or failed explicit retry")
                print(json.dumps(dict(fixture="promotion-reader", package=package, fileRole=role,
                                      originalIntact=original_intact, restoredSha256=restored,
                                      retryAfterRefusal=True, **shared, **evidence)), flush=True)


def transition_probes(compiler, include, root):
    """Run two text-only installers against the same three destinations in each sequence."""
    def content(version, role):
        return (version + "-" + role).encode("ascii")

    for version in ("prior", "next"):
        files = []
        for name, role in zip(FILES, guard.ROLES, strict=True):
            source = root / (version + "-" + role + ".txt")
            source.write_bytes(content(version, role))
            dest = Path(name)
            folder = Path("{app}") / dest.parent
            files.append(f'Source: "{source.name}"; DestDir: "{folder}"; DestName: "{dest.name}"; '
                         'Flags: ignoreversion; BeforeInstall: FixtureBegin; AfterInstall: StudioEndFile')
        script = root / (version + ".iss")
        script.write_text(rf"""[Setup]
AppName=Studio transition fixture
AppVersion=1
DefaultDirName={root / 'Fixture destination'}
UsePreviousAppDir=no
PrivilegesRequired=lowest
CloseApplications=no
RestartApplications=no
Uninstallable=no
OutputDir=.
OutputBaseFilename={version}
[Files]
""" + "\n".join(files) + f'\n#include "{include}"\n' + LATE_READER, encoding="utf-8-sig")
        subprocess.run([compiler, "/Qp", script], cwd=root, timeout=45, check=True)

    # Rotate the held role and delay. Each stage sees a short, extended
    # and persistent conflict. Each role occurs once per stage and delay.
    for sequence in range(3):
        target = root / f"transition-{sequence}"
        paths = [target / name for name in FILES]
        old = "prior"
        for path, role in zip(paths, guard.ROLES, strict=True):
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content(old, role))
        project = target / "test-project.json"
        original = b'{"fixture":"unchanged","steps":[1,4,9]}'
        project.write_bytes(original)

        def verify(label):
            if (project.read_bytes() != original or
                    [p.read_bytes() for p in paths] != [content(label, role) for role in guard.ROLES]):
                raise ValueError("Unexpected write or partial transition")

        for stage, (label, version) in enumerate((("upgrade", "next"), ("rollback", "prior"), ("retry", "next"))):
            i = (sequence + stage) % 3
            role = guard.ROLES[i]
            delay = (120, 780, None)[(sequence + 2 * stage) % 3]
            log = root / f"transition-{sequence}-{label}.log"
            cmd = [root / (version + ".exe"), "/SP-", "/VERYSILENT", "/SUPPRESSMSGBOXES",
                   "/NORESTART", "/DIR=" + str(target), "/LOG=" + str(log)]
            verify(old)
            if delay is None:
                with paths[i].open("rb"):
                    rc = subprocess.run(cmd, cwd=root, timeout=35).returncode
                    if rc != 7:
                        raise ValueError("Expected a blocked replacement")
                    verify(old)
                held = None
            else:
                rc, held = hold_reader(cmd, root, paths[i], role, log, delay)
                if rc != 0:
                    raise ValueError("Unexpected transient lock refusal")
            rows = check_transition(log.read_bytes(), i, delay is None)
            if delay == 780 and rows[i]["attempts"] <= 5:
                raise ValueError("Expected extended sharing retries")
            if delay is None:
                verify(old)
                # An explicit new install after closing the controlled reader.
                retry_log = log.with_suffix(".unlocked.log")
                subprocess.run([*cmd[:-1], "/LOG=" + str(retry_log)], cwd=root, check=True, timeout=35)
                if guard.parse(retry_log.read_bytes()) != [guard.decision(r, "ready", [0]) for r in guard.ROLES]:
                    raise ValueError("Unconfirmed unlocked probe")
            verify(version)
            print(json.dumps(dict(fixture="transition", sequence=sequence, stage=label, fileRole=role,
                                  targetMs=delay, readerMs=held, exitCode=rc, decisions=rows,
                                  retryAfterRefusal=delay is None, projectPreserved=True,
                                  before=old, after=version)), flush=True)
            old = version


def main():
    from .install_check import approved_event
    if (os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted" or sys.platform != "win32"
            or not approved_event(os.environ)
            or os.environ.get("GITHUB_REF") != "refs/heads/main"):
        raise RuntimeError("Hosted Windows fixture only")
    compiler = shutil.which("ISCC.exe") or Path(os.environ["ProgramFiles(x86)"]) / "Inno Setup 6/ISCC.exe"
    include = Path("desktop/install_guard.iss").resolve(strict=True)
    with tempfile.TemporaryDirectory(dir=os.environ["RUNNER_TEMP"]) as temp:
        root = Path(temp).resolve(strict=True)
        (root / "sample.txt").write_bytes(b"new")
        script = root / "probe.iss"
        script.write_text(rf"""[Setup]
AppName=Studio guard fixture
AppVersion=1
DefaultDirName={root / 'Test destination'}
UsePreviousAppDir=no
PrivilegesRequired=lowest
Uninstallable=no
OutputDir=.
OutputBaseFilename=probe
[Files]
Source: "sample.txt"; DestDir: "{{app}}"
#include "{include}"
""", encoding="utf-8-sig")
        subprocess.run([compiler, "/Qp", script], cwd=root, timeout=45, check=True)
        for i, role in enumerate(guard.ROLES):
            trial(root, "held-" + role, i)
        trial(root, "denied-metadata", 2, denied=True)
        for i, delay in enumerate((80, 300, 900)):
            trial(root, "reader-" + str(delay), i, delay)
        trial(root, "unlocked")
        trial(root, "editor-opened-during-setup", 1, reopen=True)
        staggered(root)
        long_reader(root)
        for release_ms in (6735, 6750, 6890):
            late_reader(root, release_ms)
        resource_reader(root)
        transition_probes(compiler, include, root)
        earlier_roles(root)
        portable_handoff(root)
        late_readers(root)
        promotion_conflicts(root)


if __name__ == "__main__":
    main()
