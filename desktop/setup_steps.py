"""One guarded Windows setup visit per Actions step on the same disposable host."""

from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from threading import Event
import time

from . import install_check as checks
from . import file_users, guard, pack, release, upgrade
from .progress import event, phase, recording

# Each deadline covers a bounded visit, excluding the separate upload.
DEADLINES = {"prepare": 240, "clean": 360, "seed": 300, "busy": 200, "update": 360,
             "rollback": 165, "restore": 220, "retry": 300, "restart": 180, "remove": 210}
STEPS = list(DEADLINES)
RUNNER = upgrade.WINDOWS
GUARD = guard.BUSY
# Run the no-reader controls in both orders, always on a fresh copy of the
# original snapshot. The two reader tests stay last and cannot affect them.
LAUNCH_ONLY = {"launch-only", "launch-repeat"}
REOPENS = {"launch-only": "launched-only", "reopen-only": "reopened-only",
           "reopen-repeat": "reopened-repeat", "launch-repeat": "launched-repeat",
           "reopen-reader": "reopened-reader", "reopen": "reopened"}
CONTROL_SECONDS = (guard.SHARING_ATTEMPTS - 1) * .150  # Setup's eight waits
EXIT_ORDER = ["seed", *REOPENS, *upgrade.STAGES[1:]]
# Keep the six upgrade exits distinct from the previous-version controls.
EXIT_COUNTS = dict(zip(STEPS, [0, 0, 1, 1, 3, 3, 4, 5, 6, 6], strict=True))
for _step in STEPS[STEPS.index("busy"):]:
    EXIT_COUNTS[_step] += len(REOPENS)


def read_exit_stamp(stamp):
    # On Windows a newly renamed timestamp can be visible just before its
    # writer releases it. Only retry this test marker, never a program file.
    # The delay is included in observerDelayMs rather than backdated.
    for attempt in range(6):
        try:
            return int(stamp.read_text(encoding="ascii"))
        except PermissionError:
            if attempt == 5:
                raise
            # Six reads still bound the check. Back off when an external
            # reader outlasts the first few polls (310 ms total sleep).
            time.sleep(.01 * 2**attempt)


def exit_version(stage):
    return upgrade.PREVIOUS if stage in REOPENS or stage in ("seed", "rollback") else pack.VERSION


def valid_exit_times(item):
    # app.close() can resolve before the child exits. Both events must
    # complete within the driver's 20 s close timeout.
    closed, returned = item["appClosedMs"], item["driverDoneMs"]
    return (type(closed) is int and type(returned) is int and returned >= 0
            and -20000 <= closed <= min(20000, returned))


def verify_exit_reads(readings, *, through=None):
    expected = EXIT_ORDER if through is None else EXIT_ORDER[:EXIT_COUNTS[through]]
    if not isinstance(readings, list) or len(readings) != len(expected):
        raise ValueError("Incomplete Windows exit reads")
    for stage, item in zip(expected, readings, strict=True):
        if (not isinstance(item, dict)
                or set(item) != {"stage", "version", "observerDelayMs", "appClosedMs", "driverDoneMs",
                                 "files", "lastAvailableMs"}
                or item["stage"] != stage or item["version"] != exit_version(stage)
                or type(item["observerDelayMs"]) is not int or item["observerDelayMs"] < 0
                or not valid_exit_times(item)
                or type(item["lastAvailableMs"]) is not int
                or not isinstance(item["files"], list) or len(item["files"]) != len(guard.ROLES)
                or not all(guard.released(row, role) for row, role in zip(item["files"], guard.ROLES, strict=True))
                or item["lastAvailableMs"] != item["observerDelayMs"] + max(
                    row["samplesMs"][-1] for row in item["files"])):
            raise ValueError("Unverified Windows exit reads")


def final_launch_read(executable):
    """Check after installed-file hashing and before the retry driver starts."""
    code = guard.exclusive_error(executable)
    start = time.monotonic()
    event("final-launch-read", "refused" if code else "available", winerror=code)
    if code:
        raise RuntimeError(f"Reader appeared during retry verification ({code})")
    return start


def retry_readiness(frame):
    """Durations from the retry driver clock. No device or process identifiers."""
    if len(frame) != 16 or frame[:4] != b"VR47":
        return None
    ui, project, audio = (int.from_bytes(frame[n:n + 4], "little") for n in (4, 8, 12))
    if not 0 <= ui <= project <= 150000 or (audio != 0xffffffff and not project <= audio <= 150000):
        return None
    return dict(signalToUiMs=ui, signalToProjectMs=project,
                signalToAudioMs=None if audio == 0xffffffff else audio)


