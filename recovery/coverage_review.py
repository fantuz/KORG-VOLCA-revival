"""Check ordinary readback ranges in a private Bass or Keys report, offline."""

import argparse
from collections import Counter, defaultdict
import json
import sys

from librarian import catalog
from . import blocks, board_records, record_reconciliation


FORMAT = "revival-readback-coverage/1"
STATES = ("read", "omitted", "substituted", None)


def _template(record):
    source = record["observations"]["readback"]
    result = {k: record[k] for k in ("model", "unit", "revision", "timeline")}
    result.update(format=FORMAT, report=source["report"])
    for board in board_records.BOARDS:
        result[board] = dict(board_alias=source[board], ordinary_bytes=source[board + "_bytes"],
                             view=None, ranges=None)
    return result


def template(case, boards, timeline, history, record):
    record_reconciliation.review(case, boards, timeline, history, record)
    return _template(record)


def _ranges(rows, capacity):
    # Sweep the boundary points. A long interval containing several shorter
    # ones stays active across all of them. Count each affected byte once.
    events = defaultdict(Counter)
    events[0], events[capacity] = Counter(), Counter()
    outside = False
    if rows is not None and type(rows) is not list:
        raise ValueError("Expected a list of ranges or null")
    for row in rows or ():
        if type(row) is not dict or row.keys() != {"offset", "length", "state"}:
            raise ValueError("Expected offset, length and state")
        start, size, state = row["offset"], row["length"], row["state"]
        if type(start) is not int or type(size) is not int or start < 0 or size <= 0 or state not in STATES:
            raise ValueError("Invalid readback interval")
        end = start + size
        if end > capacity:
            outside = True
        if start < capacity:
            events[start][state] += 1
            events[min(end, capacity)][state] -= 1

    counts = dict(expected_bytes=capacity, read_bytes=0, unlisted_bytes=0, unknown_bytes=0,
                  substituted_bytes=0, omitted_bytes=0, overlap_bytes=0)
    active = Counter()
    previous = 0
    spans = []
    for offset in sorted(events):
        length = offset - previous
        if sum(active.values()) > 1:
            field = "overlap_bytes"
        elif not any(active.values()):
            field = "unlisted_bytes"
        else:
            state = next(k for k, count in active.items() if count)
            field = (state or "unknown") + "_bytes"
        counts[field] += length
        if length:
            # End and state of each consecutive span, including unlisted bytes.
            # Keep boundaries between adjacent claims with the same state.
            spans.append((offset, field.removesuffix("_bytes")))
        previous = offset
        active.update(events[offset])
    return counts, outside, spans


def details(case, boards, timeline, history, record, coverage):
    """Return the original review and the ordinary spans used for its totals."""
    result = record_reconciliation.review(case, boards, timeline, history, record)
    schema = _template(record)
    board_records._bind(coverage, schema, board_records.BOARDS)
    gaps, failures = result["gaps"], result["failures"]
    summaries = {}
    maps = {}
    for board in board_records.BOARDS:
        report = coverage[board]
        board_records._bind(report, schema[board], ("view", "ranges"))
        capacity = sum(blocks.layout(case["model"], board)[1])
        counts, outside, spans = _ranges(report["ranges"], capacity)
        prefix = board + ".coverage."
        if report["view"] is None:
            gaps.append(prefix + "view")
        elif report["view"] != blocks.VIEWS[board]:
            failures.append(prefix + "wrong_view")
        if report["view"] != blocks.VIEWS[board]:
            # A count in an unknown coordinate system has no defensible meaning.
            summaries[board] = None
            continue
        summaries[board] = counts
        maps[board] = spans
        if outside:
            failures.append(prefix + "outside_profile")
        for key in ("overlap", "omitted", "substituted"):
            if counts[key + "_bytes"]:
                failures.append(prefix + key)
        for key in ("unlisted", "unknown"):
            if counts[key + "_bytes"]:
                gaps.append(prefix + key)
    result.update(scope="service_history_and_declared_readback_ranges", coverage=summaries,
                  status="conflicts" if failures else "gaps" if gaps else "manual_review")
    return result, maps


def review(case, boards, timeline, history, record, coverage):
    return details(case, boards, timeline, history, record, coverage)[0]


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    keys = ("case", "boards", "timeline", "history", "record")
    for action in ("template", "check"):
        command = commands.add_parser(action)
        for name in keys:
            command.add_argument(name)
        if action == "check":
            command.add_argument("coverage")
    args = cli.parse_args(argv)
    try:
        sources = [catalog.read(getattr(args, key)) for key in keys]
        result = (template(*sources) if args.action == "template"
                  else review(*sources, catalog.read(args.coverage)))
        print(json.dumps(result, indent=2))
        return int(args.action == "check" and result["status"] != "manual_review")
    except (OSError, ValueError):
        print("Cannot review coverage. Check the records, references and ranges.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
