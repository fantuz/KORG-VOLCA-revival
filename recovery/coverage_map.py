"""Map private musical records to saved locations, without opening media or hardware."""

import argparse
from collections import defaultdict
from pathlib import Path
import re
import sys

from librarian import catalog, example
from . import fm_slots


FORMAT = "revival-coverage/1"
OBSERVATIONS = "revival-slot-evidence/1"
SIZES = {"bass": 8, "keys": 8, "beats": 8, "kick": 16, "fm": 16,
         "monotribe-a": 1, "monotribe-b": 1}
DEFAULTS = {"bass": "bass-1", "keys": "keys-1", "beats": "beats-1", "kick": "kick-1",
            "fm": "fm-a", "monotribe-a": "tribe-a", "monotribe-b": "tribe-b"}
STATES = ("unknown", "partial", "recorded", "conflict")


def _mapping(aliases):
    if (type(aliases) is not dict or aliases.keys() != SIZES.keys()
            or any(type(v) is not str or not re.fullmatch("[a-z0-9][a-z0-9_-]{0,47}", v)
                   for v in aliases.values()) or len(set(aliases.values())) != len(SIZES)):
        raise ValueError("Supply seven distinct lowercase unit aliases")
    return {value: key for key, value in aliases.items()}


def _unit(mapping, row):
    alias = row.get("unit")
    unit = mapping.get(alias) if type(alias) is str else None
    if unit is None or unit.split("-")[0] != row.get("model"):
        raise ValueError("Check the alias map and model for this source")
    return unit


def _observations(data, mapping):
    """Handle explicit private fingerprints for parts outside librarian version 1."""
    if (data.keys() != {"format", "records"} or type(data["records"]) is not list
            or not data["records"]):
        raise ValueError("Expected a list of observations")
    for record in data["records"]:
        if type(record) is not dict or record.keys() != {"unit", "model", "slot", "kind", "sha256"}:
            raise ValueError("Expected unit, model, slot, kind and sha256")
        unit = _unit(mapping, record)
        slot, kind, digest = record["slot"], record["kind"], record["sha256"]
        if type(digest) is not str or not re.fullmatch("[a-f0-9]{64}", digest):
            raise ValueError("Expected a lowercase SHA-256")
        if kind == "sequence":
            if slot != "working" and (type(slot) is not int or not 1 <= slot <= SIZES[unit]):
                raise ValueError("Check the sequence slot for this model")
            if unit == "fm" and slot != "working":
                raise ValueError("Use a linked FM inventory for saved FM sequences")
        elif kind not in ("audio", "settings", "service") or slot is not None:
            raise ValueError("Keep audio, settings and service references outside sequence slots")
        yield unit, kind, slot, digest


def _records(data, mapping):
    """Yield source row, location, comparable identity and non-sensitive provenance."""
    if type(data) is not dict:
        raise ValueError("Expected an inventory object")
    if data.get("format") == fm_slots.FORMAT:
        fm_slots.validate(data)
        unit = _unit(mapping, data)
        for i, digest in enumerate(data["programs"], 1):
            yield i, unit, "voice", i, digest, {}
        for i, seq in enumerate(data["sequences"], 1):
            program = seq and seq["program"]
            voice = data["programs"][program - 1] if program else None
            key = (seq["sha256"], program) if seq else None
            yield i, unit, "sequence", i, key, dict(program=program, missing_voice=voice is None)
        return
    if data.get("format") == OBSERVATIONS:
        for i, row in enumerate(_observations(data, mapping), 1):
            yield i, *row, {}
        return

    library = data.get("library", data)
    if type(library) is not dict or library.get("format") != catalog.FORMAT:
        raise ValueError("Use a librarian/1 draft or index, FM inventory or slot observations")
    if library is not data:
        library = catalog.reopen(data)
    else:
        catalog.validate(library)
    for i, row in enumerate(library["records"], 1):
        unit = _unit(mapping, row)
        info = dict(gaps=bool(row["missing"]), media=sorted(row["media"]))
        if row["kind"] != "pattern":
            yield i, unit, row["kind"], None, None, info
            continue
        slot = row["data"]["slot"]
        if slot == "saved":
            slot = 1
        elif slot == "unknown":
            slot = None
        score = row["data"]["score"]
        yield i, unit, "sequence", slot, fm_slots.digest(score) if score is not None else None, info


def _status(identities, states):
    if not identities:
        return "unknown"
    if len(identities) > 1:
        return "conflict"
    return "recorded" if states == {"recorded"} else "partial"


def _counts(values):
    result = dict.fromkeys(STATES, 0)
    for value in values:
        result[value] += 1
    return result