def retry_reader(driver, editor):
    """Hold a read-only handle across the disposable retry project checks."""
    if driver.stdout.read(4) != b"UI48":
        return None
    before = guard.exclusive_error(editor)
    with editor.open("rb"):
        during = guard.exclusive_error(editor)
        driver.stdin.write(b"R")
        # This is the only reply. Signal EOF immediately so a Windows pipe
        # cannot keep the driver alive while the observer waits for exit.
        driver.stdin.close()
        if driver.stdout.read(4) != b"END8":
            return None
    return dict(beforeCode=before, readerCode=during, afterCode=guard.exclusive_error(editor))


class ObservedUpgrade(upgrade.Upgrade):
    """Observe the installed files as soon as Node sees the Electron child exit."""

    def __init__(self, *args, app, readings):
        super().__init__(*args)
        self.app = app
        self.readings = readings

    def identify_driver(self, driver):
        # While Electron is live the test sends its main process ID on
        # a private pipe. A missing frame leaves every match uncertain.
        frame = driver.stdout.read(8)
        if len(frame) == 8 and frame[:4] == b"VR31":
            electron = int.from_bytes(frame[4:], "little")
            if electron and driver.poll() is None:
                if getattr(self, "launch_start", None) is not None:
                    self.first_signal = time.monotonic()
                known = file_users.test_processes(os.getpid(), driver.pid, electron)
                if driver.poll() is None:
                    self.known = known
        if getattr(self, "launch_start", None) is not None and self.first_signal is not None:
            self.reader_control = retry_reader(driver, Path(self.executable).parent / "resources" / "app" / "studio.html")
            self.readiness = retry_readiness(driver.stdout.read(16))
        # Discard any unrelated output. The driver's diagnostics use stderr.
        while driver.stdout.read(8192):
            pass

    def run_driver(self, phase, version):
        args = ["node", upgrade.DRIVER, self.executable, self.work, version, phase]
        env = dict(os.environ, STUDIO_SETUP_OBSERVER="pipe")
        self.first_signal = self.readiness = self.reader_control = None
        self.launch_start = final_launch_read(self.executable) if phase == "retry" else None
        extra = {"stdin": subprocess.PIPE} if phase == "retry" else {}
        with subprocess.Popen(args, env=env, stdout=subprocess.PIPE, **extra) as driver:
            with ThreadPoolExecutor(max_workers=1) as pool:
                reader = pool.submit(self.identify_driver, driver)
                try:
                    status = driver.wait(timeout=150)
                except subprocess.TimeoutExpired:
                    driver.kill()
                    raise
                reader.result()
            if self.launch_start is not None:
                elapsed = None if self.first_signal is None else round(1000 * (self.first_signal - self.launch_start))
                event("retry-heartbeat", "observed" if elapsed is not None else "unknown",
                      launchToSignalMs=elapsed)
                event("retry-readiness", "observed" if self.readiness else "unknown",
                      **(self.readiness or {}))
                event("retry-project-reader", "observed" if self.reader_control else "unknown",
                      **(self.reader_control or {}))
                if not status and (not self.reader_control or self.reader_control["readerCode"] != 32):
                    raise ValueError("Missing controlled reader during retry project verification")
                if not status and not self.readiness:
                    raise ValueError("Missing retry UI and project readiness evidence")
            if status:
                raise subprocess.CalledProcessError(status, args)

    def observe_exit(self, stamp, done):
        # Start watching before Electron starts. The stamp is published with
        # an atomic rename. A driver failure cannot leave a watcher spinning.
        while not stamp.is_file():
            if done.wait(.01) and not stamp.is_file():
                raise ValueError("Missing Windows exit timestamp")
        observed = read_exit_stamp(stamp)
        start = time.time_ns() // 1_000_000
        if not 0 < observed <= start:
            raise ValueError("Windows exit clock changed")
        origin = time.monotonic()
        rows = guard.observe_roles(self.app.probe_paths(), start=origin)
        return observed, start - observed, origin, rows

    def follow_exit(self, watch):
        # Start after the gate, even if the Node driver has not returned yet.
        _, _, origin, rows = watch.result()
        return file_users.follow_during(self.app.probe_paths(), rows, origin, self.known, guard.follow_sharing)

    def count_after_conflict(self, watch):
        # Run alongside follow-up sampling. A process count cannot identify
        # a lock owner and must never affect the gate or its timing.
        _, _, origin, rows = watch.result()
        if not any(row["result"] == "still-busy" for row in rows):
            return None
        start = time.monotonic()
        try:
            count = checks.running_copy(self.app.executable)
        except (OSError, RuntimeError, ValueError, subprocess.SubprocessError):
            count = None
        return dict(matchingProcesses=count, startedMs=round((start - origin) * 1000),
                    endedMs=round((time.monotonic() - origin) * 1000))

    def users_after_conflict(self, watch):
        _, _, origin, rows = watch.result()
        return file_users.after_conflict(self.app.probe_paths(), rows, origin, self.known)

    def drive(self, phase, version):
        self.known = {}
        idle = file_users.idle(self.app.probe_paths(), file_users.test_processes(os.getpid()))
        event("exit-resources-idle", stage=phase, version=version, **idle)
        stamp = self.work / (phase + "-exit-ms")
        closed = self.work / (phase + "-close-ms")
        checks.absent(stamp, closed)
        done = Event()
        failure = None
        with ThreadPoolExecutor(max_workers=4) as pool:
            watch = pool.submit(self.observe_exit, stamp, done)
            follow = pool.submit(self.follow_exit, watch)
            process = pool.submit(self.count_after_conflict, watch)
            users = pool.submit(self.users_after_conflict, watch)
            try:
                super().drive(phase, version)
            except Exception as exc:
                failure = exc
            finally:
                # Capture driver completion before waiting for either observer.
                returned = time.time_ns() // 1_000_000
                done.set()
            if failure and not stamp.is_file():
                raise failure
            observed, delay, origin, rows = watch.result()
            try:
                offset = int(closed.read_text(encoding="ascii")) - observed
            except (OSError, ValueError):
                offset = None
            timing = dict(stage=phase, version=version, observerDelayMs=delay,
                          appClosedMs=offset, driverDoneMs=returned - observed)
            for row in rows:
                event("exit-read", row["result"], verifiedTestProcesses=sum(t is not None for t in self.known.values()),
                      **timing, **row)
            initial = users.result()
            for sample in initial:
                event("exit-resources", **timing, **sample)
            later, samples = follow.result()
            for sample in samples:
                event("exit-resources-during", **timing, **sample)
            for row in later:
                gate = next(item for item in rows if item["fileRole"] == row["fileRole"])
                window = guard.release_window(gate, row)
                event("exit-followup", row["result"], **timing, **row, releaseWindow=window)
            # Retain the failed gate and follow-up even if this final
            # read-only query is unavailable. Never use it for acceptance.
            for sample in file_users.after_release(self.app.probe_paths(), initial, later, origin, self.known):
                role = sample["fileRole"]
                recheck = guard.release_samples(self.app.probe_paths()[role], role, origin)
                event("exit-resources-after", **timing, **sample, recheck=recheck,
                      controlComparison=file_users.control_comparison(idle, samples, sample))
                if recheck["codes"] == [0, 0, 0]:
                    trace = guard.quiet_samples(self.app.probe_paths()[role], role, origin)
                    event("exit-recurrence", trace["result"], **timing, **trace)
            sample = process.result()
            if sample is not None:
                state = "unknown" if sample["matchingProcesses"] is None else "observed"
                event("exit-processes", state, **timing, **sample)
        if failure:
            raise failure
        if not all(guard.released(row, role) for row, role in zip(rows, guard.ROLES, strict=True)):
            raise ValueError("Exclusive access unavailable after Windows exit")
        if not valid_exit_times(timing):
            raise ValueError("Missing or inconsistent Windows close timestamps")
        # Keep this monotonic timestamp in the test checkpoint only.
        # Exit samples are relative to origin, not to the wall-clock marker.
        exe = next(row for row in rows if row["fileRole"] == "executable")
        self.last_read = dict(stage=phase, elapsedMs=exe["samplesMs"][-1],
                              observedMs=round(origin * 1000) + exe["samplesMs"][-1])
        self.readings.append(dict(**timing, files=rows,
                                  lastAvailableMs=delay + max(row["samplesMs"][-1] for row in rows)))


