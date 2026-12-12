"""Resolve sequencer Roll variations without changing the original note."""

from dataclasses import dataclass

from rhythm.transport import STEPS, Condition, Position, Transport, check_step


ROLLS = ("1/4", "1/2", "1/1", "4/3", "2/1", "3/1")


def _check_roll(value):
    if value is not None and value not in ROLLS:
        raise ValueError("Unknown Roll timing")


@dataclass(frozen=True)
class Note:
    step: int
    pitch: int = 36
    accent: bool = False
    roll: str | None = None

    def __post_init__(self):
        check_step(self.step)
        _check_roll(self.roll)
        if type(self.pitch) is not int or not 0 <= self.pitch <= 127:
            raise ValueError("Use an integer pitch from 0 to 127")
        if type(self.accent) is not bool:
            raise ValueError("Accent must be on or off")


@dataclass(frozen=True)
class Event(Position):
    pitch: int
    accent: bool
    roll: str | None


class Kick:
    def __init__(self, notes=(), active_steps=STEPS):
        self.transport = Transport()
        self.load(notes, active_steps)

    def load(self, notes, active_steps=STEPS):
        pattern = {}
        for note in notes:
            if not isinstance(note, Note):
                raise ValueError("Load the original Note objects")
            if note.step in pattern:
                raise ValueError("Kick plays at most one note per step")
            pattern[note.step] = note
        self.transport.load(active_steps)
        self._notes = pattern
        self._conditions = {}

    def condition(self, step, rule):
        check_step(step)
        if step not in self._notes or self._notes[step].roll is None:
            raise ValueError("Select an existing Roll")
        self._conditions[step] = Condition(rule)

    def advance(self, touch_roll=None, *, recording=False):
        """Supply a held Touch FX roll on every active position until released."""
        _check_roll(touch_roll)
        if type(recording) is not bool:
            raise ValueError("Recording must be on or off")
        pos = self.transport.advance()
        if pos is None or pos.step not in self._notes:
            return ()
        note = self._notes[pos.step]
        roll = touch_roll
        rule = self._conditions.get(pos.step, Condition.ALWAYS)
        if roll is None and (recording or rule.allows(pos.pass_number)):
            roll = note.roll
        return (Event(pos.index, pos.pass_number, pos.step, note.pitch, note.accent, roll),)


def example(passes=4, *, variations=True):
    """Preserve all five hits and play the final Roll every fourth loop."""
    notes = [Note(n, accent=(n == 1)) for n in (1, 5, 9, 13)]
    notes.append(Note(16, roll="3/1"))
    player = Kick(notes)
    if variations:
        player.condition(16, "fourth")
    player.transport.start()
    for _ in range(16 * passes):
        yield from player.advance()


if __name__ == "__main__":
    for event in example():
        detail = f"Roll {event.roll}" if event.roll else "single"
        print(f"Pass {event.pass_number}   step {event.step:2}   {detail:8}   "
              f"{'accent' if event.accent else ''}")
