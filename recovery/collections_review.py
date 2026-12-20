"""Compare private Bass or Keys acquisition records across sessions, offline."""

import argparse
from itertools import combinations
import json
from pathlib import Path
import sys

from librarian import catalog
from . import acquisitions, board_records


MAX_SESSIONS = 16
FIELDS = acquisitions.FIELDS + ("acquisition",)


def compare(sessions):
    """Keep every pairwise decision. Session numbers refer only to input order."""
    if not 2 <= len(sessions) <= MAX_SESSIONS:
        raise ValueError("Expected 2 to 16 sessions")
    pairs = []
    counts = dict(conflicts=0, gaps=0, manual_review=0)
    for (i, a), (j, b) in combinations(enumerate(sessions, 1), 2):
        result = acquisitions.compare(a, b)
        counts[result["status"]] += 1
        pairs.append(dict(a=i, b=j, **result))

    # The last entity is a claimed input even in a partial chain. Index only
    # exact labels, never a digest, a shared ancestor or a transitive match.
    shared, missing = {}, {}
    for board in board_records.BOARDS:
        inputs = {}
        missing[board] = []
        for i, session in enumerate(sessions, 1):
            path = session[-1][board]["entities"]
            if path:
                inputs.setdefault(path[-1], []).append(i)
            else:
                missing[board].append(i)
        shared[board] = [group for group in inputs.values() if len(group) > 1]

    index = acquisitions.source_index(sessions)
    # A third report can contradict a chain that looked separate from the
    # target in isolation. Keep pair results intact for a direct audit.
    for board, ids in index["excluded"].items():
        invalid = {board + ".entity_capture_conflict", board + ".entity_history_conflict"}
        index["excluded"][board] = sorted(set(ids) | {p[side] for p in pairs
                                                     if invalid.intersection(p["failures"])
                                                     for side in ("a", "b")})
    return dict(scope="reported_acquisition_sessions", sessions=len(sessions), source_index=index,
                status="conflicts" if counts["conflicts"] else "gaps" if counts["gaps"] else "manual_review",
                pair_counts=counts, shared_inputs=shared, missing_inputs=missing, pairs=pairs,
                independent_reads="unverified", bytes_equal="unverified",
                physical_restore="unverified", whole_instrument="unverified")


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--session", type=Path, action="append", required=True, metavar="FOLDER")
    args = cli.parse_args(argv)
    try:
        if not 2 <= len(args.session) <= MAX_SESSIONS:
            raise ValueError("Invalid session count")
        sessions = [[catalog.read(folder / (name + ".json")) for name in FIELDS]
                    for folder in args.session]
        result = compare(sessions)
    except (OSError, ValueError):
        print("Check the 2 to 16 session folders, records and instrument identity.", file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2))
    return int(result["status"] != "manual_review")


if __name__ == "__main__":
    raise SystemExit(main())
