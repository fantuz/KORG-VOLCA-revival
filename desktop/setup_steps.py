"""One guarded Windows setup visit per Actions step on the same disposable host."""

import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

from . import install_check as checks
from . import pack, release, upgrade
from .progress import event, phase, recording

# Each deadline covers a bounded visit, excluding the separate upload.
DEADLINES = {"prepare": 240, "clean": 360, "seed": 300, "busy": 100, "update": 360,
             "rollback": 165, "restore": 220, "retry": 300, "restart": 180, "remove": 210}
STEPS = list(DEADLINES)
RUNNER = upgrade.WINDOWS
GUARD = "Studio setup guard: busy destination"
EXIT_COUNTS = dict(zip(STEPS, [0, 0, 1, 1, 3, 3, 4, 5, 6, 6], strict=True))


def verify_busy(record, snapshot):
    if (not isinstance(record, dict) or record.get("exitCode") != 7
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


def busy_destination(app, setup, work, snapshot):
    """Exercise the actual installer while a reader prevents exclusive access."""
    log = work / "busy.log"
    checks.absent(log)
    with phase("busy-destination", package=setup.name):
        before = capture_original(app, work)
        # An ordinary reader conflicts with a second handle denying read sharing.
        with app.executable.open("rb"):
            try:
                pack.run(setup, "/SP-", *app.flags, "/LOG=" + str(log), timeout=60)
            except subprocess.CalledProcessError as error:
                if error.returncode != 7:
                    raise
            else:
                raise ValueError("Setup unexpectedly accepted a busy destination")
        raw = log.read_bytes()
        if not any(GUARD.encode(enc) in raw for enc in ("ascii", "utf-16-le")):
            raise ValueError("Installer refusal did not identify the busy destination")
        record = dict(exitCode=7, guard=GUARD, before=before, after=capture_original(app, work))
        verify_busy(record, snapshot)
        event("busy-destination", "refused", exitCode=7, originalIntact=True)
        return record


def visit(step, state, setup, old, work):
    """Resume the verified installation in place. Never recreate an interrupted visit."""
    app = checks.WindowsInstall()
    trial = upgrade.Upgrade(old, work, {setup: state["current"], old: state["prior"]})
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
            state["busy"] = busy_destination(app, setup, work, trial.saved)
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
    if step in ("seed", "rollback"):
        app.install(old, upgrade.PREVIOUS)
    if step in ("update", "retry"):
        app.install(setup, pack.VERSION)
    if step == "rollback":
        return

    trial.step = {"seed": 0, "update": 1, "restore": 2, "retry": 3, "restart": 3}[step]
    if trial.step == 3:
        trial.split_retry = True
        trial.restored = state["restored"]
    version = upgrade.PREVIOUS if trial.step in (0, 2) else pack.VERSION
    result = checks.launch(app.executable, app.resources, version, trial)
    state.update(before=trial.before, snapshot=trial.saved, exits=trial.exits,
                 executable=str(trial.executable))
    if step == "restore":
        state["restored"] = trial.restored
    if step == "restart":
        if pack.checksum(work / "Performance.mid") != result["project"]:
            raise ValueError("Project MIDI changed during retry")
        state["result"] = result


def exit_log(path, step):
    expected = upgrade.STAGES[:EXIT_COUNTS[step]]
    if not expected:
        checks.absent(path)
        return None
    rows = [json.loads(line) for line in path.read_bytes().splitlines()]
    expected_versions = [(name, upgrade.PREVIOUS if name in ("seed", "rollback") else pack.VERSION)
                         for name in expected]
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
                                 setupSteps=state["completed"], busyDestination=state["busy"])
        else:
            checkpoint = work / ("step-" + step + ".json")
            state["journal"] = pack.checksum(journal)
            with checkpoint.open("x", encoding="utf-8") as handle:
                json.dump(state, handle)
            with handoff.open("a", encoding="utf-8") as handle:
                print("STUDIO_SETUP_PROOF=" + pack.checksum(checkpoint), file=handle)


if __name__ == "__main__":
    main(sys.argv[1])
