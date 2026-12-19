"""Compare existing Bass or Keys service records offline, retaining unknowns."""

import argparse
import json
import re
import sys

from librarian import catalog
from . import cold_starts


FORMAT = "revival-service-history/1"
REPORTS = dict(failed_sync="failed_sync", repair="repair_without_updater",
               main_readback="readback_before_start", panel_readback="readback_before_start")


def _template(case, timeline):
    events = {
        name: dict(report=case["independence"][field], clock=None, earliest_ms=None, latest_ms=None)
        for name, field in REPORTS.items()
    }
    return dict(format=FORMAT, model=case["model"], unit=case["unit"], revision=case["revision"],
                timeline=timeline["timeline"], starts=[s["report"] for s in timeline["starts"]],
                events=events)


def template(case, timeline):
    cold_starts.review(case, timeline)
    return _template(case, timeline)


def _check_shape(record, expected):
    if type(record) is not dict or record.keys() != expected.keys():
        raise ValueError("Expected exactly " + ", ".join(expected))


def _first_known_boundary(starts):
    # A pre-start readback must precede either first power return. When
    # incomplete, later observations still bound the claim from above.
    times = []
    for i, start in enumerate(starts):
        times.append(start["checked_ms"])
        for board in ("main", "panel"):
            event = start[board]
            if isinstance(event, dict):
                times.append(event["on_ms"])
                if i:
                    times.append(event["off_ms"])
    return min((t for t in times if t is not None), default=None)


def review(case, timeline, record):
    result = cold_starts.review(case, timeline)
    gaps, failures = result["gaps"], result["failures"]
    expected = _template(case, timeline)
    _check_shape(record, expected)
    if (any(record[k] != expected[k] for k in expected if k != "events")
            or any(type(a) is not type(b) for a, b in zip(record["starts"], expected["starts"]))):
        raise ValueError("Check history format, identity and both start references")
    events = record["events"]
    _check_shape(events, expected["events"])
    windows = {}
    for name, field in REPORTS.items():
        event = events[name]
        _check_shape(event, expected["events"][name])
        ref = case["independence"][field]
        if event["report"] != ref or type(event["report"]) is not type(ref):
            raise ValueError(f"{name} differs from the case report")
        if not ref:
            issues = failures if ref is False else gaps
            if "independence." + field not in issues:
                issues.append("independence." + field)
        clock = event["clock"]
        if clock is None:
            gaps.append(name + ".clock")
        elif type(clock) is not str or not re.fullmatch("ref:[a-z0-9][a-z0-9_.-]{0,63}", clock):
            raise ValueError(f"{name} needs a ref: clock label or null")
        elif clock != record["timeline"]:
            gaps.append(name + ".unlinked_clock")
        for key in ("earliest_ms", "latest_ms"):
            value = event[key]
            if value is None:
                gaps.append(name + "." + key)
            elif type(value) is not int or value < 0:
                raise ValueError(f"{name}.{key} needs nonnegative integer milliseconds or null")
        lo, hi = event["earliest_ms"], event["latest_ms"]
        if lo is not None and hi is not None and lo > hi:
            raise ValueError(f"{name} has reversed bounds")
        windows[name] = (clock, lo, hi)

    boundary = _first_known_boundary(timeline["starts"])
    windows["start_boundary"] = (record["timeline"], boundary, boundary)
    # Compare all required pairs. An absent intermediate record must not
    # conceal a contradiction. The two readbacks may finish in either order.
    order = {}
    previous = []
    for phase in (("failed_sync",), ("repair",), ("main_readback", "panel_readback"),
                  ("start_boundary",)):
        for later in phase:
            clock_b, lo_b, hi_b = windows[later]
            for earlier in previous:
                clock_a, lo_a, hi_a = windows[earlier]
                key = earlier + "_before_" + later
                if clock_a is None or clock_b is None or clock_a != clock_b:
                    state = "unlinked"
                elif hi_a is not None and lo_b is not None and hi_a < lo_b:
                    state = "ordered"
                elif lo_a is not None and hi_b is not None and lo_a > hi_b:
                    state = "reversed"
                    failures.append(key)
                else:
                    state = "unresolved"
                    gaps.append(key)
                order[key] = state
        previous.extend(phase)

    return dict(scope="service_order_and_two_starts", gaps=gaps, failures=failures, order=order,
                status="conflicts" if failures else "gaps" if gaps else "manual_review",
                physical_restore="unverified", whole_instrument="unverified")


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    for action in ("template", "check"):
        command = commands.add_parser(action)
        command.add_argument("case")
        command.add_argument("timeline")
        if action == "check":
            command.add_argument("history")
    args = cli.parse_args(argv)
    try:
        case, timeline = catalog.read(args.case), catalog.read(args.timeline)
        if args.action == "template":
            result = template(case, timeline)
        else:
            result = review(case, timeline, catalog.read(args.history))
        print(json.dumps(result, indent=2))
        return int(args.action == "check" and result["status"] != "manual_review")
    except OSError:
        print("Cannot read one of the selected files.", file=sys.stderr)
    except ValueError as error:
        print(f"Stop. {error}", file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
