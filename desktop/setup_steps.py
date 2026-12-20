"""One guarded Windows setup visit per Actions step on the same disposable host."""

import json
import os
from pathlib import Path
import shutil
import sys

from . import install_check as checks
from . import pack, release, upgrade
from .progress import phase, recording

STEPS = ["prepare", "clean", "seed", "update", "rollback", "retry"]
RUNNER = upgrade.WINDOWS


def visit(step, state, setup, old, work):
    """Resume only a completed visit. The installation and profile stay on this host."""
    trial = upgrade.Upgrade(old, work, {setup: state["current"], old: state["prior"]})
    trial.step = STEPS.index(step) - STEPS.index("seed")
    if trial.step:
        trial.before = state["before"]
        trial.saved = state["snapshot"]
        trial.exits = state["exits"]
        trial.executable = Path(state["executable"])
        if step == "retry":
            trial.restored = state["restored"]
        if (json.loads((work / "earlier.json").read_bytes()) != trial.before
                or pack.checksum(work / "Performance.mid") != trial.before["project"]
                or upgrade.profile_digest(work / "snapshot") != trial.saved):
            raise ValueError("Saved upgrade evidence changed between steps")
    result = checks.windows(setup, trial, one_step=True)
    state.update(before=trial.before, snapshot=trial.saved, exits=trial.exits,
                 executable=str(trial.executable))
    if step == "rollback":
        state["restored"] = trial.restored
    if step == "retry":
        if pack.checksum(work / "Performance.mid") != result["project"]:
            raise ValueError("Project MIDI changed during retry")
        return dict(result, fromVersion=upgrade.PREVIOUS, fromSha256=state["prior"],
                    toSha256=state["current"], removed=True)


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
                or state["journal"] != pack.checksum(journal)):
            raise ValueError("Wrong setup attempt, step or progress log")
    with recording(journal, RUNNER, env["GITHUB_SHA"], "setup", resume=not first, final=final):
        # An outer watchdog bounds filesystem stalls even when an installer
        # or the Python subprocess timeout cannot finish its own cleanup.
        with phase("setup-step", 360, action=step):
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
                                 setupSteps=state["completed"])
        else:
            checkpoint = work / ("step-" + step + ".json")
            state["journal"] = pack.checksum(journal)
            with checkpoint.open("x", encoding="utf-8") as handle:
                json.dump(state, handle)
            with handoff.open("a", encoding="utf-8") as handle:
                print("STUDIO_SETUP_PROOF=" + pack.checksum(checkpoint), file=handle)


if __name__ == "__main__":
    main(sys.argv[1])
