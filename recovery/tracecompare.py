"""Compare two existing MIDI byte logs offline, including incoming transport."""

import argparse
from collections import Counter
from io import StringIO
import json
from pathlib import Path
import sys
from typing import NamedTuple

from rhythm.midi import CLOCK, CONTINUE, SPP, START, STOP
from . import midilog, timing


_COMMANDS = {START: "start", CONTINUE: "continue", STOP: "stop", 0xFF: "reset"}


class _Command(NamedTuple):
    kind: str
    position: int | None
    clocks_seen: int
    us: int


def _timeline(rows):
    clocks, commands = [], []
    pending = None
    for us, port, byte in rows:
        if port != "IN":
            continue
        if byte == CLOCK:
            if clocks and us <= clocks[-1]:
                raise ValueError("IN clocks must have strictly increasing timestamps")
            clocks.append(us)
        elif byte in _COMMANDS:
            commands.append(_Command(_COMMANDS[byte], None, len(clocks), us))
        elif byte == SPP:
            pending = []
        elif pending is not None and byte < 128:
            # midilog.parse already validated framing. Realtime bytes can occur
            # inside SPP, so its time and ordinal belong to the last data byte.
            pending.append(byte)
            if len(pending) == 2:
                position = pending[0] | (pending[1] << 7)
                commands.append(_Command("spp", position, len(clocks), us))
                pending = None

    notes = list(midilog.notes(rows))
    if len(clocks) < 2 or not notes or notes[0][0] < clocks[0]:
        raise ValueError("Need two or more IN clocks and OUT notes at or after clock one")
    held = Counter()
    for index, (_, kind, channel, pitch, _) in enumerate(notes, 1):
        key = channel, pitch
        if kind == "on":
            held[key] += 1
        elif held[key]:
            held[key] -= 1
        else:
            raise ValueError(f"Unmatched OUT release at note event {index}")
    if any(held.values()):
        raise ValueError(f"Missing {sum(held.values())} OUT release(s) at end of log")
    return clocks, notes, commands


def compare(before, after, *, tolerance_us=None):
    """Compare two tuples from midilog.parse, rejecting structural differences."""
    if tolerance_us is not None and (type(tolerance_us) is not int or tolerance_us < 0):
        raise ValueError("Tolerance must be a nonnegative integer in microseconds")
    clocks, notes, commands = _timeline(before)
    other, played, received = _timeline(after)
    if len(commands) != len(received):
        raise ValueError("IN transport command counts differ")
    peak = shift = None
    for index, (a, b) in enumerate(zip(commands, received), 1):
        if (a.kind, a.position) != (b.kind, b.position):
            raise ValueError(f"IN transport command or position mismatch at event {index}: "
                             f"{a.kind} {a.position} vs {b.kind} {b.position}")
        if a.clocks_seen != b.clocks_seen:
            raise ValueError(f"IN transport event {index} moved across a clock boundary")
        anchor = max(0, a.clocks_seen - 1)
        delta = (b.us - other[anchor]) - (a.us - clocks[anchor])
        if shift is None or abs(delta) > abs(shift):
            peak, shift = index, delta

    report = timing.compare((clocks, notes), (other, played))
    report.update(transport="matched" if commands else "unobserved",
                  transport_events=len(commands),
                  transport_counts=dict(Counter(c.kind for c in commands)),
                  max_abs_transport_error_us=None if shift is None else abs(shift),
                  worst_transport_event=peak, worst_transport_shift_us=shift)
    if tolerance_us is not None:
        report["tolerance_us"] = tolerance_us
        report["within_tolerance"] = max(report["max_abs_clock_drift_us"],
                                         report["max_abs_note_error_us"],
                                         abs(shift or 0)) <= tolerance_us
    return report


DEMO = midilog.DEMO + """46400,IN,F2
46800,IN,02
47000,IN,F8
47500,IN,01
48000,IN,FB
68000,IN,F8
69000,IN,FC
"""


def demo(*, tolerance_us=None):
    after = DEMO.replace("22773", "22833").replace("47500", "47580").replace("68000", "68020")
    return compare(midilog.parse(StringIO(DEMO)), midilog.parse(StringIO(after)),
                   tolerance_us=tolerance_us)


def _read(path):
    with path.open(encoding="ascii", newline="") as stream:
        return midilog.parse(stream)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    example = commands.add_parser("demo", help="Compare two invented byte logs")
    check = commands.add_parser("compare", help="Compare two existing normalized byte logs")
    check.add_argument("before", type=Path)
    check.add_argument("after", type=Path)
    for command in (example, check):
        command.add_argument("--tolerance-us", type=int, help="Optional limit for all observed peaks")
    args = parser.parse_args(argv)
    try:
        if args.action == "demo":
            report = demo(tolerance_us=args.tolerance_us)
        else:
            if not args.before.is_file() or not args.after.is_file():
                raise ValueError("Expected two regular files")
            if args.before.samefile(args.after):
                raise ValueError("Supply two different captures")
            report = compare(_read(args.before), _read(args.after), tolerance_us=args.tolerance_us)
        print(json.dumps(report, indent=2))
        return int(not report.get("within_tolerance", True))
    except (ValueError, OSError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
