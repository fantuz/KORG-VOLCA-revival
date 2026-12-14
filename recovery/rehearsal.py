"""Rehearse an offline restore of seven virtual instruments and a Studio project."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

from librarian import catalog
from . import drill, fm_slots

ROOT = Path(__file__).resolve().parent
VERSIONS = dict(bass="1.02", keys="1.03", beats="1.04", kick="1.05", fm="1.07", monotribe="2.11")


def references():
    """Pin the demonstration to known packages. A saved rig never supplies its own catalog."""
    packages = json.loads((ROOT / "catalog.json").read_text(encoding="utf8"))["packages"]
    refs = {}
    for model, version in VERSIONS.items():
        p, = (row for row in packages if row["model"] == model and row["version"] == version)
        refs[model] = dict(version=p["version"], package=p["sha256"],
                           transfers=[f["sha256"] for f in p["payloads"]])
    return refs


def _codec(action, **kwargs):
    raw = json.dumps(dict(refs=references(), action=action, **kwargs)).encode()
    try:
        result = subprocess.run(["node", "rig_runner.cjs"], input=raw, cwd=ROOT, timeout=30,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise ValueError("Rehearsal requires Node.js 22 or later and the local Studio sources") from error
    if result.returncode:
        raise ValueError(result.stderr.decode("utf8", "replace").partition("\n")[0] or "Rig check failed")
    return json.loads(result.stdout)


def _read(path):
    with Path(path).open("rb") as stream:
        raw = stream.read(catalog.LIMIT + 1)
    if len(raw) > catalog.LIMIT:
        raise ValueError("Select a file up to 4 MiB")
    return raw


def inventory(state):
    fm = state["units"]["fm"]
    return dict(format=fm_slots.FORMAT, model="fm", unit="fm-a",
                programs=[fm_slots.digest(p) for p in fm["programs"]],
                sequences=[dict(program=p["program"], sha256=fm_slots.digest(
                    dict(motion=p["motion"], steps=p["steps"]))) for p in fm["patterns"]])


def _match(raw, pin):
    if sha256(raw).hexdigest() != pin:
        raise ValueError("SHA-256 mismatch. Keep the original digest separately.")


def backup(folder, project=None, records=None):
    options = {}
    if project is not None:
        raw = _read(project)
        catalog.loads(raw)
        options["studio"] = raw.decode("utf8")
    if records is not None:
        options["preservation"] = catalog.loads(_read(records))
    saved = _codec("backup", **options)
    data = saved["archive"].encode("utf8")
    _match(data, saved["pin"])
    path = Path(folder)
    path.mkdir(parents=True, exist_ok=False)
    with (path / "rig.private.json").open("xb") as out:
        out.write(data)
    return dict(sha256=saved["pin"], bytes=len(data), keep_digest_separate=True)


def restore(archive, pin, folder):
    raw = _read(archive)
    pin = pin.lower()
    _match(raw, pin)
    baseline = catalog.loads(raw)
    project = baseline["studio"] if isinstance(baseline, dict) and "studio" in baseline else None
    if not isinstance(project, str):
        raise ValueError("Studio project missing")
    catalog.loads(project.encode("utf8"))
    result = _codec("restore", archive=raw.decode("utf8"), pin=pin)
    state = result["state"]
    slots = inventory(baseline)
    for check in [result["before"], result["after"], inventory(state)]:
        if not fm_slots.compare(slots, check)["ok"]:
            raise ValueError("FM inventory changed during restore")
    if baseline != state:
        raise ValueError("Virtual state differs after restore")
    # No imported path or metadata becomes an output name. Refuse all existing destinations.
    files = {"restored.volca.json": project.encode("utf8"),
             "fm-after.case.json": catalog.dumps(inventory(state))}
    if "preservation" in state:
        files["preservation.private.json"] = json.dumps(
            state["preservation"], ensure_ascii=False, separators=(",", ":")).encode("utf8")
    for name, unit in state["units"].items():
        files[name + ".private.json"] = catalog.dumps(unit)
    root = Path(folder)
    root.mkdir(parents=True, exist_ok=False)
    for name, content in files.items():
        with (root / name).open("xb") as out:
            out.write(content)
    for name, content in files.items():
        if _read(root / name) != content:
            raise ValueError("Output readback failed")
    return dict(units=len(state["units"]), files=len(files), readback="matched",
                project_sha256=sha256(files["restored.volca.json"]).hexdigest(),
                physical_restore="unverified")


def demo():
    report = _codec("demo")
    raw = report["archive"].encode("utf8")
    _match(raw, report["pin"])
    state = catalog.loads(raw)
    before = inventory(state)
    trials = report["trials"]
    checks = {}
    for name, trial in trials.items():
        if name == "corrupt":
            if not trial["rejected_before_parse"]:
                raise ValueError("Corrupt file accepted")
            checks[name] = "digest mismatch"
            continue
        if before != trial["before"]:
            raise ValueError("Different FM baseline")
        check = fm_slots.compare(before, trial["after"])
        if (check["links"] != trial["links"] or trial["ok"] != (name == "exact")
                or check["ok"] != (name not in ("missing", "swapped", "relinked", "bank"))):
            raise ValueError("Unexpected result during " + name)
        checks[name] = dict(changes=trial["changes"], wrong_or_missing_voices=check["links"])
    return dict(virtual_restore="matched", physical_restore="unverified", units=len(state["units"]),
                patterns=sum(len(u["patterns"]) for u in state["units"].values()),
                fm_programs=len(before["programs"]), working_sequences=len(state["units"]),
                studio_scenes=len(catalog.loads(state["studio"].encode())["scenes"]),
                trials=checks, controller_files=[drill.run(m) for m in ("bass", "keys")])


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("demo", help="Run generated music, fault and controller file rehearsals")
    save = commands.add_parser("backup", help="Make a private virtual archive in a fresh directory")
    save.add_argument("folder")
    save.add_argument("--project", help="Existing Studio project-2 file to include unchanged")
    save.add_argument("--records", help="Preservation records saved by Studio Librarian")
    reopen = commands.add_parser("restore", help="Check the digest and recover into a new directory")
    reopen.add_argument("archive")
    reopen.add_argument("pin", help="Original 64-digit SHA-256 kept separately")
    reopen.add_argument("folder")
    args = vars(parser.parse_args(argv))
    command = args.pop("command")
    try:
        result = {"demo": demo, "backup": backup, "restore": restore}[command](**args)
    except (OSError, ValueError, RecursionError, OverflowError) as error:
        print("Stopped.", error, file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
