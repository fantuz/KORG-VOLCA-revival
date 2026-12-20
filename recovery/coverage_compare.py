"""Compare two Bass or Keys service declarations offline, without reading firmware."""

import argparse
from collections import Counter
import json
import sys

from librarian import catalog
from . import board_records, coverage_review


PREVIEW = 16


def _claims(rows):
    if rows is None:
        return None
    return Counter((r["offset"], r["length"], r["state"]) for r in rows)


def _changes(a, b):
    # Advance to the next boundary in either ordered partition. Never allocate
    # a byte array or infer what an omitted byte might have contained.
    i = j = start = changed = common = lost = gained = 0
    boundaries_a = boundaries_b = runs = 0
    preview = []
    last = None
    while i < len(a):
        end_a, left = a[i]
        end_b, right = b[j]
        end = min(end_a, end_b)
        length = end - start
        if left == right == "read":
            common += length
        if left != right:
            changed += length
            if left == "read":
                lost += length
            if right == "read":
                gained += length
            if last != (left, right):
                runs += 1
                if runs <= PREVIEW:
                    preview.append(dict(offset=start, length=length, a=left, b=right))
            elif runs <= PREVIEW:
                preview[-1]["length"] += length
        last = (left, right)
        if end_a < end_b:
            boundaries_a += 1
        if end_b < end_a:
            boundaries_b += 1
        if end == end_a:
            i += 1
        if end == end_b:
            j += 1
        start = end
    return dict(changed_bytes=changed, read_in_both_bytes=common, read_only_a_bytes=lost,
                read_only_b_bytes=gained, boundaries_only_a=boundaries_a, boundaries_only_b=boundaries_b,
                changed_spans=runs, first_changes=preview)


def compare(a, b):
    """Each argument is an ordered set of six inputs to coverage_review.review."""
    first, left = coverage_review.details(*a)
    second, right = coverage_review.details(*b)
    if any(a[0][key] != b[0][key] for key in ("model", "unit", "revision")):
        raise ValueError("The reports refer to different units or revisions")
    gaps, failures = [], []
    for label, review in (("a", first), ("b", second)):
        gaps.extend(label + "." + key for key in review["gaps"])
        failures.extend(label + "." + key for key in review["failures"])
    refs = a[-1]["report"], b[-1]["report"]
    if not all(refs):
        relation = "unknown"
    elif refs[0] == refs[1]:
        relation = "same_reference"
        gaps.append("pair.shared_report")
    else:
        relation = "distinct_references"

    results = {}
    for board in board_records.BOARDS:
        results[board] = None
        x, y = a[-1][board], b[-1][board]
        if x["board_alias"] is None or y["board_alias"] is None:
            continue
        if x["board_alias"] != y["board_alias"]:
            failures.append("pair." + board + ".alias_changed")
            continue
        # An unchanged private label alone cannot settle a conflicting record.
        if any(key == "board_alias.shared_between_boards" or
               (key.startswith(board + ".") and not key.startswith(board + ".coverage."))
               for report in (first, second) for key in report["failures"]):
            continue
        if board not in left or board not in right:
            continue
        revisions = {s[1][board][stage]["revision"] for s in (a, b) for stage in board_records.STAGES}
        if len(revisions - {None}) > 1:
            failures.append("pair." + board + ".revision_changed")
            continue
        row = _changes(left[board], right[board])
        row.update(same_totals=first["coverage"][board] == second["coverage"][board],
                   same_claims=_claims(x["ranges"]) == _claims(y["ranges"]))
        results[board] = row
    return dict(scope="two_declared_readback_maps", references=relation, comparison=results,
                coverage_a=first["coverage"], coverage_b=second["coverage"],
                gaps=gaps, failures=failures,
                status="conflicts" if failures else "gaps" if gaps else "manual_review",
                independent_reads="unverified", bytes_equal="unverified",
                physical_restore="unverified", whole_instrument="unverified")


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    fields = ("CASE", "BOARDS", "TIMELINE", "HISTORY", "RECORD", "COVERAGE")
    for side in ("--a", "--b"):
        cli.add_argument(side, nargs=len(fields), metavar=fields, required=True)
    args = cli.parse_args(argv)
    try:
        result = compare([catalog.read(f) for f in args.a], [catalog.read(f) for f in args.b])
        print(json.dumps(result, indent=2))
        return int(result["status"] != "manual_review")
    except (OSError, ValueError):
        print("Cannot compare coverage. Check both file sets, references and identities.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
