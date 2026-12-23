"""Summarize one existing MIDI byte log offline. No device access or writes."""

import argparse
from io import StringIO
import json
from pathlib import Path
from statistics import median
import sys

from . import midilog


REALTIME = {0xF8: "clock", 0xFA: "start", 0xFB: "continue", 0xFC: "stop",
            0xFE: "active_sensing", 0xFF: "reset"}


def _range(stats, value):
    stats["count"] = stats.get("count", 0) + 1
    stats["min"] = min(value, stats.get("min", value))
    stats["max"] = max(value, stats.get("max", value))


def _channel(channels, status, data):
    channel = str(1 + (status & 15))
    entry = channels.setdefault(channel, {"notes": {}, "cc": {}, "pitch_bend": None,
                                          "other_messages": 0})
    kind = status >> 4
    key = str(data[0])
    if kind in (8, 9):
        note = entry["notes"].setdefault(key, {"on": 0, "off": 0, "unmatched_off": 0,
                                                "held_at_end": 0})
        if kind == 9 and data[1]:
            note["on"] += 1
            note["held_at_end"] += 1
        else:
            note["off"] += 1
            if note["held_at_end"]:
                note["held_at_end"] -= 1
            else:
                note["unmatched_off"] += 1
    elif kind == 11:
        _range(entry["cc"].setdefault(key, {}), data[1])
    elif kind == 14:
        if entry["pitch_bend"] is None:
            entry["pitch_bend"] = {}
        _range(entry["pitch_bend"], data[0] + (data[1] << 7))
    else:
        entry["other_messages"] += 1


def _direction(rows, port):
    channels = {}
    realtime = dict.fromkeys(REALTIME.values(), 0)
    intervals = []
    status = previous_clock = last_transport = None
    data = []
    byte_count = 0
    for row in rows:
        if row.port != port:
            continue
        byte_count += 1
        byte = row.byte
        if byte in REALTIME:
            event = REALTIME[byte]
            realtime[event] += 1
            if event == "clock":
                if previous_clock is not None:
                    intervals.append(row.us - previous_clock)
                previous_clock = row.us
            elif event != "active_sensing":
                # Never label a transport pause as an unexplained clock gap.
                previous_clock = None
                last_transport = event
            continue
        # midilog.parse already rejected bad framing, SysEx and partial input.
        # System Common clears the running status and its data is skipped.
        if byte >= 0x80:
            status = byte if byte < 0xF0 else None
            data = []
        elif status is not None:
            data.append(byte)
            if len(data) == (1 if 0xC0 <= status < 0xE0 else 2):
                _channel(channels, status, data)
                data = []
    typical = median(intervals) if intervals else None
    gaps = None
    if len(intervals) >= 3 and typical > 0:
        gaps = sum(value > 3 * typical for value in intervals)
    return {"bytes": byte_count, "channels": channels, "realtime": realtime,
            "last_transport": last_transport,
            "clock_intervals": {"count": len(intervals), "median_us": typical,
                                "max_us": max(intervals, default=None),
                                "over_three_medians": gaps}}


def inspect(stream):
    """Validate the entire input before projecting either direction."""
    rows = midilog.parse(stream)
    return {"format": "monotribe-log/1", "physical_restore": "unverified",
            "ports": {port: _direction(rows, port) for port in ("IN", "OUT")}}


DEMO = """us,port,byte
0,IN,FA
10,IN,F8
20,OUT,99
30,OUT,28
40,OUT,66
50,IN,B0
60,IN,07
70,IN,60
80,IN,0B
90,IN,7F
100,OUT,28
110,OUT,00
120,OUT,26
130,OUT,50
140,IN,E0
150,IN,00
20010,IN,F8
20020,IN,40
40010,IN,F8
160010,IN,F8
160020,IN,FC
"""


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("demo", help="Summarize an invented byte log")
    command = commands.add_parser("inspect", help="Read one normalized, private CSV")
    command.add_argument("log", type=Path)
    args = parser.parse_args(argv)
    try:
        if args.action == "demo":
            result = inspect(StringIO(DEMO))
        else:
            if not args.log.is_file():
                raise ValueError("Expected a regular file")
            with args.log.open(encoding="ascii", newline="") as stream:
                result = inspect(stream)
    except (ValueError, OSError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 1
    print(json.dumps(result, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
