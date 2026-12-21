"""Which earlier Bass or Keys reports support each target digest declaration?"""

import argparse
import json
from pathlib import Path
import sys

from librarian import catalog
from . import board_records, collections_review, label_history


def _compare_ranges(rows, target, earlier, number):
    # Both lists were validated as disjoint. Keep a longer earlier interval
    # active across every target it intersects. Never subdivide a digest.
    i = 0
    for row, claim in zip(rows, target, strict=True):
        start = claim["offset"]
        end = start + claim["length"]
        while i < len(earlier) and earlier[i]["offset"] + earlier[i]["length"] <= start:
            i += 1
        if i == len(earlier) or earlier[i]["offset"] >= end:
            row["missing"].append(number)
            continue
        j = i
        while j < len(earlier) and earlier[j]["offset"] < end:
            source = earlier[j]
            left, right = source["offset"], source["offset"] + source["length"]
            if (left, right) == (start, end):
                key = "agree" if claim["sha256"] == source["sha256"] else "disagree"
                row[key].append(number)
            else:
                offset = max(start, left)
                row["overlap"].append(dict(session=number, offset=offset, length=min(end, right)-offset))
            j += 1


def _review_gaps(rows, groups, size):
    """Count each target interval once, regardless of how many reports cite it."""
    unknown = set(groups.get("unknown", ()))
    gaps = []
    cursor = matched = disputed = unidentified = 0
    for row in rows:
        offset, length = row["offset"], row["length"]
        if size is not None and offset > cursor:
            gaps.append(dict(offset=cursor, length=offset-cursor, reason="target_unreported"))
        cursor = offset + length
        # An unidentified source still has a comparable digest claim when
        # its board and boundaries are known. Preserve both findings.
        exact = set(row["agree"] + row["disagree"])
        row["unknown_provenance"] = sorted(unknown & exact)
        if row["unknown_provenance"]:
            unidentified += length
        if row["disagree"]:
            disputed += length
            row["comparison"] = "conflict"
        elif row["agree"]:
            matched += length
            row["comparison"] = "agreement"
        else:
            row["comparison"] = "no_exact_interval"
            gaps.append(dict(offset=offset, length=length, reason="no_exact_interval"))
    if size is not None and cursor < size:
        gaps.append(dict(offset=cursor, length=size-cursor, reason="target_unreported"))
    return dict(uncompared_ranges=gaps if size is not None else None,
                uncompared_bytes=size-matched-disputed if size is not None else None,
                agreement_bytes=matched, conflict_bytes=disputed, unknown_provenance_bytes=unidentified)


def _relation(pair, board, excluded):
    relation = pair["source_history"][board]["relation"]
    if relation == "distinct_documented" and (pair["a"] in excluded or pair["b"] in excluded):
        return "unknown"
    return relation


def _disputes(sessions, pairs, board, excluded):
    """Find exact conflicts for all pairs, even if the last report omits that interval."""
    spans = {}
    claims = [{(r["offset"], r["length"]): r["sha256"] for r in side[-2][board]} for side in sessions]
    for pair in pairs:
        observed = pair["reported_bytes"][board]
        if not observed or not observed["disputed_ranges"]:
            continue
        a, b = pair["a"], pair["b"]
        left, right = claims[a - 1], claims[b - 1]
        relation = _relation(pair, board, excluded)
        for span in left.keys() & right.keys():
            if left[span] != right[span]:
                spans.setdefault(span, {}).setdefault(relation, []).append([a, b])
    return [dict(offset=x, length=n, pairs=spans[x, n]) for x, n in sorted(spans)]


def _source_support(rows, pairs, board, target, excluded):
    """Count agreement with the last declaration, never infer physical reads.

    Two earlier reports can be distinct from the target while sharing an
    acquisition with one another. Require every edge of a three-way example.
    """
    separate = {(p["a"], p["b"]) for p in pairs
                if _relation(p, board, excluded) == "distinct_documented"}
    totals = dict(conflict=0, target_only=0, reused_or_unknown=0,
                  one_distinct_match=0, multiple_distinct_matches=0)
    for row in rows:
        matches = sorted(i for i in row["agree"] if (i, target) in separate)
        # Keep a small auditable witness rather than merging histories transitively.
        witness = next(([a, b] for j, a in enumerate(matches)
                        for b in matches[j+1:] if (a, b) in separate), matches[:1])
        if row["disagree"]:
            status = "conflict"
            witness = []
        elif not row["agree"]:
            status = "target_only"
        elif not witness:
            status = "reused_or_unknown"
        elif len(witness) == 1:
            status = "one_distinct_match"
        else:
            status = "multiple_distinct_matches"
        row["support"] = dict(status=status, distinct_from_target=matches,
                              witness=witness, unconfirmed=sorted(set(row["agree"]) - set(matches)))
        totals[status] += row["length"]
    return totals


