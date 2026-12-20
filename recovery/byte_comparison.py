"""Compare service-reported SHA-256 values on matching Bass or Keys readback spans."""

import argparse
from hashlib import sha256
import json
import re
import sys

from librarian import catalog
from . import board_records, coverage_compare, coverage_review


def _template(coverage):
    document = {k: coverage[k] for k in ("model", "unit", "revision", "timeline", "report")}
    document.update(format="revival-reported-bytes/1", main=[], panel=[],
                    coverage_sha256=sha256(catalog.dumps(coverage)).hexdigest())
    return document


def template(case, boards, timeline, history, record, coverage):
    coverage_review.review(case, boards, timeline, history, record, coverage)
    return _template(coverage)


def _ranges(rows, spans):
    if type(rows) is not list:
        raise ValueError("Expected reported ranges")
    claims = {}
    for row in rows:
        if type(row) is not dict or row.keys() != {"offset", "length", "sha256"}:
            raise ValueError("Expected offset, length and sha256")
        start, size, digest = row["offset"], row["length"], row["sha256"]
        if (type(start) is not int or start < 0 or type(size) is not int or size <= 0 or
                type(digest) is not str or not re.fullmatch("[0-9a-f]{64}", digest)):
            raise ValueError("Invalid reported range or digest")
        if (start, size) in claims:
            raise ValueError("Duplicate digest range")
        claims[start, size] = digest

    # A digest can cover adjacent single reads, but must never bridge a gap,
    # intersect an ambiguous span or extend outside the ordinary byte view.
    index = previous_end = 0
    for start, size in sorted(claims):
        if start < previous_end:
            raise ValueError("Digest ranges must be disjoint")
        previous_end = start + size
        while index < len(spans) and spans[index][0] <= start:
            index += 1
        while index < len(spans) and spans[index][1] == "read" and spans[index][0] < previous_end:
            index += 1
        if index == len(spans) or spans[index][1] != "read":
            raise ValueError("Digest outside the declared single reads")
    return claims


def _claims(inputs):
    *sources, document = inputs
    _, maps = coverage_review.details(*sources)
    board_records._bind(document, _template(sources[-1]), board_records.BOARDS)
    return {k: _ranges(document[k], maps.get(k, ())) for k in board_records.BOARDS}


def compare(a, b):
    """Supply the six coverage inputs plus the bound digest declaration per side."""
    result = coverage_compare.compare(a[:-1], b[:-1])
    left, right = _claims(a), _claims(b)
    rows = {}
    for board, coverage in result["comparison"].items():
        rows[board] = None
        if coverage is None or result["references"] == "unknown":
            continue
        x, y = left[board], right[board]
        pairs = x.keys() & y.keys()
        disputed = sorted(key for key in pairs if x[key] != y[key])
        disputed_size = sum(size for _, size in disputed)
        paired_size = sum(size for _, size in pairs)
        missing = result["coverage_a"][board]["expected_bytes"] - paired_size
        rows[board] = dict(
            coverage_equal=coverage["changed_bytes"] == 0,
            reported_sha256="different" if disputed else "incomplete" if missing else "match",
            paired_ranges=len(pairs), only_a_ranges=len(x) - len(pairs), only_b_ranges=len(y) - len(pairs),
            matched_span_bytes=paired_size - disputed_size, disputed_span_bytes=disputed_size,
            uncompared_bytes=missing, disputed_ranges=len(disputed),
            first_disputed=[dict(offset=s, length=n) for s, n in disputed[:coverage_compare.PREVIEW]])
        if disputed:
            result["failures"].append(board + ".reported_digest_disagreement")
        if missing:
            result["gaps"].append(board + ".uncompared_bytes")
    result.update(scope="coverage_and_reported_sha256", reported_bytes=rows,
                  status="conflicts" if result["failures"] else "gaps" if result["gaps"] else "manual_review")
    return result


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    fields = ("case", "boards", "timeline", "history", "record", "coverage")
    make = commands.add_parser("template")
    for key in fields:
        make.add_argument(key)
    check = commands.add_parser("compare")
    for side in ("--a", "--b"):
        check.add_argument(side, nargs=7, metavar=fields + ("digests",), required=True)
    args = cli.parse_args(argv)
    try:
        if args.action == "template":
            print(json.dumps(template(*(catalog.read(getattr(args, key)) for key in fields)), indent=2))
            return 0
        result = compare([catalog.read(f) for f in args.a], [catalog.read(f) for f in args.b])
        print(json.dumps(result, indent=2))
        return int(result["status"] != "manual_review")
    except (OSError, ValueError):
        print("Cannot compare declarations. Check the coverage, identity and digest ranges.", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