def verify_busy(record, snapshot):
    if (not isinstance(record, dict) or record.get("exitCode") != 7
            or record.get("probe") != guard.decision("executable", "refused", [32] * guard.SHARING_ATTEMPTS)
            or not guard.released(record.get("recheck"))
            or record.get("projectReopened") is not True
            or type(record.get("readerControlCode")) is not int or record["readerControlCode"] != 32
            or record.get("guard") != GUARD or not isinstance(record.get("before"), dict)
            or record["before"] != record.get("after") or record["before"].get("profileSha256") != snapshot
            or any(not isinstance(record["before"].get(key), str)
                   or not re.fullmatch("[0-9a-f]{64}", record["before"][key])
                   for key in ("treeSha256", "profileSha256", "shortcutSha256"))):
        raise ValueError("Unverified busy Windows destination or changed installation")


def capture_original(app, work):
    app.verify(upgrade.PREVIOUS)
    return dict(treeSha256=upgrade.profile_digest(app.target, exclude_session=False),
                profileSha256=upgrade.profile_digest(work / "profile"),
                shortcutSha256=pack.checksum(app.shortcut))


def reopen_control(stage, app, setup, work, trial):
    """Hold the previous app open after launch, then compare the imported project."""
    ready, finished = (work / (stage + suffix) for suffix in ("-ready", "-finished"))
    checks.absent(ready, finished)
    with ThreadPoolExecutor(max_workers=1) as pool:
        visit = pool.submit(trial.drive, stage, upgrade.PREVIOUS)
        result = None
        try:
            while not ready.is_file():
                if visit.done():
                    visit.result()
                    raise ValueError("Project did not reopen before control")
                time.sleep(.025)
            started = time.monotonic()
            if stage in LAUNCH_ONLY or stage in ("reopen-only", "reopen-repeat"):
                time.sleep(CONTROL_SECONDS)
            else:
                with app.executable.open("rb"):
                    if stage == "reopen-reader":
                        result = guard.exclusive_error(app.executable)
                        if result != 32:
                            raise ValueError("Reader did not prevent exclusive access")
                        time.sleep(CONTROL_SECONDS)
                    else:
                        app.flags = (*app.flags, "/NOCLOSEAPPLICATIONS")
                        result = app.setup(setup, pack.VERSION, busy=True)
            elapsed = round((time.monotonic() - started) * 1000)
        finally:
            finished.touch(exist_ok=False)
        visit.result()
    expected = dict(trial.before, samples=3)
    if stage in LAUNCH_ONLY:
        # No MIDI file read or export by the driver on this visit.
        del expected["project"]
    if (json.loads((work / (stage + ".json")).read_bytes()) != expected
            or pack.checksum(work / "Performance.mid") != trial.before["project"]):
        raise ValueError("Reopened project changed during control")
    event("reopen-control", "verified", stage=stage, elapsedMs=elapsed)
    return result