def compare(sessions, *, corrections=None, previous=None, earlier=(), review_numbers=None, registers=None):
    result = collections_review.compare(sessions)
    if registers is not None:
        if corrections is not None or previous is not None or earlier or review_numbers is not None:
            raise ValueError("Compare registers separately from individual histories")
        label_history.compare_registers(sessions, registers, result)
    elif earlier or review_numbers is not None:
        if corrections is None or previous is None:
            raise ValueError("Missing review history")
        label_history.compare_chain(sessions, [*earlier, previous, corrections], result, review_numbers)
    elif previous is not None:
        if corrections is None:
            raise ValueError("A previous history needs a candidate")
        label_history.compare_histories(sessions, previous, corrections, result)
    elif corrections is not None:
        label_history.apply(sessions, corrections, result)
    target_id = len(sessions)
    direct = [pair for pair in result["pairs"] if pair["b"] == target_id]
    boards = {}
    for board in board_records.BOARDS:
        def claims(session):
            return sorted(session[-2][board], key=lambda x: x["offset"])

        target = claims(sessions[-1])
        excluded = result["source_index"]["excluded"][board]
        rows = [dict(offset=x["offset"], length=x["length"], agree=[], disagree=[],
                     overlap=[], missing=[], unresolved=[]) for x in target]
        groups = {}
        for pair in direct:
            number = pair["a"]
            relation = _relation(pair, board, excluded)
            groups.setdefault(relation, []).append(number)
            if pair["reported_bytes"][board] is None:
                for row in rows:
                    row["unresolved"].append(number)
                continue
            _compare_ranges(rows, target, claims(sessions[number - 1]), number)
        size = sessions[-1][-3][board]["ordinary_bytes"]
        view = direct[0]["coverage_b"][board]
        if view is None or size != view["expected_bytes"]:
            size = None  # An unknown or contradictory view cannot define the gaps.
        missing = None if size is None else size - sum(x["length"] for x in target)
        support = _source_support(rows, result["pairs"], board, target_id, excluded)
        boards[board] = dict(source_groups=groups, support_bytes=support, target_unreported_bytes=missing, ranges=rows,
                             disputes=_disputes(sessions, result["pairs"], board, excluded),
                             **_review_gaps(rows, groups, size))
    result.update(scope="reported_range_sources", target=target_id, range_sources=boards)
    return result


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--session", type=Path, action="append", required=True, metavar="FOLDER")
    options = cli.add_mutually_exclusive_group()
    options.add_argument("--correction-template", action="store_true")
    options.add_argument("--corrections", type=Path)
    options.add_argument("--registers", type=Path, nargs=2, metavar=("FIRST", "SECOND"),
                         help="Compare two registers with overlapping declared or observed coverage")
    cli.add_argument("--previous-corrections", type=Path, action="append", default=[],
                     help="Repeat for each retained history, oldest first")
    cli.add_argument("--review-numbers", type=int, nargs="+",
                     help="Independent review numbers in order, including the candidate")
    args = cli.parse_args(argv)
    try:
        if not 2 <= len(args.session) <= collections_review.MAX_SESSIONS:
            raise ValueError("Invalid session count")
        sessions = [[catalog.read(folder / (name + ".json")) for name in collections_review.FIELDS]
                    for folder in args.session]
        if (args.previous_corrections or args.review_numbers) and not args.corrections:
            raise ValueError("Missing candidate")
        if args.correction_template:
            collections_review.compare(sessions)
            print(json.dumps(label_history.template(sessions), indent=2))
            return 0
        ledger = catalog.read(args.corrections) if args.corrections else None
        if args.corrections and ledger is None:
            raise ValueError("Expected a corrections ledger")
        if len(args.previous_corrections) > 31 or (args.review_numbers and not args.previous_corrections):
            raise ValueError("Invalid review chain")
        prior = [catalog.read(path) for path in args.previous_corrections]
        if any(x is None for x in prior):
            raise ValueError("Missing earlier history")
        if args.registers and args.registers[0].samefile(args.registers[1]):
            raise ValueError("Expected separate register files")
        registers = [catalog.read(path) for path in args.registers] if args.registers else None
        result = compare(sessions, corrections=ledger, previous=prior[-1] if prior else None,
                         earlier=prior[:-1], review_numbers=args.review_numbers, registers=registers)
    except (ValueError, OSError):
        print("Cannot compare ranges. Check the session folders and instrument records.", file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2))
    return int(result["status"] != "manual_review")


if __name__ == "__main__":
    raise SystemExit(main())
