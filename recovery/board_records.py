"""Compare private intake and return records for Bass or Keys. No device access."""

import argparse
import json
import re
import sys

from librarian import catalog
from . import assessment, blocks


FORMAT = "revival-board-records/1"
# Published 2013 examples, not an inventory of all revisions. See board_records.md.
ASSEMBLIES = {"bass": ("KLM-3201", "KLM-3200"), "keys": ("KLM-3203", "KLM-3202")}
BOARDS = ("main", "panel")
STAGES = ("intake", "return")
OPTIONAL = {"main": "single_boot_prefix", "panel": "silicon_family"}


def _profile(model, board):
    index = BOARDS.index(board)
    result = dict(assembly=ASSEMBLIES[model][index], part=blocks.PROFILES[model][index],
                  ordinary_bytes=sum(blocks.layout(model, board)[1]))
    if board == "main":
        # Single Boot reports the FD prefix on both FD and FY. Never use this
        # field as the physical part number or to determine the export size.
        result["single_boot_prefix"] = "TMPM330FW" if model == "bass" else "TMPM330FD"
    else:
        result["silicon_family"] = result["part"].split("A-")[0]
    return result


def _template(case):
    record = dict(format=FORMAT, model=case["model"], unit=case["unit"],
                  revision=case["revision"], original_boards=case["independence"]["original_boards"])
    for board in BOARDS:
        fields = ("board_alias", "revision", "assembly", "part", "ordinary_bytes", OPTIONAL[board])
        record[board] = dict(report=case["identity"][board + "_board"], outcome=None,
                             **{stage: dict.fromkeys(fields) for stage in STAGES})
    return record


def template(case):
    assessment.assess(case)
    return _template(case)


def _fields(record, expected):
    if type(record) is not dict or record.keys() != expected.keys():
        raise ValueError("Expected exactly " + ", ".join(expected))


def _bind(record, expected, editable):
    _fields(record, expected)
    for key, value in expected.items():
        if key not in editable and (type(record[key]) is not type(value) or record[key] != value):
            raise ValueError(f"Check {key} against the case and board record format")


def _inspect(model, board, stage, row, gaps, failures):
    profile = _profile(model, board)
    for field, value in row.items():
        label = f"{board}.{stage}.{field}"
        if value is None:
            if field != OPTIONAL[board]:
                gaps.append(label)
            continue
        if field == "ordinary_bytes":
            if type(value) is not int or value < 0:
                raise ValueError(f"{label} needs a nonnegative integer or null")
        elif type(value) is not str or not value.strip() or not value.isprintable():
            raise ValueError(f"{label} needs a printable label or null")
        elif field == "board_alias" and not re.fullmatch("[a-z0-9][a-z0-9_-]{0,47}", value):
            raise ValueError(f"{label} needs a private lowercase alias or null")

        if field not in profile or value == profile[field]:
            continue
        # A different documented model, wrong board or mismatched payload
        # conflicts with this example. Unknown markings need further research.
        if field == "ordinary_bytes" or any(
                value == _profile(m, b).get(field) for m in ASSEMBLIES for b in BOARDS):
            failures.append(label + ".profile_mismatch")
        else:
            gaps.append(label + ".unrecognized")


def review(case, record):
    result = assessment.assess(case)
    expected = _template(case)
    _bind(record, expected, BOARDS)
    scope = ("identity.", "independence.original_boards")
    gaps = [k for k in result["gaps"] if k.startswith(scope)]
    failures = [k for k in result["failures"] if k.startswith(scope)]
    aliases = {}
    for board in BOARDS:
        entry = record[board]
        _bind(entry, expected[board], (*STAGES, "outcome"))
        if entry["outcome"] is None:
            gaps.append(board + ".outcome")
        elif entry["outcome"] == "replaced":
            failures.append(board + ".replaced")
        elif entry["outcome"] != "retained":
            raise ValueError(f"{board} outcome must be retained, replaced or null")
        for stage in STAGES:
            row = entry[stage]
            _fields(row, expected[board][stage])
            _inspect(case["model"], board, stage, row, gaps, failures)
        old, new = entry["intake"], entry["return"]
        aliases[board] = {row["board_alias"] for row in (old, new) if row["board_alias"]}
        for field, before in old.items():
            if before is not None and new[field] is not None and before != new[field]:
                failures.append(f"{board}.{field}.changed")
    if aliases["main"] & aliases["panel"]:
        failures.append("board_alias.shared_between_boards")

    return dict(scope="board_records_only", gaps=gaps, failures=failures,
                status="conflicts" if failures else "gaps" if gaps else "manual_review",
                physical_restore="unverified", whole_instrument="unverified")


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    commands.add_parser("template").add_argument("case")
    check = commands.add_parser("check")
    check.add_argument("case")
    check.add_argument("records")
    args = cli.parse_args(argv)
    try:
        case = catalog.read(args.case)
        result = (template(case) if args.action == "template"
                  else review(case, catalog.read(args.records)))
        print(json.dumps(result, indent=2))
        return int(args.action == "check" and result["status"] != "manual_review")
    except OSError:
        print("Cannot read one of the selected files.", file=sys.stderr)
    except ValueError as error:
        print(f"Stop. {error}", file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
