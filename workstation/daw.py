"""Compare musical events in two local MIDI files, independently of the browser."""

import argparse
from collections import Counter, defaultdict, deque
from dataclasses import dataclass, field
from hashlib import sha256
from io import BytesIO
import json
from math import lcm
from pathlib import Path
import sys
from zlib import crc32


LIMIT = 16 * 1024 * 1024
PREFIX = b"Volca Revival Studio/1:"


@dataclass
class Song:
    format: int
    tracks: int
    ppq: int
    end: int = 0
    notes: list = field(default_factory=list)       # channel, pitch, start, gate, velocity
    controllers: list = field(default_factory=list)  # channel, CC, time, value
    tempos: list = field(default_factory=list)
    meters: list = field(default_factory=list)
    markers: list = field(default_factory=list)
    other: list = field(default_factory=list)
    snapshots: list = field(default_factory=list)
    orphan_releases: int = 0
    overlaps: int = 0


def read(stream, count):
    data = stream.read(count)
    if len(data) != count:
        raise ValueError("Truncated MIDI data")
    return data


def integer(stream, count=1):
    return int.from_bytes(read(stream, count), "big")


def variable(stream):
    value = 0
    for _ in range(4):
        byte = integer(stream)
        value = value * 128 + (byte & 127)
        if byte < 128:
            return value
    raise ValueError("Invalid variable-length quantity")


def parse(data):
    """Read SMF events independently. Never execute embedded data or open ports."""
    if len(data) > LIMIT:
        raise ValueError("MIDI file exceeds 16 MiB")
    src = BytesIO(data)
    if read(src, 4) != b"MThd":
        raise ValueError("Expected a Standard MIDI File")
    header = BytesIO(read(src, integer(src, 4)))
    song = Song(*(integer(header, 2) for _ in range(3)))
    if (song.format not in (0, 1) or not 1 <= song.tracks <= 256
            or song.format == 0 and song.tracks != 1 or not 0 < song.ppq < 32768):
        raise ValueError("Use format 0 or 1 with a PPQ division")

    events = 0
    for _ in range(song.tracks):
        if read(src, 4) != b"MTrk":
            raise ValueError("Expected a track chunk")
        size = integer(src, 4)
        base = src.tell()
        track = BytesIO(read(src, size))
        active = defaultdict(deque)
        status = None
        tick = 0
        while True:
            events += 1
            if events > 1_000_000:
                raise ValueError("MIDI event limit exceeded")
            tick += variable(track)
            first = integer(track)
            if first >= 128:
                status = first
            elif status is None:
                raise ValueError("Missing channel status")
            else:
                track.seek(-1, 1)
            if status == 255:
                kind = integer(track)
                value = read(track, variable(track))
                status = None
                if kind == 47:
                    if value or track.tell() != size:
                        raise ValueError("Invalid end of track")
                    break
                if kind == 81:
                    if len(value) != 3 or not any(value):
                        raise ValueError("Invalid tempo")
                    song.tempos.append((tick, value))
                elif kind == 88:
                    if len(value) != 4 or not value[0] or value[1] > 7 or not value[3]:
                        raise ValueError("Invalid time signature")
                    song.meters.append((tick, value))
                elif kind == 6:
                    song.markers.append((tick, sha256(value).digest()))
                elif kind == 1 and value.startswith(PREFIX):
                    # Hash only the payload for equality. Do not deserialize private text.
                    offset = base + track.tell() - len(value) + len(PREFIX)
                    payload = value[len(PREFIX):]
                    song.snapshots.append((offset, sha256(payload[8:]).digest()))
                elif kind > 127:
                    raise ValueError("Invalid meta type")
                continue
            if status in (240, 247):
                payload = read(track, variable(track))
                song.other.append((tick, status, sha256(payload).digest()))
                status = None
                continue
            if status >= 240:
                raise ValueError("Invalid MIDI status")
            command, channel = divmod(status, 16)
            a = integer(track)
            b = 0 if command in (12, 13) else integer(track)
            if a >= 128 or b >= 128:
                raise ValueError("Invalid channel data")
            key = (channel, a)
            if command == 9 and b:
                if active[key]:
                    song.overlaps += 1
                active[key].append((tick, b))
            elif command in (8, 9):
                if active[key]:
                    start, velocity = active[key].popleft()
                    song.notes.append((*key, start, tick - start, velocity))
                else:
                    song.orphan_releases += 1
            elif command == 11:
                song.controllers.append((*key, tick, b))
            else:
                song.other.append((tick, status, a, b))
        for key, pending in active.items():
            song.notes.extend((*key, at, None, vel) for at, vel in pending)
        song.end = max(song.end, tick)
    if src.tell() != len(data):
        raise ValueError("Trailing data after the last track")

    # One bounded checksum over the original bytes. DAW rewrites of running
    # status may differ here even if Studio can normalize them on import.
    if len(song.snapshots) == 1:
        offset, digest = song.snapshots[0]
        raw = memoryview(data)
        crc = crc32(raw[offset + 8:], crc32(b"00000000", crc32(raw[:offset])))
        matched = raw[offset:offset + 8] == f"{crc:08x}".encode("ascii")
        song.snapshots[0] = (matched, digest)
    return song


