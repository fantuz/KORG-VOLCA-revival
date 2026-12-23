"""Trace two virtual Monotribes while retaining all eight pads of every part.

Positions are zero-based. Pad labels are one-based. Each position spans 24
model ticks. No device, firmware image or operating system MIDI port is used.
"""

import argparse
import json
from pathlib import Path

from .linked import phase
from .sequence import PARTS, _check_index, example
from .synth import MID, TICKS, Phrase, Step, example_phrase


FORMAT = "monotribe-panel/1"
ROWS = ("synth", *PARTS)


def _unit(alias):
    drums = example(alias).to_dict()
    unit = {}
    for part, levels in drums.items():
        unit[part] = [dict(active=True, level=level, half=0, roll=1) for level in levels]
    phrase = example_phrase().to_list()
    phrase.extend([dict(note=67, gate=12, tie=False, half=None),
                   dict(note=63, gate=16, tie=False, half=65),
                   dict(note=60, gate=20, tie=False, half=None)])
    volumes = (108, 72, 94, 110, 88, 88, 100, 110)
    unit["synth"] = [dict(pad, active=i < 5, volume=volumes[i]) for i, pad in enumerate(phrase)]
    if alias == "A":
        unit["tone"] = dict(wave="saw", cutoff=1800, env="decay")
        unit["kick"][5]["half"] = 82
        unit["hat"][3]["half"] = 51
    else:
        unit["tone"] = dict(wave="square", cutoff=1100, env="gate")
        for pad in unit["synth"]:
            for key in ("note", "half"):
                if pad[key] is not None:
                    pad[key] -= 5
        unit["hat"].append(dict(active=False, level=78, half=48, roll=2))
        unit["snare"][7].update(level=68, half=88, roll=3)
        unit["kick"][6]["half"] = 87
    return unit


def example_project():
    """Return fresh, editable A and B parts with a 560-position linked cycle."""
    return dict(format=FORMAT, bpm=120, mode="link", a=_unit("A"), b=_unit("B"))


def _keys(obj, fields, where):
    if not isinstance(obj, dict) or obj.keys() != set(fields):
        raise ValueError(f"{where} needs exactly {', '.join(fields)}")


def _integer(value, low, high, where):
    if type(value) is not int or not low <= value <= high:
        raise ValueError(f"{where} needs an integer from {low} to {high}")


def _step(pad):
    return Step(pad["note"], pad["gate"], pad["tie"], pad["half"])


def validate(project):
    """Reject malformed pads even when skipped or on the resting unit."""
    _keys(project, ("format", "bpm", "mode", "a", "b"), "Project")
    if project["format"] != FORMAT:
        raise ValueError(f"Expected {FORMAT}")
    if project["mode"] not in ("a", "b", "link", "both"):
        raise ValueError("Select a, b, link or both")
    _integer(project["bpm"], 40, 240, "Tempo")
    for unit in ("a", "b"):
        _keys(project[unit], ("tone", *ROWS), unit)
        tone = project[unit]["tone"]
        _keys(tone, ("wave", "cutoff", "env"), f"{unit} tone")
        if tone["wave"] not in ("saw", "triangle", "square"):
            raise ValueError("Select saw, triangle or square")
        if tone["env"] not in ("decay", "gate", "attack"):
            raise ValueError("Select decay, gate or attack")
        _integer(tone["cutoff"], 100, 10000, f"{unit} cutoff")
        for part in ROWS:
            row = project[unit][part]
            if not isinstance(row, list) or len(row) != 8:
                raise ValueError(f"{unit} {part} needs a list of eight pads")
            for i, pad in enumerate(row, 1):
                where = f"{unit} {part} pad {i}"
                if part == "synth":
                    _keys(pad, ("active", "note", "half", "gate", "tie", "volume"), where)
                    _step(pad)
                    _integer(pad["volume"], 0, 127, f"{where} volume")
                else:
                    _keys(pad, ("active", "level", "half", "roll"), where)
                    for key in ("level", "half"):
                        _integer(pad[key], 0, 127, f"{where} {key}")
                    _integer(pad["roll"], 1, 4, f"{where} roll")
                if type(pad["active"]) is not bool:
                    raise ValueError(f"{where} active must be a boolean")
            if not any(pad["active"] for pad in row):
                raise ValueError(f"{unit} {part} needs an active pad")


