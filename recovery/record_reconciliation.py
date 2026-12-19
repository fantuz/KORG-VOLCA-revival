"""Reconcile private Bass or Keys board and service observations offline."""

import argparse
import json
import re
import sys

from librarian import catalog
from . import board_records, service_history


FORMAT = "revival-record-reconciliation/1"
BOARDS = board_records.BOARDS


def _template(case, timeline):
    reports = dict(failed_sync=case["independence"]["failed_sync"],
                   repair=case["independence"]["repair_without_updater"],
                   readback=case["independence"]["readback_before_start"],
                   start1=timeline["starts"][0]["report"], start2=timeline["starts"][1]["report"])
    observations = {name: dict(report=report, main=None, panel=None)
                    for name, report in reports.items()}
    observations["readback"].update(main_bytes=None, panel_bytes=None)
    return dict(format=FORMAT, model=case["model"], unit=case["unit"],
                revision=case["revision"], timeline=timeline["timeline"], observations=observations)


def template(case, boards, timeline, history):
    board_records.review(case, boards)
    service_history.review(case, timeline, history)
    return _template(case, timeline)


def review(case, boards, timeline, history, record):
    """Preserve each review's findings and compare aliases across all known stages."""
    intake = board_records.review(case, boards)
    events = service_history.review(case, timeline, history)
    expected = _template(case, timeline)
    board_records._bind(record, expected, ("observations",))
    rows = record["observations"]
    board_records._fields(rows, expected["observations"])
    # Preserve the documented event order even if JSON keys were sorted.
    for name, schema in expected["observations"].items():
        board_records._bind(rows[name], schema, set(schema) - {"report"})

    gaps = list(dict.fromkeys(intake["gaps"] + events["gaps"]))
    failures = list(dict.fromkeys(intake["failures"] + events["failures"]))
    aliases = {}
    for board in BOARDS:
        known = {}
        for stage in ("intake", *expected["observations"], "return"):
            key = f"{board}.{stage}.board_alias"
            if stage in board_records.STAGES:
                alias = boards[board][stage]["board_alias"]
            else:
                alias = rows[stage][board]
                if alias is None:
                    gaps.append(key)
                elif type(alias) is not str or not re.fullmatch("[a-z0-9][a-z0-9_-]{0,47}", alias):
                    raise ValueError(f"{key} needs a private lowercase alias or null")
            if alias is not None:
                known[stage] = alias
        aliases[board] = set(known.values())
        if len(aliases[board]) > 1:
            first = next(iter(known))
            for stage, value in known.items():
                if value != known[first]:
                    failures.append(f"{board}.alias_disagreement.{first}.{stage}")

        size = rows["readback"][board + "_bytes"]
        label = board + ".readback.ordinary_bytes"
        if size is None:
            gaps.append(label)
        elif type(size) is not int or size < 0:
            raise ValueError(f"{label} needs a nonnegative integer or null")
        elif size != board_records._profile(case["model"], board)["ordinary_bytes"]:
            failures.append(label + ".profile_mismatch")

    if aliases["main"] & aliases["panel"] and "board_alias.shared_between_boards" not in failures:
        failures.append("board_alias.shared_between_boards")
    return dict(scope="board_continuity_and_service_history", gaps=gaps, failures=failures,
                order=events["order"],
                status="conflicts" if failures else "gaps" if gaps else "manual_review",
                physical_restore="unverified", whole_instrument="unverified")


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    for action in ("template", "check"):
        command = commands.add_parser(action)
        for name in ("case", "boards", "timeline", "history"):
            command.add_argument(name)
        if action == "check":
            command.add_argument("record")
    args = cli.parse_args(argv)
    try:
        sources = [catalog.read(path) for path in (args.case, args.boards, args.timeline, args.history)]
        result = (template(*sources) if args.action == "template"
                  else review(*sources, catalog.read(args.record)))
        print(json.dumps(result, indent=2))
        return int(args.action == "check" and result["status"] != "manual_review")
    except (OSError, ValueError):
        # Invalid documents and paths can contain private identifiers too.
        print("Cannot reconcile records. Check files, fields and report references.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
