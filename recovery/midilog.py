"""Read an existing MIDI byte log offline. Only write the result to stdout."""

import argparse
from io import StringIO
from pathlib import Path
import re
import sys
from typing import NamedTuple

from . import timing


HEADER = "us,port,byte"
MAX_ROWS = 100_000
MAX_US = 2**53 - 1
_LINE = re.compile(r"([0-9]{1,16}),(IN|OUT),([0-9a-fA-F]{2})")
_COMMON = {0xF1: 1, 0xF2: 2, 0xF3: 1, 0xF6: 0}
_REALTIME = {0xF8, 0xFA, 0xFB, 0xFC, 0xFE, 0xFF}


class Row(NamedTuple):
    us: int
    port: str
    byte: int


class _Decoder:
    """Keep framing and running status independent for each direction."""

    def __init__(self):
        self.status = None
        self.pending = None

    def feed(self, byte, line):
        if byte in _REALTIME:
            return
        if byte in (0xF0, 0xF7):
            raise ValueError(f"SysEx is outside this log format at row {line}")
        if byte >= 0x80:
            if byte >= 0xF0 and byte not in _COMMON:
                raise ValueError(f"Reserved status at row {line}")
            if self.pending is not None:
                raise ValueError(f"Interrupted MIDI message at row {line}")
            # A System Common message cancels channel running status.
            self.status = None if byte == 0xF6 else byte
            self.pending = None if byte == 0xF6 else []
            return

        if self.status is None:
            raise ValueError(f"Data without a MIDI status at row {line}")
        status = self.status
        if self.pending is None:
            self.pending = []  # First data byte under running status.
        self.pending.append(byte)
        needed = _COMMON.get(status, 1 if 0xC0 <= status <= 0xDF else 2)
        if len(self.pending) == needed:
            data, self.pending = self.pending, None
            if status >= 0xF0:
                self.status = None
            if 0x80 <= status <= 0x9F:
                pitch, velocity = data
                event = "on" if status >= 0x90 and velocity else "off"
                return event, (status & 15) + 1, pitch, velocity


def _line(stream):
    # Bound malformed rows even when a line terminator is missing.
    raw = stream.readline(32)
    if not raw:
        return None
    return raw[:-2] if raw.endswith("\r\n") else raw.removesuffix("\n")


def parse(stream):
    """Validate a normalized text stream and return its original bytes in order."""
    if _line(stream) != HEADER:
        raise ValueError(f"Expected header {HEADER}")
    rows = []
    decoders = {"IN": _Decoder(), "OUT": _Decoder()}
    while (raw := _line(stream)) is not None:
        if len(rows) >= MAX_ROWS:
            raise ValueError(f"Log exceeds {MAX_ROWS} bytes of MIDI")
        line = len(rows) + 2
        match = _LINE.fullmatch(raw)
        if not match:
            raise ValueError(f"Expected integer microseconds, IN or OUT and two hex digits at row {line}")
        time, port, value = match.groups()
        row = Row(int(time), port, int(value, 16))
        if row.us > MAX_US or (rows and row.us < rows[-1].us):
            raise ValueError(f"Out-of-range or decreasing timestamp at row {line}")
        decoders[port].feed(row.byte, line)
        rows.append(row)
    if not rows:
        raise ValueError("No MIDI bytes in log")
    for port, decoder in decoders.items():
        if decoder.pending is not None:
            raise ValueError(f"Truncated {port} MIDI message")
    return tuple(rows)


def _events(rows):
    out = _Decoder()
    for line, row in enumerate(rows, 2):
        if row.port == "IN":
            if row.byte == 0xF8:
                yield row.us, "clock", "", "", ""
        else:
            note = out.feed(row.byte, line)
            if note:
                yield (row.us, *note)


def notes(rows):
    """Yield (us, kind, channel, pitch, velocity) for OUT notes in parsed rows."""
    for event in _events(rows):
        if event[1] != "clock":
            yield event


def timing_csv(rows):
    """Project parsed rows to clocks and completed outgoing notes only."""
    lines = [timing.HEADER]
    for us, kind, channel, pitch, velocity in _events(rows):
        port = "IN" if kind == "clock" else "OUT"
        lines.append(f"{us},{port},{kind},{channel},{pitch},{velocity}")
    result = "\n".join(lines) + "\n"
    # Avoid returning a partial or unusable conversion.
    timing.parse(StringIO(result))
    return result


DEMO = """us,port,byte
0,IN,FA
1000,IN,F8
1300,OUT,90
1620,OUT,24
1940,OUT,64
21833,IN,F8
22133,OUT,24
22453,OUT,F8
22773,OUT,00
42667,IN,F8
46000,IN,FC
"""


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    demo = commands.add_parser("demo", help="Convert an invented MIDI byte log")
    demo.add_argument("--raw", action="store_true", help="Print the invented byte log instead")
    convert = commands.add_parser("convert", help="Print a normalized clock and note log")
    convert.add_argument("log", type=Path)
    args = parser.parse_args(argv)
    try:
        if args.action == "demo":
            result = DEMO if args.raw else timing_csv(parse(StringIO(DEMO)))
        else:
            if not args.log.is_file():
                raise ValueError("Expected a regular file")
            with args.log.open(encoding="ascii", newline="") as stream:
                result = timing_csv(parse(stream))
        sys.stdout.write(result)
        return 0
    except (ValueError, OSError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
