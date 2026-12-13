"""Offline Monotribe synth playback on the same position grid as the drums."""

from dataclasses import asdict, dataclass
from math import lcm
from typing import NamedTuple

from .sequence import Frame, Pattern, _check_index, example


TICKS = 24
MID = TICKS // 2


@dataclass(frozen=True)
class Step:
    note: int | None
    gate: int
    tie: bool = False
    half: int | None = None

    def __post_init__(self):
        for pitch in (self.note, self.half):
            if pitch is not None and (type(pitch) is not int or not 0 <= pitch <= 127):
                raise ValueError("Use a pitch from 0 to 127 or null for a rest")
        if type(self.gate) is not int or not 1 <= self.gate <= TICKS:
            raise ValueError("Gate must be 1 to 24 ticks")
        if type(self.tie) is not bool:
            raise ValueError("Tie must be a boolean")


class Note(NamedTuple):
    tick: int      # Relative to the beginning of this rendering
    duration: int
    pitch: int


@dataclass(frozen=True)
class Take:
    cycle: int  # Full phase return in positions
    drums: tuple[Frame, ...]
    synth_steps: tuple[int, ...]
    notes: tuple[Note, ...]


@dataclass(frozen=True)
class Phrase:
    steps: tuple[Step, ...]

    def __post_init__(self):
        if not isinstance(self.steps, (tuple, list)) or not 1 <= len(self.steps) <= 8:
            raise ValueError("Expected one to eight synth positions")
        if not all(isinstance(step, Step) for step in self.steps):
            raise ValueError("Each position needs a synth Step")
        object.__setattr__(self, "steps", tuple(self.steps))

    @classmethod
    def from_list(cls, data):
        if not isinstance(data, list) or not 1 <= len(data) <= 8:
            raise ValueError("Expected a JSON array of one to eight synth positions")
        for row in data:
            if not isinstance(row, dict) or row.keys() != {"note", "gate", "tie", "half"}:
                raise ValueError("Each position needs exactly note, gate, tie and half")
        return cls(tuple(Step(**row) for row in data))

    def to_list(self):
        return [asdict(step) for step in self.steps]

    def notes(self, count, start=0):
        """Render count positions with a fresh attack at a positioned start."""
        _check_index(count)
        _check_index(start)
        events = []
        for i in range(count):
            row = self.steps[(start + i) % len(self.steps)]
            tick = i * TICKS
            if row.note is not None:
                length = row.gate if row.half is None else min(row.gate, MID)
                prev = events[-1] if events else None
                if (row.tie and prev and prev.pitch == row.note
                        and prev.tick + prev.duration == tick):
                    events[-1] = Note(prev.tick, prev.duration + length, row.note)
                else:
                    events.append(Note(tick, length, row.note))
            if row.half is not None:
                events.append(Note(tick + MID, min(row.gate, MID), row.half))
        return tuple(events)

    def with_drums(self, drums, count, start=0):
        """Preserve both pattern lengths on one absolute timeline."""
        if not isinstance(drums, Pattern):
            raise ValueError("Expected a Monotribe drum pattern")
        events = self.notes(count, start)
        frames = tuple(drums.at(start + i) for i in range(count))
        positions = tuple(frame.index % len(self.steps) + 1 for frame in frames)
        return Take(lcm(drums.cycle, len(self.steps)), frames, positions, events)


def example_phrase():
    """C minor. Sustain the first C, then answer the late G with B-flat and E-flat."""
    return Phrase((Step(72, 24), Step(72, 8, tie=True), Step(None, 9, half=67),
                   Step(70, 8, half=75), Step(None, 12)))


if __name__ == "__main__":
    phrase = example_phrase()
    for unit in ("A", "B"):
        take = phrase.with_drums(example(unit), 5)
        print(f"{unit} returns to the opening phase after {take.cycle} positions")
    for event in phrase.notes(5):
        print(f"tick {event.tick:2}  duration {event.duration:2}  pitch {event.pitch}")
