"""Compare the fixed public host.cjs example with independent audio and MIDI readers."""

import argparse
from array import array
import csv
import json
from pathlib import Path
import re
import subprocess
import sys
import wave
import zipfile

from .daw import parse


RATE = 44100
FRAMES = 251370  # 0.5 × 0.6 + 6 × 0.4 + 4 × 0.5 quarter-note seconds, plus one second
SAMPLES = [0, 13230, 57330, 119070]


def require(condition, description):
    if not condition:
        raise ValueError(description)


def unpack(root):
    """Extract only the expected sibling files of our generated fixture."""
    with zipfile.ZipFile(root / "session.zip") as z:
        for entry in z.infolist():
            require(re.fullmatch(r"[A-Za-z0-9-]+\.[a-z]+", entry.filename)
                    and entry.file_size < 2_000_000, "Unexpected fixture file")
            with (root / entry.filename).open("xb") as f:
                f.write(z.read(entry))


def check_timing(root, manifest):
    require((manifest["from"], manifest["to"], manifest["bpm"], manifest["frames"])
            == (2, 4, 100, FRAMES), "Unexpected range, starting tempo or length")
    expected = [(0, 600000, "3/4"), (48, 400000, None),
                (288, None, "7/8"), (624, 500000, "4/4")]
    timing = manifest["timing"]
    require([(r["tick"], r.get("us"), r.get("meter")) for r in timing] == expected
            and [r["sample"] for r in timing] == SAMPLES, "Manifest map differs")
    song = parse((root / "sequence.mid").read_bytes())
    require(song.ppq == 960 and song.end == 10080 and len(song.notes) == 251
            and not any(ch == 1 for ch, *_ in song.notes), "MIDI notes or mute differ")
    require([(t, int.from_bytes(v, "big")) for t, v in song.tempos] ==
            [(0, 600000), (480, 400000), (6240, 500000)], "MIDI tempos differ")
    require([(t, v[0], 2 ** v[1]) for t, v in song.meters] ==
            [(0, 3, 4), (2880, 7, 8), (6240, 4, 4)], "MIDI meters differ")
    require([t for t, _ in song.markers] == [0, 2880, 6240], "MIDI cue positions differ")
    with (root / "cues.csv").open(encoding="utf-8", newline="") as f:
        cues = [(r["source_bar"], r["scene"], int(r["sample"]), float(r["seconds"]))
                for r in csv.DictReader(f)]
    require(cues == [("2", "A", 0, 0), ("3", "B", 57330, 1.3), ("4", "C", 119070, 2.7)],
            "Selected bar positions differ")
    print("Source bars 2-4, 251 attacks, 3/4 -> 7/8 -> 4/4, 100 -> 150 -> 120 BPM")


def read_audio(file):
    with wave.open(str(file)) as f:
        require((f.getframerate(), f.getnchannels(), f.getsampwidth()) == (RATE, 2, 2),
                "Expected stereo 44.1 kHz 16-bit PCM")
        samples = array("h", f.readframes(f.getnframes()))
    if sys.byteorder != "little":
        samples.byteswap()
    return samples


