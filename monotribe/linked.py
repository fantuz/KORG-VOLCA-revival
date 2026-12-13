"""Alternate eight-position turns, preserving separate drum and synth phases."""

from dataclasses import dataclass
from math import lcm
from typing import NamedTuple

from .sequence import Pattern, _check_index, example
from .synth import Phrase, Take, example_phrase


TURN = 8


class Turn(NamedTuple):
    unit: str
    start: int  # Absolute position of the first rendered frame
    take: Take  # Frame indices on this unit. Note ticks relative to this turn.


def phase(index):
    """Return the active unit and its next local position. Both begin at zero."""
    _check_index(index)
    group, within = divmod(index, 2 * TURN)
    return ("A" if within < TURN else "B"), group * TURN + within % TURN


@dataclass(frozen=True)
class Linked:
    drums_a: Pattern
    synth_a: Phrase
    drums_b: Pattern
    synth_b: Phrase

    def __post_init__(self):
        if not all(isinstance(p, Pattern) for p in (self.drums_a, self.drums_b)):
            raise ValueError("Supply a drum pattern for each unit")
        if not all(isinstance(p, Phrase) for p in (self.synth_a, self.synth_b)):
            raise ValueError("Supply a synth phrase for each unit")

    @property
    def cycle(self):
        """Both units must complete whole turns and whole loops."""
        return 2 * lcm(TURN, self.drums_a.cycle, len(self.synth_a.steps),
                       self.drums_b.cycle, len(self.synth_b.steps))

    def render(self, count, start=0):
        _check_index(start)
        _check_index(count)
        turns = []
        pos = start
        while pos < start + count:
            unit, local = phase(pos)
            length = min(TURN - pos % TURN, start + count - pos)
            drums, synth = ((self.drums_a, self.synth_a) if unit == "A"
                            else (self.drums_b, self.synth_b))
            # New take on each handoff. No held note from another unit.
            turns.append(Turn(unit, pos, synth.with_drums(drums, length, start=local)))
            pos += length
        return tuple(turns)


if __name__ == "__main__":
    pair = Linked(example("A"), example_phrase(), example("B"), example_phrase())
    for alias, first, take in pair.render(32):
        print(f"{first+1:2}  {alias}  synth {take.synth_steps[0]}  hat {take.drums[0].steps[2]}")
    print(f"Both local phases return after {pair.cycle} global positions.")
