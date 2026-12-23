"""Compare two existing common-timebase MIDI probe logs. No device access or writes."""

import argparse
from io import StringIO
import json
from pathlib import Path
from statistics import median
import sys

from . import midilog


MIN_ATTACKS = 8
MIN_SPAN_US = 1_000_000
MAX_MAD_US = 1_000
MAX_P95_US = 2_000
MAX_DRIFT_US = 1_500
OUTLIER_US = 3_000


def _select(stream, port):
    if port not in ("IN", "OUT"):
        raise ValueError("Choose IN or OUT")
    # Validate both directions, then reuse the public completed-note projection
    # for the chosen direction. Never combine running statuses across ports.
    rows = midilog.parse(stream)
    selected = tuple(midilog.Row(r.us, "OUT", r.byte) for r in rows if r.port == port)
    return bytes(r.byte for r in selected), list(midilog.notes(selected))


def _ambiguity(notes):
    seen, held = set(), set()
    previous = -1
    for us, kind, channel, pitch, _ in notes:
        if us <= previous:
            return "simultaneous_note_timestamps"
        previous = us
        key = channel, pitch
        if kind == "on":
            if key in seen:
                return "repeated_probe_key"
            seen.add(key)
            held.add(key)
        elif key not in held:
            return "unmatched_release"
        else:
            held.remove(key)
    if held:
        return "incomplete_probe"
    return None


def compare(reference, observed, *, same_timebase=False, reference_port="OUT", observed_port="OUT"):
    """Read two ASCII text streams. Return a signed correction only for a stable match."""
    expected, a = _select(reference, reference_port)
    received, b = _select(observed, observed_port)
    reasons = []
    report = dict(format="monotribe-offset/1", physical_restore="unverified", synthetic=None,
                  reference_port=reference_port, observed_port=observed_port,
                  reference_events=len(a), observed_events=len(b), matched_events=0,
                  same_timebase=same_timebase is True, median_us=None, jitter_mad_us=None,
                  p95_abs_deviation_us=None, max_abs_deviation_us=None, drift_us=None,
                  outliers=None, suggested_offset_ms=None, reasons=reasons)
    if same_timebase is not True:
        reasons.append("shared_timebase_unconfirmed")
    if not a or not b:
        reasons.append("no_note_matches")
    elif len(a) != len(b):
        reasons.append("event_count_mismatch")
    elif any(x[1:] != y[1:] for x, y in zip(a, b)):
        reasons.append("event_or_order_mismatch")
    elif expected != received:
        # Reject lost interleaved clocks or changed framing too. Two different
        # encodings do not necessarily have the same last-byte latency.
        reasons.append("wire_stream_mismatch")
    else:
        issue = _ambiguity(a) or _ambiguity(b)
        if issue:
            reasons.append(issue)
    if reasons:
        return report

    # Compare absolute completion times. Subtracting either log's first
    # timestamp would erase the very shift this measurement is looking for.
    shifts = [y[0] - x[0] for x, y in zip(a, b)]
    center = median(shifts)
    deviations = sorted(abs(x - center) for x in shifts)
    n = len(shifts)
    quarter = max(1, n // 4)
    drift = median(shifts[-quarter:]) - median(shifts[:quarter])
    p95 = deviations[(95*n + 99)//100 - 1]
    mad = median(deviations)
    outliers = sum(x > OUTLIER_US for x in deviations)
    report.update(matched_events=n, median_us=center, jitter_mad_us=mad,
                  p95_abs_deviation_us=p95, max_abs_deviation_us=deviations[-1],
                  drift_us=drift, outliers=outliers)
    if n < MIN_ATTACKS*2:
        reasons.append("too_few_probes")
    if min(a[-1][0]-a[0][0], b[-1][0]-b[0][0]) < MIN_SPAN_US:
        reasons.append("passage_too_short")
    if mad > MAX_MAD_US or p95 > MAX_P95_US:
        reasons.append("unstable_jitter")
    if outliers:
        reasons.append("timing_outliers")
    if abs(drift) > MAX_DRIFT_US:
        reasons.append("timing_drift")
    if not -100_000 <= center <= 50_000:
        reasons.append("outside_offset_range")
    if not reasons:
        # The simulator takes whole milliseconds. Round halves away from zero.
        magnitude = int((abs(center)+500)//1000)
        report["suggested_offset_ms"] = -magnitude if center > 0 else magnitude
    return report


def demo():
    """Synthetic note pairs with a 4 ms lag and a little deterministic jitter."""
    def log(delay):
        lines = [midilog.HEADER]
        for n in range(8):
            start = 100_000 + n*160_000 + (delay + (n % 3 - 1)*100 if delay else 0)
            for offset, velocity in ((0, 96), (60_000, 0)):
                for i, value in enumerate((0x90, 48+n, velocity)):
                    lines.append(f"{start+offset+320*i},OUT,{value:02X}")
        return StringIO("\n".join(lines)+"\n")

    result = compare(log(0), log(4_000), same_timebase=True)
    result["synthetic"] = True
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("demo", help="Compare two invented MIDI probe logs")
    check = commands.add_parser("compare", help="Read two private normalized CSV files")
    check.add_argument("reference", type=Path)
    check.add_argument("observed", type=Path)
    check.add_argument("--same-timebase", action="store_true",
                       help="Confirm both timestamps have the same clock and origin")
    for side in ("reference", "observed"):
        check.add_argument(f"--{side}-port", choices=("IN", "OUT"), default="OUT")
    args = parser.parse_args(argv)
    try:
        if args.action == "demo":
            report = demo()
        else:
            if not args.reference.is_file() or not args.observed.is_file():
                raise ValueError("Expected two regular files")
            if args.reference.samefile(args.observed):
                raise ValueError("Supply two separate captures")
            with args.reference.open(encoding="ascii", newline="") as reference, \
                    args.observed.open(encoding="ascii", newline="") as observed:
                report = compare(reference, observed, same_timebase=args.same_timebase,
                                 reference_port=args.reference_port, observed_port=args.observed_port)
    except (ValueError, OSError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 1
    print(json.dumps(report, indent=2, sort_keys=True))
    return 2 if report["reasons"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
