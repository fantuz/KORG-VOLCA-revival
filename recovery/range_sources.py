"""Which earlier Bass or Keys reports support each target digest declaration?"""

import argparse
import json
from pathlib import Path
import sys

from librarian import catalog
from . import board_records, collections_review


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


def compare(sessions):
    result = collections_review.compare(sessions)
    target_id = len(sessions)
    direct = [pair for pair in result["pairs"] if pair["b"] == target_id]
    boards = {}
    for board in board_records.BOARDS:
        def claims(session):
            return sorted(session[-2][board], key=lambda x: x["offset"])

        target = claims(sessions[-1])
        rows = [dict(offset=x["offset"], length=x["length"], agree=[], disagree=[],
                     overlap=[], missing=[], unresolved=[]) for x in target]
        groups = {}
        for pair in direct:
            number = pair["a"]
            relation = pair["source_history"][board]["relation"]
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
        boards[board] = dict(source_groups=groups, target_unreported_bytes=missing, ranges=rows,
                             **_review_gaps(rows, groups, size))
    result.update(scope="reported_range_sources", target=target_id, range_sources=boards)
    return result


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--session", type=Path, action="append", required=True, metavar="FOLDER")
    args = cli.parse_args(argv)
    try:
        if not 2 <= len(args.session) <= collections_review.MAX_SESSIONS:
            raise ValueError("Invalid session count")
        sessions = [[catalog.read(folder / (name + ".json")) for name in collections_review.FIELDS]
                    for folder in args.session]
        result = compare(sessions)
    except (ValueError, OSError):
        print("Cannot compare ranges. Check the session folders and instrument records.", file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2))
    return int(result["status"] != "manual_review")


if __name__ == "__main__":
    raise SystemExit(main())