def report(documents, aliases=None):
    """Combine records conservatively. A voice and phrase must occur in the same source."""
    aliases = DEFAULTS if aliases is None else aliases
    mapping = _mapping(aliases)
    sources, evidence = [], []
    identities = defaultdict(set)
    states = defaultdict(set)
    links = [set() for _ in range(16)]
    for number, data in enumerate(documents, 1):
        for row, unit, kind, slot, identity, info in _records(data, mapping):
            item = dict(source=number, row=row, unit=unit, kind=kind, slot=slot, **info)
            if slot is not None:
                status = "unknown" if identity is None else "recorded"
                if identity is not None and (info.get("gaps") or info.get("missing_voice")):
                    status = "partial"
                key = unit, kind, slot
                states[key].add(status)
                item["status"] = status
                if identity is not None:
                    item["duplicate"] = identity in identities[key]
                    identities[key].add(identity)
                if info.get("program"):
                    links[slot - 1].add(info["program"])
            evidence.append(item)
        sources.append(dict(source=number, format=data.get("format", "vlib"),
                            index_checked="library" in data))
    if not sources:
        raise ValueError("Supply at least one source")

    def state(unit, kind, slot):
        key = unit, kind, slot
        return _status(identities[key], states[key])

    units = {unit: dict(alias=aliases[unit], working=state(unit, "sequence", "working"),
                        slots=[state(unit, "sequence", i) for i in range(1, size + 1)])
             for unit, size in SIZES.items()}
    programs = [state("fm", "voice", i) for i in range(1, 33)]
    references = [next(iter(nums)) if len(nums) == 1 else None for nums in links]
    for i, program in enumerate(references):
        if program is not None:
            voice = programs[program - 1]
            slots = units["fm"]["slots"]
            if voice == "conflict":
                slots[i] = "conflict"
            elif voice != "recorded" and slots[i] == "recorded":
                slots[i] = "partial"
    summary = dict(slots=_counts(s for unit in units.values() for s in unit["slots"]),
                   working=_counts(unit["working"] for unit in units.values()),
                   programs=_counts(programs))
    return dict(format=FORMAT, units=units, programs=programs, references=references,
                physical_restore="unverified", sources=sources, evidence=evidence, summary=summary)


def examples():
    def record(model, slot, kind, label):
        return dict(model=model, unit=DEFAULTS[model], slot=slot, kind=kind,
                    sha256=fm_slots.digest(label))

    beats = record("beats", 8, "sequence", "eighth")
    notes = dict(format=OBSERVATIONS, records=[
        beats, beats, record("kick", 16, "sequence", "first"),
        record("kick", 16, "sequence", "changed"), record("kick", None, "settings", "tempo"),
        record("keys", None, "audio", "guide"), record("bass", None, "service", "note")])
    return {"library.revival.json": example.library(), "fm.case.json": fm_slots.example(case="missing"),
            "observations.private.json": notes}


def _save(path, value):
    content = catalog.dumps(value)
    if len(content) > catalog.LIMIT:
        raise ValueError("Split this report into smaller sets of sources")
    if path is None:
        print(content.decode("utf-8"), end="")
    else:
        path.parent.mkdir(exist_ok=True, parents=True)
        with path.open("xb") as out:
            out.write(content)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    demo = commands.add_parser("demo", help="Show an invented report")
    example_cmd = commands.add_parser("example", help="Write example materials to a new folder")
    example_cmd.add_argument("folder", type=Path)
    check = commands.add_parser("report", help="Check one or more existing private records")
    check.add_argument("files", nargs="+", type=Path)
    check.add_argument("--aliases", type=Path, help="JSON map of all seven aliases")
    for cmd in (demo, check):
        cmd.add_argument("--output", type=Path, help="Write a new JSON report instead of printing it")
    args = parser.parse_args(argv)
    try:
        if args.command == "example":
            args.folder.mkdir(parents=True, exist_ok=False)
            _save(args.folder / "aliases.private.json", DEFAULTS)
            for name, data in examples().items():
                _save(args.folder / name, data)
        else:
            if args.command == "demo":
                result = report(examples().values())
            else:
                aliases = catalog.read(args.aliases) if args.aliases else DEFAULTS
                if aliases is None:
                    raise ValueError("Expected an alias map")
                result = report((catalog.read(file) for file in args.files), aliases)
            _save(args.output, result)
    except FileExistsError:
        print("Choose a fresh output path.", file=sys.stderr)
        return 2
    except (OSError, ValueError, RecursionError, OverflowError):
        print("Check the format, unit aliases, slots, file sizes and private file access.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
