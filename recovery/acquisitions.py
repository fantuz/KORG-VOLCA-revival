"""Review the reported origin of Bass and Keys digest lists without reading images."""

import argparse
from hashlib import sha256
import json
import re
import sys

from librarian import catalog
from . import board_records, byte_comparison


FORMAT = "revival-acquisition-history/1"
FIELDS = ("case", "boards", "timeline", "history", "record", "coverage", "digests")
REFERENCE = re.compile("ref:[a-z0-9][a-z0-9_.-]{0,63}")


def _template(inputs):
    # Bind the complete, ordered record set, including the earlier private
    # timeline and board records. An unchanged digest list alone is insufficient.
    result = dict(format=FORMAT, inputs_sha256=sha256(catalog.dumps(list(inputs))).hexdigest())
    for board in board_records.BOARDS:
        result[board] = dict(controller=board, capture=None, evidence=None, entities=None, complete=None)
    return result


def template(case, boards, timeline, history, record, coverage, digests):
    inputs = (case, boards, timeline, history, record, coverage, digests)
    byte_comparison._claims(inputs)
    return _template(inputs)


def _reference(value):
    return type(value) is str and REFERENCE.fullmatch(value)


def _validate(side):
    *inputs, note = side
    expected = _template(inputs)
    board_records._bind(note, expected, board_records.BOARDS)
    for board in board_records.BOARDS:
        row = note[board]
        board_records._bind(row, expected[board], ("capture", "evidence", "entities", "complete"))
        for key in ("capture", "evidence"):
            if row[key] is not None and not _reference(row[key]):
                raise ValueError("Expected a private reference or null")
        if row["complete"] is not None and type(row["complete"]) is not bool:
            raise ValueError("Expected a boolean or null for the source history")
        path = row["entities"]
        if path is not None and (type(path) is not list or not 1 <= len(path) <= 64
                                 or not all(map(_reference, path)) or len(set(path)) != len(path)):
            raise ValueError("Expected a short non-repeating list of private references")
    return note


def _same(x, y):
    return None if x is None or y is None else x == y


def source_index(sessions):
    """Number labels only within this validated collection. Never emit a private identifier."""
    numbers, uses, histories = {}, {}, []
    for i, session in enumerate(sessions, 1):
        def identify(value, role, board=None):
            if value is None:
                return None
            key = numbers.setdefault(value, len(numbers) + 1)
            uses.setdefault(key, set()).add((role, board, i))
            return key

        item = dict(session=i, report=identify(session[-2]["report"], "report"))
        for board in board_records.BOARDS:
            row = session[-1][board]
            aliases = {s: identify(session[1][board][s]["board_alias"], "board", board)
                       for s in board_records.STAGES}
            for stage, evidence in sorted(session[4]["observations"].items()):
                aliases[stage] = identify(evidence[board], "board", board)
            aliases["coverage"] = identify(session[-3][board]["board_alias"], "board", board)
            item[board] = dict(boards=aliases, capture=identify(row["capture"], "capture", board),
                               evidence=identify(row["evidence"], "evidence", board),
                               entities=[identify(e, "entity", board) for e in row["entities"] or ()] or None,
                               complete=row["complete"])
        histories.append(item)

    # A report can describe both controllers. A label for a controller's
    # capture, specific evidence entry or entity must disambiguate them.
    collisions = []
    excluded = {board: set() for board in board_records.BOARDS}
    for key, entries in uses.items():
        roles = sorted({role for role, _, _ in entries})
        controllers = {board for _, board, _ in entries if board}
        if len(roles) == 1 and len(controllers) <= 1:
            continue
        collisions.append(dict(id=key, roles=roles))
        for _, board, i in entries:
            if board:
                excluded[board].add(i)
    return dict(histories=histories, collisions=collisions,
                excluded={board: sorted(ids) for board, ids in excluded.items()})


def _review(board, a, b, ambiguous, result):
    x, y = a["entities"] or [], b["entities"] or []
    same_capture = _same(a["capture"], b["capture"])
    same_evidence = _same(a["evidence"], b["evidence"])
    same_input = x[-1] == y[-1] if x and y else None
    common = set(x).intersection(y)
    traced = bool(x and y and a["complete"] and b["complete"])
    if ambiguous:
        result["gaps"].append(board + ".acquisition.ambiguous_reference")
    relation = "unknown"
    if result["reported_bytes"][board] is not None:
        # Evidence of reuse survives a missing earlier link. Absence of a
        # common label only matters if both chains were documented in full.
        if same_input:
            relation = "same_input"
        elif same_capture or common:
            relation = "shared_source"
        elif (traced and not ambiguous and same_capture is False and same_evidence is False
              and result["references"] == "distinct_references"
              and result["reported_bytes"][board]["paired_ranges"]):
            relation = "distinct_documented"
        if common and same_capture is False:
            result["failures"].append(board + ".entity_capture_conflict")
        if ([k for k in x if k in common] != [k for k in y if k in common]
                or traced and any(x[:x.index(k) + 1] != y[:y.index(k) + 1] for k in common)):
            result["failures"].append(board + ".entity_history_conflict")
    if relation != "distinct_documented":
        result["gaps"].append(board + ".acquisition." + relation)
    if not traced or same_capture is None or same_evidence is None:
        result["gaps"].append(board + ".acquisition.incomplete")
    if same_evidence:
        result["gaps"].append(board + ".acquisition.shared_evidence")
    return dict(relation=relation, same_capture=same_capture, same_evidence=same_evidence,
                same_input=same_input, common_entities=len(common) if x and y else None,
                complete_a=a["complete"], complete_b=b["complete"])


def compare(a, b):
    """Keep all prior gaps, digest failures and unverified physical claims."""
    if len(a) != 8 or len(b) != 8:
        raise ValueError("Expected seven declaration files and one acquisition history per side")
    result = byte_comparison.compare(a[:-1], b[:-1])
    left, right = _validate(a), _validate(b)
    index = source_index((a, b))
    if any("board" in item["roles"] for item in index["collisions"]):
        result["failures"].append("pair.board_alias.shared_between_boards")
    rows = {board: _review(board, left[board], right[board], index["excluded"][board], result)
            for board in board_records.BOARDS}
    result.update(scope="reported_bytes_and_acquisition_history", source_history=rows,
                  status="conflicts" if result["failures"] else "gaps" if result["gaps"] else "manual_review")
    return result


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    make = commands.add_parser("template")
    for key in FIELDS:
        make.add_argument(key)
    check = commands.add_parser("compare")
    for side in ("--a", "--b"):
        check.add_argument(side, nargs=8, metavar=FIELDS + ("acquisition",), required=True)
    args = cli.parse_args(argv)
    try:
        if args.action == "template":
            print(json.dumps(template(*(catalog.read(getattr(args, k)) for k in FIELDS)), indent=2))
            return 0
        result = compare([catalog.read(f) for f in args.a], [catalog.read(f) for f in args.b])
        print(json.dumps(result, indent=2))
        return int(result["status"] != "manual_review")
    except (ValueError, OSError):
        print("Cannot review histories. Check the records, references and source order.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