def compare_render(reference, audio, *, exact=False):
    """Compare both channels of each section and the tail after one shared offset."""
    if exact:
        require(len(audio) == len(reference), "Expected exactly the source frame count")
        require(audio == reference, "Render differs from the unshifted sum of the stereo sources")
        print(f"Unity-gain sum matched all {len(audio)//2} stereo frames exactly, "
              "lead 0 frames, maximum error 0 PCM units")
        return
    require(len(audio) >= len(reference), "Host render ended early")
    # Find the best alignment in the first 80 ms. Check the entire render below.
    probes = range(0, len(reference), 1709)
    def deviation(i):
        return sum(abs(audio[j + 2*i] - reference[j]) for j in probes)

    offset = min(range(min(RATE * 8 // 100, (len(audio)-len(reference))//2)+1), key=deviation)
    largest = 0
    for start, end in zip(SAMPLES + [FRAMES-RATE], SAMPLES[1:] + [FRAMES-RATE, FRAMES]):
        for ch in range(2):
            source = reference[2*start+ch:2*end:2]
            actual = audio[2*(start+offset)+ch:2*(end+offset):2]
            peak = max(map(abs, source))
            worst = max(abs(x-y) for x, y in zip(source, actual))
            largest = max(largest, worst)
            require(peak > 20 and worst <= max(4, peak * .01),
                    f"Sample mismatch at section {start}, channel {ch}, peak {peak}, "
                    f"max error {worst}, shift {offset} frames")
    print(f"Unity-gain sum matched every section and the release tail, lead {offset} frames, "
          f"maximum error {largest} PCM units")


def ardour_check(root, paths, expected):
    script = Path(__file__).with_name("host_ardour.lua")
    proc = subprocess.run(["ardour8-lua", script, root / "ardour", *paths],
                          text=True, stdout=subprocess.PIPE, timeout=90)
    if proc.returncode:
        print(proc.stdout)
        proc.check_returncode()
    rows = [tuple(map(int, line.split()[1:])) for line in proc.stdout.splitlines()
            if line.startswith("PCM ")]
    require(rows == expected, f"Ardour read mismatch in {len(rows)} channel summaries")
    print(f"Ardour read {len(rows)} channels, matching length, peak and weighted sample sums")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("folder", type=Path)
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--ardour", action="store_true", help="Read the extracted WAVs in Ardour 8")
    mode.add_argument("--render", type=Path, help="Compare a DAW mixdown with a manual sum")
    ap.add_argument("--exact", action="store_true", help="Require identical PCM and frame count")
    args = ap.parse_args()
    if args.exact and not args.render:
        ap.error("--exact requires --render")
    root = args.folder.resolve(strict=True)
    if not args.ardour and not args.render:
        unpack(root)
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    check_timing(root, manifest)
    names = [s["file"] for s in manifest["stems"]]
    require(len(names) == 23 and all(re.fullmatch(f"{i:02d}-[a-zA-Z0-9-]+\\.wav", n)
            for i, n in enumerate(names, 1)), "Expected 23 numbered WAVs")
    rpp = (root / "session.rpp").read_text(encoding="utf-8")
    require(re.findall(r'FILE "([^"]+)"', rpp) == names, "REAPER references differ")
    lines = [line.split() for line in rpp.splitlines()]
    points = [(float(x[1]), float(x[2]), int(x[3]), int(x[4]) if len(x) > 4 else None)
              for x in lines if x and x[0] == "PT"]
    require(points == [(0, 100, 1, 4*65536+3), (.3, 150, 1, None),
                       (1.3, 150, 1, 8*65536+7), (2.7, 120, 1, 4*65536+4)],
            "REAPER tempo or meter points differ")
    require([(float(x[2]), x[4]) for x in lines if x and x[0] == "MARKER"] ==
            [(0, 'A"'), (1.3, 'B"'), (2.7, 'C"')], "REAPER markers differ")
    for field, value in (("LENGTH", 5.7), ("POSITION", 0), ("SOFFS", 0), ("PLAYRATE", 1)):
        require([float(x[1]) for x in lines if x and x[0] == field] == [value] * 23,
                f"REAPER item {field} differs")
    paths = [root / name for name in names]
    total = array("i", [0]) * (2*FRAMES)
    expected = []
    for track, path in enumerate(paths, 1):
        data = read_audio(path)
        require(len(data) == len(total), "Unexpected stem length")
        require(any(data) == (track not in {2, 19, 22}), f"Unexpected silence or sound on {track}")
        for i, x in enumerate(data):
            total[i] += x
        if args.ardour:
            for ch in (0, 1):
                channel = data[ch::2]
                expected.append((track, ch, FRAMES, max(map(abs, channel)),
                                 sum(i*x for i, x in enumerate(channel, 1))))
    require(max(map(abs, total)) < 32767 and max(map(abs, total[-2*RATE:])) > 100,
            "Expected an unclipped sum with a release tail")
    print(f"23 stereo stems of {FRAMES} frames, 20 audible, 3 silent")
    if args.ardour:
        ardour_check(root, paths, expected)
    if args.render:
        compare_render(total, read_audio(args.render), exact=args.exact)


if __name__ == "__main__":
    main()
