"""Compare two validated host.cjs fixture exports, without shifting or trimming them."""

import argparse
from array import array
import json
from pathlib import Path
import re

from .host import FRAMES, RATE, read_audio, require


def difference(left, right):
    """Report exact interleaved PCM errors and the first nonzero stereo frame."""
    require(len(left) % 2 == 0 and len(right) % 2 == 0, "Partial stereo frame")
    lengths = [len(a) // 2 for a in (left, right)]
    starts = [next((i // 2 for i, value in enumerate(a) if value), None)
              for a in (left, right)]
    count = peak = 0
    for a, b in zip(left, right):
        if a != b:
            count += 1
            peak = max(peak, abs(a - b))
    return dict(frames=lengths, firstNonzero=starts, changedInOverlap=count,
                peakInOverlap=peak, unpairedFrames=abs(lengths[1] - lengths[0]))


def split_manifest(data):
    """Pre-quantization peaks are measurements. Compare all other fields exactly."""
    peaks = {}
    structure = []
    for track in data["stems"]:
        track = track.copy()
        peak = track.pop("peak")
        require(type(peak) in (int, float) and 0 <= peak <= 1, "Invalid source peak")
        require(track["file"] not in peaks and track["clipped"] == 0, "Duplicate or clipped source")
        peaks[track["file"]] = peak
        structure.append(track)
    return {**data, "stems": structure}, peaks


def comparison(left, right):
    versions = [(p / "chromium.txt").read_text(encoding="ascii").strip() for p in (left, right)]
    require(versions[0] == versions[1] and re.fullmatch(r"\d+(?:\.\d+){3}", versions[0]),
            "Use the same bundled Chromium version")
    for name in ("cues.csv", "sequence.mid", "session.rpp"):
        require((left / name).read_bytes() == (right / name).read_bytes(), f"Different {name}")
    (plan, peaks), (other, levels) = [
        split_manifest(json.loads((p / "manifest.json").read_bytes())) for p in (left, right)]
    require(plan == other, "Different export structure or timing")
    names = sorted(p.name for p in left.glob("*.wav"))
    require(len(names) == 23 and names == sorted(p.name for p in right.glob("*.wav")),
            "Expected the same 23 WAVs")
    require(names == sorted(peaks), "Source files differ from the manifest")
    totals = [array("i", [0]) * (2 * FRAMES) for _ in range(2)]
    tracks = {}
    for name in names:
        pair = [read_audio(root / name) for root in (left, right)]
        row = difference(*pair)
        require(row["frames"] == [FRAMES, FRAMES], f"{name} frame counts {row['frames']}")
        row["peakBeforeEncoding"] = [peaks[name], levels[name]]
        tracks[name] = row
        for data, total in zip(pair, totals):
            for i, value in enumerate(data):
                total[i] += value
    return dict(chromium=versions[0], sampleRate=RATE, tracks=tracks, mix=difference(*totals))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("left", type=Path)
    parser.add_argument("right", type=Path)
    args = parser.parse_args()
    require(args.left.resolve() != args.right.resolve(), "Use two independent exports")
    report = comparison(args.left, args.right)
    print(json.dumps(report, separators=(",", ":")), flush=True)
    for row in [report["mix"], *report["tracks"].values()]:
        require(row["firstNonzero"][0] == row["firstNonzero"][1], "Changed onset frame")
