"""Three independent drum loops, advanced one musical position at a time."""

from dataclasses import dataclass
from math import lcm


PARTS = ("kick", "snare", "hat")


def _check_index(index):
    if type(index) is not int or index < 0:
        raise ValueError("Expected a nonnegative integer position")


@dataclass(frozen=True)
class Frame:
    index: int  # Absolute zero-based position
    steps: tuple[int, int, int]  # One-based active positions in PARTS order
    levels: tuple[int, int, int]


@dataclass(frozen=True)
class Pattern:
    """One to eight active positions per part. Zero is a timed rest."""

    kick: tuple[int, ...]
    snare: tuple[int, ...]
    hat: tuple[int, ...]

    def __post_init__(self):
        for part in PARTS:
            row = getattr(self, part)
            if not isinstance(row, (tuple, list)) or not 1 <= len(row) <= 8:
                raise ValueError(f"{part} needs one to eight positions")
            if any(type(v) is not int or not 0 <= v <= 127 for v in row):
                raise ValueError(f"{part} needs integer levels from 0 to 127")
            object.__setattr__(self, part, tuple(row))

    def to_dict(self):
        """Return a detached editable copy for the offline librarian."""
        return {part: list(getattr(self, part)) for part in PARTS}

    @classmethod
    def from_dict(cls, data):
        if not isinstance(data, dict) or data.keys() != set(PARTS):
            raise ValueError("Expected exactly kick, snare and hat")
        if not all(isinstance(row, list) for row in data.values()):
            raise ValueError("Each drum part must be a JSON array")
        return cls(**data)

    @property
    def cycle(self):
        """Number of advances until all three positions coincide at one."""
        return lcm(len(self.kick), len(self.snare), len(self.hat))

    def at(self, index):
        _check_index(index)
        rows = (self.kick, self.snare, self.hat)
        steps = tuple(index % len(row) + 1 for row in rows)
        levels = tuple(row[step - 1] for row, step in zip(rows, steps))
        return Frame(index, steps, levels)


class Sequencer:
    """A named unit with its own next position and temporary mute state."""

    def __init__(self, alias, pattern):
        if not isinstance(alias, str) or not alias.strip():
            raise ValueError("Supply a unit alias")
        if not isinstance(pattern, Pattern):
            raise ValueError("Expected a Monotribe drum pattern")
        self.alias = alias
        self.pattern = pattern
        self._muted = set()
        self._running = False
        self._next = 0

    def start(self):
        self.seek(0)
        self.resume()

    def stop(self):
        self._running = False

    def resume(self):
        self._running = True

    def seek(self, index):
        _check_index(index)
        self._next = index

    def mute(self, part, enabled=True):
        if part not in PARTS or type(enabled) is not bool:
            raise ValueError("Select kick, snare or hat and a boolean mute state")
        if enabled:
            self._muted.add(part)
        else:
            self._muted.discard(part)

    def advance(self):
        if not self._running:
            return None
        frame = self.pattern.at(self._next)
        self._next += 1
        if not self._muted:
            return frame
        levels = tuple(0 if part in self._muted else value
                       for part, value in zip(PARTS, frame.levels))
        return Frame(frame.index, frame.steps, levels)


def example(unit):
    """The only change between examples is the final timed hat rest."""
    if unit not in ("A", "B"):
        raise ValueError("Select example A or B")
    hat = (68, 0, 108, 34, 0, 54, 94)
    return Pattern(kick=(114, 0, 0, 0, 104, 0, 0, 0),
                   snare=(0, 0, 0, 0, 106, 0, 0, 35),
                   hat=hat + (0,) if unit == "A" else hat)


if __name__ == "__main__":
    a, b = example("A"), example("B")
    print("Hat positions over eight-step drums")
    print("Start    A           B")
    for index in range(0, b.cycle, 8):
        left, right = ("".join(str(p.at(i).steps[2]) for i in range(index, index + 8))
                       for p in (a, b))
        print(f"{index + 1:5}    {left}    {right}")
    print(f"All parts return to step 1 at position {b.cycle + 1}.")