def busy_destination(app, setup, work, snapshot, trial):
    """Exercise the actual installer while a reader prevents exclusive access."""
    with phase("busy-destination", package=setup.name):
        before = capture_original(app, work)
        controls = {}
        for stage, copy in REOPENS.items():
            upgrade.copy_profile(work / "snapshot", work / copy, snapshot)
            controls[stage] = reopen_control(stage, app, setup, work, trial)
            if stage != "reopen" and capture_original(app, work) != before:
                raise ValueError("Previous version or saved project changed during control")
        recheck = app.recheck(setup, "executable")
        record = dict(exitCode=7, guard=GUARD, probe=controls["reopen"], recheck=recheck, projectReopened=True,
                      readerControlCode=controls["reopen-reader"],
                      before=before, after=capture_original(app, work))
        verify_busy(record, snapshot)
        observed = {r["stage"]: r["lastAvailableMs"] for r in trial.readings}
        event("reopen-comparison", "verified",
              importAfterLaunchMs=observed["reopen-only"] - observed["launch-only"],
              importBeforeLaunchMs=observed["reopen-repeat"] - observed["launch-repeat"])
        event("busy-destination", "refused", exitCode=7, originalIntact=True)
        return record


def observe_transition(app, step, previous):
    """One read before invoking Setup. Never authorize, retry or delay replacement."""
    source = {"rollback": "restart", "retry": "rollback"}.get(step)
    if not source or not previous or previous["stage"] != source:
        return
    try:
        code = guard.exclusive_error(app.executable)
    except OSError:
        code = -1
    now = round(time.monotonic() * 1000)
    delay = now - previous["observedMs"]
    app.transition = dict(previous=source, step=step, lastClearMs=previous["elapsedMs"],
                          gapMs=delay if delay >= 0 else None, beforeCode=code)
    event("setup-handoff", "observed", **app.transition)