def _hits(unit, pads):
    hits = []
    for part in PARTS:
        pad = unit[part][pads[part] - 1]
        for start, level in ((0, pad["level"]), (MID, pad["half"])):
            if level:
                for tick in range(start, start + MID, MID // pad["roll"]):
                    hits.append(dict(tick=tick, part=part, level=level))
    # Stable sorting preserves kick, snare, hat order at simultaneous ticks.
    return sorted(hits, key=lambda hit: hit["tick"])


def _players(mode, index):
    if mode == "link":
        unit, local = phase(index)
        return ((unit.lower(), local),)
    if mode == "both":
        return (("a", index), ("b", index))
    return ((mode, index),)


def render(project, count, start=0):
    """Render JSON frames with pad-local ticks and separate tied segments.

    Each positioned start attacks fresh. In both mode A precedes B for
    every position. A link handoff drops the previous unit's held pitch.
    """
    _check_index(start)
    _check_index(count)
    validate(project)
    enabled = {}
    clips = {}
    for unit in ("a", "b"):
        enabled[unit] = {
            part: [i for i, pad in enumerate(project[unit][part], 1) if pad["active"]]
            for part in ROWS
        }
        # Use the original phrase renderer for midpoint clipping, then join
        # only across boundaries that were actually played by the same unit.
        clips[unit] = [Phrase((_step(pad),)).notes(1) for pad in project[unit]["synth"]]
    frames = []
    held = {}
    for index in range(start, start + count):
        carry = {}
        for unit, local in _players(project["mode"], index):
            pads = {part: row[local % len(row)] for part, row in enabled[unit].items()}
            slot = pads["synth"] - 1
            synth = project[unit]["synth"][slot]
            notes = []
            for tick, duration, pitch in clips[unit][slot]:
                tie = tick == 0 and synth["tie"] and held.get(unit) == pitch
                notes.append(dict(tick=tick, pitch=pitch, gate=duration, tie=tie))
                if tick + duration == TICKS:
                    carry[unit] = pitch
            frames.append(dict(index=index, unit=unit, local=local, pads=pads,
                               volume=synth["volume"], notes=notes,
                               hits=_hits(project[unit], pads)))
        held = carry
    return frames


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", nargs="?", type=Path, help="saved panel JSON (default: demo)")
    parser.add_argument("--start", type=int, default=0, help="zero-based global position")
    parser.add_argument("--count", type=int, default=16, help="number of global positions")
    output = parser.add_mutually_exclusive_group()
    output.add_argument("--example", action="store_true", help="print the demo project as JSON")
    output.add_argument("--json", action="store_true", help="print full frame data as JSON")
    args = parser.parse_args()
    if args.example:
        if args.project:
            parser.error("Use --example without a project file")
        print(json.dumps(example_project(), indent=2))
        return
    try:
        project = (json.loads(args.project.read_text(encoding="utf-8-sig"))
                   if args.project else example_project())
        frames = render(project, args.count, args.start)
    except (OSError, ValueError, RecursionError) as error:
        parser.error(str(error))
    if args.json:
        print(json.dumps(frames))
        return
    print("Index  Unit  Local  Pads S/K/SN/H  Vol  Notes (tick:pitch/gate, ~tie)  Drums (tick:part/level)")
    for frame in frames:
        pads = " ".join(str(frame["pads"][part]) for part in ROWS)
        notes = " ".join(f"{n['tick']}:{'~' if n['tie'] else ''}{n['pitch']}/{n['gate']}"
                         for n in frame["notes"]) or "-"
        drums = " ".join(f"{h['tick']}:{h['part']}/{h['level']}" for h in frame["hits"]) or "-"
        print(f"{frame['index']:5}  {frame['unit'].upper():>4}  {frame['local']:5}  "
              f"{pads:13}  {frame['volume']:3}  {notes:28}  {drums}")


if __name__ == "__main__":
    main()
