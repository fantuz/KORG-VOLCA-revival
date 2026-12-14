"""Compare two original Volca FM slot inventories using private fingerprints."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

from librarian import catalog


FORMAT = "revival-fm-slots/1"
CASES = ("exact", "swapped", "missing", "other-bank", "relinked")


def digest(value):
    """Fingerprint one virtual program or sequence in the librarian's JSON convention."""
    raw = json.dumps(value, ensure_ascii=False, allow_nan=False, sort_keys=True,
                     separators=(",", ":")).encode("utf-8")
    return sha256(raw).hexdigest()


def _fingerprint(value):
    return type(value) is str and re.fullmatch("[0-9a-f]{64}", value)


def validate(record):
    """Null preserves the location of missing evidence. Slots are never compacted."""
    if (type(record) is not dict or record.keys() != {"format", "model", "unit", "programs", "sequences"}
            or record["format"] != FORMAT or record["model"] != "fm"):
        raise ValueError("Expected an original FM slot inventory")
    if type(record["unit"]) is not str or not re.fullmatch("[a-z0-9][a-z0-9_-]{0,47}", record["unit"]):
        raise ValueError("Expected a lowercase unit alias")
    for key, count in (("programs", 32), ("sequences", 16)):
        if type(record[key]) is not list or len(record[key]) != count:
            raise ValueError(f"Keep all {count} {key} in order, using null for missing entries")
    for slot, voice in enumerate(record["programs"], 1):
        if voice is not None and not _fingerprint(voice):
            raise ValueError(f"Expected a lowercase SHA-256 for program {slot}")
    for slot, seq in enumerate(record["sequences"], 1):
        if seq is None:
            continue
        if (type(seq) is not dict or seq.keys() != {"program", "sha256"}
                or type(seq["program"]) is not int or not 1 <= seq["program"] <= 32
                or not _fingerprint(seq["sha256"])):
            raise ValueError(f"Expected program 1–32 and lowercase SHA-256 for sequence {slot}")


def compare(before, after):
    """Check the inventory, saved numbers and sounds recalled at those numbers."""
    validate(before)
    validate(after)
    if before["unit"] != after["unit"]:
        raise ValueError("Compare inventories for the same unit")

    def problems(key):
        return [slot for slot, (a, b) in enumerate(zip(before[key], after[key]), 1)
                if a is None or a != b]

    programs, sequences = problems("programs"), problems("sequences")
    links, details = [], []
    for slot, (a, b) in enumerate(zip(before["sequences"], after["sequences"]), 1):
        old = a["program"] if a is not None else None
        new = b["program"] if b is not None else None
        expected = before["programs"][old - 1] if old is not None else None
        restored = after["programs"][new - 1] if new is not None else None
        if expected is None or restored is None:
            status = "unknown"
        elif expected != restored:
            status = "different"
        else:
            status = "same"
        if status != "same":
            links.append(slot)
        if old != new or status != "same":
            # Identical voices may occupy multiple slots. Never auto-select one.
            found = [i for i, value in enumerate(after["programs"], 1)
                     if expected is not None and value == expected]
            details.append(dict(sequence=slot, before=old, after=new, voice=status, found_at=found))
    return dict(ok=not (programs or sequences or links), programs=programs, sequences=sequences,
                links=links, details=details, physical_restore="unverified")


def example(unit="fm-a", case="exact"):
    """Generate metadata only. The first and last sequences exercise both bank edges."""
    if case not in CASES:
        raise ValueError("Unknown FM example")
    bank = "B" if case == "other-bank" else "A"
    programs = [digest({"voice": i, "bank": bank}) for i in range(1, 33)]
    sequences = [dict(program=i, sha256=digest({"phrase": i})) for i in (*range(1, 16), 32)]
    if case in ("swapped", "relinked"):
        programs[0], programs[-1] = programs[-1], programs[0]
        if case == "relinked":
            sequences[0]["program"], sequences[-1]["program"] = 32, 1
    elif case == "missing":
        programs[0] = None
    record = dict(format=FORMAT, model="fm", unit=unit, programs=programs, sequences=sequences)
    validate(record)
    return record


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("demo", help="Compare five synthetic cases in memory")
    generate = commands.add_parser("example", help="Write an invented inventory to a new file")
    generate.add_argument("output", type=Path)
    generate.add_argument("--case", choices=CASES, default="exact")
    check = commands.add_parser("compare", help="Compare two local JSON inventories")
    check.add_argument("before", type=Path)
    check.add_argument("after", type=Path)
    args = parser.parse_args(argv)
    try:
        if args.command == "demo":
            before = example()
            for case in CASES:
                result = compare(before, example(case=case))
                counts = [len(result[key]) for key in ("programs", "sequences", "links")]
                print(f"{case:10}  {counts[0]:2} program gaps or changes  "
                      f"{counts[1]:2} sequence gaps or changes  {counts[2]:2} voice links at risk")
            return 0
        if args.command == "example":
            args.output.parent.mkdir(parents=True, exist_ok=True)
            with args.output.open("xb") as stream:
                stream.write(catalog.dumps(example(case=args.case)))
            return 0
        if args.before.samefile(args.after):
            print("Compare two different files.", file=sys.stderr)
            return 2
        before, after = catalog.read(args.before), catalog.read(args.after)
    except FileExistsError:
        print("Choose a new filename for the example.", file=sys.stderr)
        return 2
    except (OSError, ValueError):
        print("Check file access and UTF-8 JSON with unique keys.", file=sys.stderr)
        return 2
    try:
        result = compare(before, after)
    except ValueError as error:
        print(error, file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2))
    return int(not result["ok"])


if __name__ == "__main__":
    raise SystemExit(main())