def verify_rollback(work, before):
    """Check the actual rollback evidence again immediately before replacing it."""
    result = json.loads((work / "rollback.json").read_bytes())
    if result != {**before, "samples": 3} or pack.checksum(work / "Performance.mid") != before["project"]:
        raise ValueError("Rollback or Project MIDI changed before retry")


def retry_install(work, before, executable, install, launch):
    """Preserve the original failure even if subsequent evidence cannot be read."""
    verify_rollback(work, before)
    stage = "install"
    try:
        install()
        stage = "before-launch"
        verify_rollback(work, before)
        code = guard.exclusive_error(executable)
        event("retry-reader", "refused" if code else "available", winerror=code)
        if code:
            raise RuntimeError(f"Exclusive access unavailable before retry launch ({code})")
        stage = "launch"
        return launch()
    except Exception as error:
        try:
            preserved = pack.checksum(work / "Performance.mid") == before["project"]
        except OSError:
            preserved = None
        try:
            event("retry-evidence", "failed", stage=stage, original=type(error).__name__,
                  projectPreserved=preserved)
        except OSError:
            pass  # A journal write failure must not mask the initial refusal.
        raise


def visit(step, state, setup, old, work):
    """Resume the verified installation in place. Never recreate an interrupted visit."""
    app = checks.WindowsInstall()
    trial = ObservedUpgrade(old, work, {setup: state["current"], old: state["prior"]},
                            app=app, readings=state.setdefault("exitReads", []))
    if step == "seed":
        app.unused()
    else:
        trial.before = state["before"]
        trial.saved = state["snapshot"]
        trial.exits = state["exits"]
        trial.executable = Path(state["executable"])
        if trial.executable != app.executable:
            raise RuntimeError("Installed path changed between Windows steps")
        if (json.loads((work / "earlier.json").read_bytes()) != trial.before
                or pack.checksum(work / "Performance.mid") != trial.before["project"]
                or upgrade.profile_digest(work / "snapshot") != trial.saved):
            raise ValueError("Saved upgrade evidence changed between steps")
        if step == "busy":
            state["busy"] = busy_destination(app, setup, work, trial.saved, trial)
            return
        verify_busy(state["busy"], trial.saved)
        if step == "update":
            if capture_original(app, work) != state["busy"]["after"]:
                raise ValueError("Original installation changed before upgrade")
        else:
            current = step in ("rollback", "restart", "remove")
            app.verify(pack.VERSION if current else upgrade.PREVIOUS)
        if step == "remove":
            app.remove(setup)
            return dict(state["result"], fromVersion=upgrade.PREVIOUS, fromSha256=state["prior"],
                        toSha256=state["current"], removed=True)

    # Only these four steps replace the installation. Restore and restart
    # are new driver processes at the unchanged path left by a prior step.
    observe_transition(app, step, state.get("lastRead"))
    if step in ("seed", "rollback"):
        app.install(old, upgrade.PREVIOUS)
    if step == "update":
        app.install(setup, pack.VERSION)
    if step == "rollback":
        return

    trial.step = {"seed": 0, "update": 1, "restore": 2, "retry": 3, "restart": 3}[step]
    if trial.step == 3:
        trial.split_retry = True
        trial.restored = state["restored"]
    version = upgrade.PREVIOUS if trial.step in (0, 2) else pack.VERSION
    def launch():
        return checks.launch(app.executable, app.resources, version, trial)

    if step == "retry":
        result = retry_install(work, trial.before, app.executable,
                               lambda: app.install(setup, pack.VERSION), launch)
    else:
        result = launch()
    state["lastRead"] = getattr(trial, "last_read", None)
    state.update(before=trial.before, snapshot=trial.saved, exits=trial.exits,
                 executable=str(trial.executable))
    if step == "restore":
        state["restored"] = trial.restored
    if step == "restart":
        if pack.checksum(work / "Performance.mid") != result["project"]:
            raise ValueError("Project MIDI changed during retry")
        state["result"] = result


def exit_log(path, step):
    expected = EXIT_ORDER[:EXIT_COUNTS[step]]
    if not expected:
        checks.absent(path)
        return None
    rows = [json.loads(line) for line in path.read_bytes().splitlines()]
    expected_versions = [(name, exit_version(name)) for name in expected]
    if [(row["stage"], row["version"]) for row in rows if row["state"] == "exited"] != expected_versions:
        raise ValueError("Incomplete or repeated Windows process exits")
    return pack.checksum(path)


