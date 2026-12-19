"""Review two existing Bass or Keys power histories offline. No device access."""

import argparse
import json
import re
import sys

from librarian import catalog
from . import assessment


FORMAT = "revival-cold-starts/1"


def template(case):
    """Use the existing case schema and report order, including missing labels."""
    assessment.assess(case)
    starts = []
    for start in case["cold_starts"]:
        starts.append(dict(report=start["report"], main=None, panel=None, checked_ms=None))
    return dict(format=FORMAT, model=case["model"], unit=case["unit"],
                revision=case["revision"], timeline=None, starts=starts)


def _fields(record, keys):
    if type(record) is not dict or record.keys() != set(keys):
        raise ValueError("Expected exactly " + ", ".join(keys))


def review(case, record):
    """Check the two-start claim separately from the archive and repair claims."""
    assessment_result = assessment.assess(case)
    _fields(record, ("format", "model", "unit", "revision", "timeline", "starts"))
    if record["format"] != FORMAT or any(record[k] != case[k] for k in ("model", "unit", "revision")):
        raise ValueError("Check timeline format, model, unit and revision against the case")
    starts = record["starts"]
    if type(starts) is not list or len(starts) != 2:
        raise ValueError("Expected two start records")

    # Retain contradictory slot, identity, original-board and functional checks
    # even when the chronologies themselves agree. Other claims stay separate.
    scope = ("start1.", "start2.", "identity.", "independence.original_boards")
    gaps = [k for k in assessment_result["gaps"] if k.startswith(scope)]
    failures = [k for k in assessment_result["failures"] if k.startswith(scope)]
    source = record["timeline"]
    if source is None:
        gaps.append("timeline")
    elif type(source) is not str or not re.fullmatch("ref:[a-z0-9][a-z0-9_.-]{0,63}", source):
        raise ValueError("Use a ref:label for the shared timeline or null")

    def add(phase, label, value):
        if value is None:
            gaps.append(label)
        elif type(value) is not int or value < 0:
            raise ValueError(f"{label} needs nonnegative integer milliseconds or null")
        else:
            phase.append(value)

    # Both controllers must have an overlapping off interval. Order the
    # phases on a single clock, without requiring simultaneous transitions.
    latest = None
    for i, (start, original) in enumerate(zip(starts, case["cold_starts"]), 1):
        key = f"start{i}"
        _fields(start, ("report", "main", "panel", "checked_ms"))
        if start["report"] != original["report"] or type(start["report"]) is not type(original["report"]):
            raise ValueError(f"{key} report differs from the case")
        phases = dict(off_ms=[], on_ms=[], checked_ms=[])
        for board in ("main", "panel"):
            event = start[board]
            label = f"{key}.{board}"
            if event is None or event == "reset_only":
                gaps.append(label + ".power_history")
            elif event == "warm_reset":
                failures.append(label + ".warm_reset")
            else:
                _fields(event, ("off_ms", "on_ms"))
                for field in ("off_ms", "on_ms"):
                    add(phases[field], label + "." + field, event[field])
        add(phases["checked_ms"], key + ".checked_ms", start["checked_ms"])
        for phase, times in phases.items():
            if not times:
                continue
            if latest is not None and min(times) < latest:
                failures.append(f"{key}.{phase}.out_of_order")
            elif latest is not None and min(times) == latest:
                gaps.append(f"{key}.{phase}.order_unresolved")
            latest = max(times) if latest is None else max(latest, *times)

    return dict(scope="two_starts_only", gaps=gaps, failures=failures,
                status="conflicts" if failures else "gaps" if gaps else "manual_review",
                physical_restore="unverified", whole_instrument="unverified")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("template").add_argument("case")
    check = commands.add_parser("check")
    check.add_argument("case")
    check.add_argument("timeline")
    args = parser.parse_args(argv)
    try:
        case = catalog.read(args.case)
        result = (template(case) if args.action == "template"
                  else review(case, catalog.read(args.timeline)))
        print(json.dumps(result, indent=2))
        return int(args.action == "check" and result["status"] != "manual_review")
    except (ValueError, OSError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
