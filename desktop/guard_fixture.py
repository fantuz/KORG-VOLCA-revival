"""Controlled Windows sharing conflicts in a hosted, disposable text installation."""

import json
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

from . import guard, install_check, upgrade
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
                recheck = guard.observe(paths[index], guard.ROLES[index])
            finally:
                if index == 1:
                    release.join()
    else:
        rc, held = hold_reader(cmd, root, paths[index], guard.ROLES[index], log, delay)
    raw = log.read_bytes()
    rows = guard.parse(raw)
    print(json.dumps(dict(fixture=label, exitCode=rc, readerMs=held, decisions=rows,
                          recheck=recheck)), flush=True)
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
            if ((index == 0 and codes != [0])
                    or (index == 1 and (codes[0] != 32 or codes[-1] != 0))
                    or (index == 2 and (set(codes) != {32} or recheck["samplesMs"][-1] < guard.RECHECK_MS))):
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


def long_reader(root):
    """Known three-second reader. Its later release must leave the gate failed."""
    path = root / "held-after-exit.txt"
    path.write_bytes(b"old")
    paths = {"executable": path}
    with path.open("rb") as reader:
        release = Timer(3, reader.close)
        start = time.monotonic()
        release.start()
        try:
            gate = guard.observe_roles(paths, start=start)
            later = guard.follow_sharing(paths, gate, start)
        finally:
            release.join()
    print(json.dumps(dict(fixture="long-reader", releaseTargetMs=3000, gate=gate, followup=later)), flush=True)
    if (gate[0]["result"] != "still-busy" or set(gate[0]["codes"]) != {32} or guard.released(gate[0])
            or len(later) != 1 or later[0]["result"] != "available" or later[0]["codes"][-1] != 0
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
            files.append(f'Source: "{source.name}"; DestDir: "{folder}"; DestName: "{dest.name}"; Flags: ignoreversion')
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
    if (os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted" or sys.platform != "win32"
            or os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch"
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
        transition_probes(compiler, include, root)
        earlier_roles(root)
        portable_handoff(root)
        late_readers(root)


if __name__ == "__main__":
    main()
