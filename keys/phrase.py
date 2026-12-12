"""Offline chord voicing preset with common-tone ties and absolute event times."""

from dataclasses import dataclass
from itertools import product

from .transpose import Event, MomentaryTranspose, _interval, _shift_chord


@dataclass(frozen=True)
class Frame:
    tick: int
    pitches: tuple[int, ...] | None = None  # None keeps gates, () is a rest.
    tie: bool = False
    motion: tuple[tuple[str, int], ...] = ()


@dataclass(frozen=True)
class Result:
    tick: int
    pitches: tuple[int, ...]
    motion: tuple[tuple[str, int], ...]
    events: tuple[Event, ...]


def _nearest(notes, previous):
    if (len(notes) != 3 or len(previous) != 3
            or len({n % 12 for n in notes}) < 3 or max(notes) - min(notes) >= 12):
        return notes
    # Only close-position triads. Each written pitch may move one octave
    # either way. The written triad is always among the legal choices.
    def distance(chord, reference):
        return sum(abs(a - b) for a, b in zip(chord, sorted(reference)))

    def cost(chord):
        return distance(chord, previous), distance(chord, notes), chord

    choices = []
    for moves in product((-12, 0, 12), repeat=3):
        chord = tuple(sorted(n + d for n, d in zip(notes, moves)))
        if 0 <= chord[0] and chord[-1] <= 127 and chord[-1] - chord[0] < 12:
            choices.append(chord)
    return min(choices, key=cost)


class PhrasePlayer:
    """Select the preset once when creating the player. No panel assignments."""

    def __init__(self, *, nearest=False):
        self._nearest = nearest
        self._player = MomentaryTranspose()
        self._held = ()
        self._recording = False
        self._tick = 0
        self._shift = 0
        self._shifted_attack = False

    def hold(self, semitones):
        shift = _interval(semitones)
        if not self._recording:
            self._shift = shift

    def lift(self):
        self._shift = 0

    def play(self, frame, *, recording=False):
        tick = frame.tick
        if type(tick) is not int or tick < self._tick:
            raise ValueError("Use nondecreasing absolute ticks across loop boundaries")
        notes = None if frame.pitches is None else tuple(frame.pitches)
        if notes is not None and (len(notes) > 3 or any(
                type(n) is not int or not 0 <= n <= 127 for n in notes)):
            raise ValueError("Expected up to three integer pitches in 0..127")
        if type(recording) is not bool or type(frame.tie) is not bool:
            raise ValueError("Recording and tie must be booleans")
        self._tick = tick
        events = []
        if recording != self._recording:
            # Never carry transformed gates into recording or vice versa.
            events.extend(self.stop(tick))
            self._recording = recording
        if notes is not None:
            # Never invert an intentional shift away. The first chord after
            # lifting also uses its written register before voicing resumes.
            if self._shift:
                notes = _shift_chord(notes, self._shift)
            elif self._nearest and not self._shifted_attack and not recording:
                notes = _nearest(notes, [e.pitch for e in self._held])
            self._shifted_attack = bool(notes and self._shift)
            pending = list(notes)
            held = []
            for old in self._held:
                if frame.tie and old.pitch in pending:
                    pending.remove(old.pitch)
                    held.append(old)
                else:
                    events.extend(self._player.release(tick, old.token))
            if pending:
                attacks = self._player.attack(tick, pending)
                held.extend(attacks)
                events.extend(attacks)
            self._held = tuple(held)
        sounding = tuple(sorted(e.pitch for e in self._held))
        return Result(tick, sounding, frame.motion, tuple(events))

    def stop(self, tick):
        if type(tick) is not int or tick < self._tick:
            raise ValueError("Stop cannot precede the latest frame")
        events = self._player.stop(tick)
        self._tick = tick
        self._held = ()
        self._recording = False
        self.lift()
        self._shifted_attack = False
        return events


def example():
    """Play two passes of C, F and A minor with a motion event between attacks."""
    player = PhrasePlayer(nearest=True)
    for start in (0, 96):
        yield player.play(Frame(start + 3, (48, 52, 55), tie=True))
        yield player.play(Frame(start + 29, motion=(("cutoff", 64),)))
        yield player.play(Frame(start + 37, (53, 57, 60), tie=True))
        yield player.play(Frame(start + 71, (57, 60, 64), tie=True))
    yield Result(192, (), (), player.stop(192))


if __name__ == "__main__":
    print("Tick  Sounding       Gate changes (+ attack, - release) or motion")
    for row in example():
        gates = " ".join(f"{'+' if e.action == 'on' else '-'}{e.pitch}" for e in row.events)
        print(f"{row.tick:4}  {str(row.pitches):14} {gates or row.motion}")