def main(step):
    env = os.environ
    if (checks.check_runner(env) != RUNNER or env.get("STUDIO_INSTALL_EDITION") != "setup"
            or step not in STEPS or pack.VERSION != release.VERSION
            or tuple(map(int, pack.VERSION.split("."))) <= tuple(map(int, upgrade.PREVIOUS.split(".")))):
        raise RuntimeError("Expected a Windows setup check for a newer Studio release")
    identity = {key: env[key] for key in ("GITHUB_SHA", "GITHUB_RUN_ID", "GITHUB_RUN_ATTEMPT")}
    handoff = Path(env["GITHUB_ENV"])
    checks.absent(checks.RECEIPT)
    first, final = step == STEPS[0], step == STEPS[-1]
    index = STEPS.index(step)
    journal = checks.RECEIPT.with_name("install-progress.jsonl")
    exits = checks.RECEIPT.with_name("exit-progress.jsonl")
    work = pack.BUILD / "setup-test"
    if first:
        checks.absent(pack.BUILD)
        work.mkdir(parents=True)
        state = dict(identity=identity, completed=[])
    else:
        previous = work / ("step-" + STEPS[index - 1] + ".json")
        if (work.resolve(strict=True) != work or previous.resolve(strict=True) != previous
                or pack.checksum(previous) != env.get("STUDIO_SETUP_PROOF")):
            raise ValueError("Missing or altered setup checkpoint")
        state = json.loads(previous.read_bytes())
        if (state["identity"] != identity or state["completed"] != STEPS[:index]
                or state["journal"] != pack.checksum(journal)
                or state["exitLog"] != exit_log(exits, STEPS[index - 1])):
            raise ValueError("Wrong setup attempt, step or progress log")
    with recording(journal, RUNNER, env["GITHUB_SHA"], "setup", resume=not first, final=final):
        # An outer watchdog bounds filesystem stalls even when an installer
        # or the Python subprocess timeout cannot finish its own cleanup.
        with phase("setup-step", DEADLINES[step], action=step):
            names = release.native_files()[RUNNER]
            inventory = checks.inventory(checks.PACKAGE_DIR, names)
            digests = upgrade.select_packages(RUNNER, inventory, "setup")
            name, = digests
            setup = checks.PACKAGE_DIR / name
            old = work / name.replace(pack.VERSION, upgrade.PREVIOUS)
            project = work / "Prism Circuit.mid"
            if first:
                shutil.copyfile(pack.ROOT / "docs/Prism-Circuit.mid", project)
                state.update(project=pack.checksum(project), current=digests[name],
                             prior=upgrade.previous_packages(RUNNER)[old.name])
                upgrade.fetch_previous(RUNNER, work, "setup")

            def verify_inputs():
                if (pack.checksum(setup) != state["current"] or pack.checksum(old) != state["prior"]
                        or pack.checksum(project) != state["project"]):
                    raise ValueError("Windows package or Project MIDI changed")

            verify_inputs()
            if step == "clean":
                with phase("clean-install", package=name):
                    state["launch"] = checks.windows(setup)
            elif not first:
                result = visit(step, state, setup, old, work)
            verify_inputs()
            state["exitLog"] = exit_log(exits, step)
            verify_exit_reads(state.get("exitReads", []), through=step)
            state["completed"].append(step)
            if final:
                upgrades = {name: result}
                upgrade.verify(RUNNER, digests, upgrades)
                if work.resolve(strict=True) != work:
                    raise RuntimeError("Refusing redirected test folder")
                with phase("cleanup", 60, area="setup-test"):
                    shutil.rmtree(work)
        if final:
            checks.write_receipt(RUNNER, "setup", digests, {name: state["launch"]}, upgrades,
                                 setupSteps=state["completed"], busyDestination=state["busy"],
                                 exitReads=state["exitReads"])
        else:
            checkpoint = work / ("step-" + step + ".json")
            state["journal"] = pack.checksum(journal)
            with checkpoint.open("x", encoding="utf-8") as handle:
                json.dump(state, handle)
            with handoff.open("a", encoding="utf-8") as handle:
                print("STUDIO_SETUP_PROOF=" + pack.checksum(checkpoint), file=handle)


if __name__ == "__main__":
    main(sys.argv[1])
