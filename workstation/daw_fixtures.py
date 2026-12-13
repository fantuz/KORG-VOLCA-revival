"""Synthetic DAW exchange files. Originals always remain separate from exports."""

from hashlib import sha256
from pathlib import Path
import struct
import subprocess


def vlq(number):
    result = [number % 128]
    while number >= 128:
        number //= 128
        result.append(128 + number % 128)
    return bytes(reversed(result))


def meter(format):
    """Two encodings of the same 12 measures, authored outside Studio."""
    if format not in (0, 1):
        raise ValueError("Choose MIDI format 0 or 1")
    conductor, bass, keys, drums = [], [], [], []
    scale = 1 if format else 2

    def meta(at, kind, data):
        conductor.append((at, b"\xff" + bytes([kind]) + vlq(len(data)) + data))

    def note(part, at, length, channel, pitch, velocity):
        part.append((at, bytes([144 + channel, pitch, velocity])))
        part.append((at + length, bytes([(128 if format else 144) + channel, pitch, 0])))

    tick = 0
    for bar in range(12):
        width = 1920 if bar < 4 else 1440 if bar < 8 else 1200
        if bar in (0, 4, 8):
            beats, exponent = {0: (4, 2), 4: (3, 2), 8: (5, 3)}[bar]
            meta(tick, 88, bytes([beats, exponent, 24, 8]))
        if bar in (0, 8):
            meta(tick, 81, (500000 if not bar else 480000).to_bytes(3, "big"))
        if bar == 1:
            meta(tick + 240, 81, (600000).to_bytes(3, "big"))
        meta(tick, 6, f"Measure {bar + 1}".encode("ascii"))
        # Two attacks of the same pitch overlap on one channel in each measure.
        note(bass, tick + 37, 193, 0, 36 + bar, 112)
        note(bass, tick + 151, 166, 0, 36 + bar, 75)
        keys.append((tick, bytes([179, 74, 31 + bar])))
        keys.append((tick + 181, bytes([179, 74, 101 - bar])))
        for pitch in (60, 64, 67, 71):
            note(keys, tick + 247, 319, 3, pitch + bar, 94)
        note(drums, tick, 54, 9, 36, 100)
        note(drums, tick + 480, 51, 9, 38, 109)
        tick += width

    def chunk(events):
        out = bytearray()
        previous, status = 0, None
        for time, data in sorted(events, key=lambda event: event[0]):
            out.extend(vlq((time - previous) * scale))
            # Vary both the channel status encoding and release convention.
            out.extend(data[1:] if not format and data[0] == status else data)
            status = data[0] if data[0] < 240 else None
            previous = time
        out.extend(vlq((tick - previous) * scale) + b"\xff\x2f\x00")
        return b"MTrk" + struct.pack(">I", len(out)) + out

    tracks = [conductor, bass, keys, drums] if format else [conductor + bass + keys + drums]
    header = b"MThd" + struct.pack(">IHHH", 6, format, len(tracks), 480 * scale)
    return header + b"".join(map(chunk, tracks))


def studio(embedded, variant="plain"):
    """Use only Score.make(true). No local draft or device can supply data."""
    script = """
        require('./project.js')
        require('./midi.js')
        const p=Score.make(true)
        p.chaining=true
        const mode=process.argv[1]
        const opts=mode==='merged'?{format:0,ppq:480}:mode==='range'?{ppq:960,from:2,to:4}:{}
        process.stdout.write(MidiFile.encode(p,{embed:mode==='project',...opts}))
    """
    try:
        result = subprocess.run(["node", "-e", script, "project" if embedded else variant],
                                cwd=Path(__file__).parent, capture_output=True, timeout=30, check=True)
    except subprocess.SubprocessError as exc:
        raise RuntimeError("Could not generate Studio fixtures with Node.js") from exc
    return result.stdout


def write(folder):
    files = {"meter-type1.mid": meter(1), "meter-type0.mid": meter(0),
             "night-merged.mid": studio(False, "merged"), "night-daw.mid": studio(False, "range"),
             "night-project.mid": studio(True), "night-sequence.mid": studio(False)}
    folder.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        path = folder / name
        if path.is_symlink() or (path.exists() and (
                not path.is_file() or path.stat().st_size != len(data) or path.read_bytes() != data)):
            raise ValueError(f"Keep the existing {name} and choose a new folder")
    for name, data in files.items():
        path = folder / name
        if not path.exists():
            with path.open("xb") as stream:
                stream.write(data)
        print(sha256(data).hexdigest(), name)
