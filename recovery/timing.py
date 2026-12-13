"""Compare existing MIDI clock and note logs offline. No ports or file writes."""

import argparse
from bisect import bisect_right
import csv
from io import StringIO
import json
from pathlib import Path
import sys


HEADER = "us,port,event,channel,pitch,velocity"


def parse(stream):
    rows = csv.reader(stream, strict=True)
    if next(rows, None) != HEADER.split(","):
        raise ValueError(f"Expected header {HEADER}")
    clocks, notes = [], []
    last = -1
    for line, row in enumerate(rows, 2):
        if len(row) != 6 or not row[0].isascii() or not row[0].isdecimal():
            raise ValueError(f"Expected six columns and integer microseconds at row {line}")
        timestamp = int(row[0])
        if timestamp < last:
            raise ValueError(f"Time went backwards at row {line}")
        last = timestamp
        if row[1:] == ["IN", "clock", "", "", ""]:
            if clocks and timestamp == clocks[-1]:
                raise ValueError(f"Duplicate clock time at row {line}")
            clocks.append(timestamp)
            continue
        if (row[1] != "OUT" or row[2] not in ("on", "off")
                or not all(v.isascii() and v.isdecimal() for v in row[3:])):
            raise ValueError(f"Expected an IN clock or OUT note at row {line}")
        channel, pitch, velocity = map(int, row[3:])
        if not (1 <= channel <= 16 and pitch <= 127 and velocity <= 127):
            raise ValueError(f"Invalid note fields at row {line}")
        kind = row[2] if velocity else "off"
        notes.append((timestamp, kind, channel, pitch, velocity))
    if len(clocks) < 2 or not notes or notes[0][0] < clocks[0]:
        raise ValueError("Need two or more IN clocks and OUT notes starting at or after clock one")
    return clocks, notes


def compare(before, after):
    """Align clock ordinals and keep each original note's clock anchor fixed."""
    clocks, notes = before
    other, played = after
    if len(clocks) != len(other) or len(notes) != len(played):
        raise ValueError("Clock counts and note event counts must match across captures")
    drift = [(b - other[0]) - (a - clocks[0]) for a, b in zip(clocks, other)]
    errors = []
    for n, (a, b) in enumerate(zip(notes, played), 1):
        if a[1:] != b[1:]:
            raise ValueError(f"OUT note or ordering mismatch at event {n}: {a[1:]} vs {b[1:]}")
        anchor = bisect_right(clocks, a[0]) - 1
        errors.append((b[0] - other[anchor]) - (a[0] - clocks[anchor]))
    peak = max(range(len(errors)), key=lambda i: abs(errors[i]))
    return dict(in_clocks=len(clocks), out_events=len(notes),
                final_clock_drift_us=drift[-1], max_abs_clock_drift_us=max(map(abs, drift)),
                max_abs_note_error_us=abs(errors[peak]), worst_event=peak + 1,
                worst_event_shift_us=errors[peak], physical_restore="unverified")


def demo():
    before = HEADER + """
0,IN,clock,,,
300,OUT,on,1,36,100
20833,IN,clock,,,
21233,OUT,off,1,36,0
41667,IN,clock,,,
"""
    after = HEADER + """
1200,IN,clock,,,
1500,OUT,on,1,36,100
22043,IN,clock,,,
22503,OUT,on,1,36,0
42887,IN,clock,,,
"""
    return compare(parse(StringIO(before)), parse(StringIO(after)))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("demo", help="Compare two invented traces")
    check = commands.add_parser("compare", help="Compare two private normalized CSV files")
    check.add_argument("before", type=Path)
    check.add_argument("after", type=Path)
    check.add_argument("--tolerance-us", type=int, help="Optional limit for both peak errors")
    args = parser.parse_args(argv)
    try:
        if args.action == "demo":
            print(json.dumps(demo(), indent=2))
            return 0
        if args.before.samefile(args.after):
            raise ValueError("Supply two different captures")
        with args.before.open(encoding="utf-8-sig", newline="") as a, \
                args.after.open(encoding="utf-8-sig", newline="") as b:
            report = compare(parse(a), parse(b))
        if args.tolerance_us is not None:
            if args.tolerance_us < 0:
                raise ValueError("Tolerance must be nonnegative")
            report["within_tolerance"] = max(report["max_abs_clock_drift_us"],
                                             report["max_abs_note_error_us"]) <= args.tolerance_us
        print(json.dumps(report, indent=2))
        return int(not report.get("within_tolerance", True))
    except (OSError, ValueError, csv.Error) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