def describe(song):
    state = "absent"
    if len(song.snapshots) > 1:
        state = "multiple"
    elif song.snapshots:
        state = "raw_crc_match" if song.snapshots[0][0] else "raw_crc_differs"
    return dict(format=song.format, tracks=song.tracks, ppq=song.ppq, notes=len(song.notes),
                controls=len(song.controllers), tempos=len(song.tempos), meters=len(song.meters),
                markers=len(song.markers), overlaps=song.overlaps, snapshot=state,
                unreleased=sum(n[3] is None for n in song.notes), orphan_releases=song.orphan_releases)


def by_voice(before, after, field, common):
    """Pair in order only for equal counts on one channel and pitch or CC."""
    def index(song):
        groups = defaultdict(list)
        scale = common // song.ppq
        for channel, number, time, *values in getattr(song, field):
            if field == "notes" and values[0] is not None:
                values[0] *= scale
            groups[channel, number].append((time * scale, *values))
        return groups

    left, right = index(before), index(after)
    result = dict(removed=0, added=0, paired=0, timing_changed=0, max_shift_ticks=0)
    if field == "notes":
        result.update(gates_changed=0, max_gate_shift_ticks=0, velocities_changed=0)
    else:
        result["values_changed"] = 0
    for key in left.keys() | right.keys():
        a, b = left[key], right[key]
        if len(a) != len(b):
            # Exact cancellation avoids matching everything to the next note
            # when a DAW inserted or dropped a repeated attack.
            counts = Counter(a)
            counts.subtract(b)
            result["removed"] += sum((+counts).values())
            result["added"] += sum((-counts).values())
            continue
        result["paired"] += len(a)
        a.sort(key=lambda event: event[0])
        b.sort(key=lambda event: event[0])
        for x, y in zip(a, b):
            shift = abs(x[0] - y[0])
            result["timing_changed"] += int(bool(shift))
            result["max_shift_ticks"] = max(result["max_shift_ticks"], shift)
            if field == "notes":
                result["velocities_changed"] += int(x[2] != y[2])
                result["gates_changed"] += int(x[1] != y[1])
                if None not in (x[1], y[1]):
                    result["max_gate_shift_ticks"] = max(result["max_gate_shift_ticks"],
                                                          abs(x[1] - y[1]))
            else:
                result["values_changed"] += int(x[1] != y[1])
    return result


def compare(before, after):
    """Report differences on a common integer timeline without disclosing text."""
    common = lcm(before.ppq, after.ppq)
    notes = by_voice(before, after, "notes", common)
    controllers = by_voice(before, after, "controllers", common)
    differences = {}
    for field in ("tempos", "meters", "markers", "other"):
        def index(song):
            return Counter((time * (common // song.ppq), *rest)
                           for time, *rest in getattr(song, field))
        left, right = index(before), index(after)
        differences[field] = dict(removed=sum((left - right).values()),
                                  added=sum((right - left).values()))
    end_delta = after.end * (common // after.ppq) - before.end * (common // before.ppq)
    same = (not end_delta and not before.orphan_releases and not after.orphan_releases
            and all(event[3] is not None for song in (before, after) for event in song.notes)
            and all(not value for counts in differences.values() for value in counts.values())
            and all(not value for counts in (notes, controllers)
                    for key, value in counts.items() if key != "paired"))
    if not before.snapshots or not after.snapshots:
        snapshot = "removed" if before.snapshots else "added" if after.snapshots else "absent"
    elif len(before.snapshots) != 1 or len(after.snapshots) != 1:
        snapshot = "ambiguous"
    else:
        snapshot = "retained" if before.snapshots[0][1] == after.snapshots[0][1] else "changed"
    intact = snapshot == "absent" or (snapshot == "retained" and
                                      before.snapshots[0][0] and after.snapshots[0][0])
    return dict(reference=describe(before), returned=describe(after), common_ppq=common,
                end_delta_ticks=end_delta, notes=notes, controllers=controllers, **differences,
                snapshot=snapshot, events_match=same, match=same and intact)


def load(path):
    with path.open("rb") as stream:
        return parse(stream.read(LIMIT + 1))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    fixtures = commands.add_parser("fixtures", help="Write public synthetic test sessions")
    fixtures.add_argument("folder", type=Path)
    check = commands.add_parser("compare", help="Compare a source file to an independent export")
    check.add_argument("reference", type=Path)
    check.add_argument("returned", type=Path)
    check.add_argument("--daw", help="Name of the application tested")
    check.add_argument("--version", help="Exact application version")
    args = parser.parse_args(argv)
    try:
        if args.command == "fixtures":
            from .daw_fixtures import write
            write(args.folder)
            return 0
        report = compare(load(args.reference), load(args.returned))
        report.update(daw=args.daw, version=args.version)
        print(json.dumps(report, indent=2))
        return int(not report["match"])
    except (ValueError, OSError, RuntimeError) as error:
        print(f"Cannot finish. {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
