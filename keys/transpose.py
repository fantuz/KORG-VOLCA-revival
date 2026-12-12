"""Temporary pitch changes for sequenced chord attacks. No hardware I/O."""

from dataclasses import dataclass


@dataclass(frozen=True)
class Event:
    tick: int
    action: str
    voice: int
    pitch: int
    token: int


def _interval(semitones):
    if type(semitones) is not int or not -12 <= semitones <= 12:
        raise ValueError("Select a whole number of semitones from -12 to 12")
    return semitones


def _shift_chord(notes, shift):
    if not notes or min(notes) + shift < 0 or max(notes) + shift > 127:
        return notes
    return tuple(n + shift for n in notes)


class MomentaryTranspose:
    """Three logical voices. Feed events in playback order, including across loops."""

    def __init__(self):
        self._shift = 0
        self._voices = {}
        self._next = 1
        self._tick = 0

    def hold(self, semitones):
        self._shift = _interval(semitones)

    def lift(self):
        self._shift = 0

    def _advance(self, tick):
        if type(tick) is not int or tick < self._tick:
            raise ValueError("Supply nondecreasing, nonnegative integer ticks")
        self._tick = tick

    def attack(self, tick, pitches):
        """Schedule one chord, returning displaced releases before new attacks."""
        notes = tuple(pitches)
        if not 1 <= len(notes) <= 3 or any(type(n) is not int or not 0 <= n <= 127
                                           for n in notes):
            raise ValueError("Supply one to three integer pitches from 0 to 127")
        self._advance(tick)
        # If a pitch would leave the model range, keep the entire chord intact.
        notes = _shift_chord(notes, self._shift)
        result = []
        while len(self._voices) + len(notes) > 3:
            oldest = next(iter(self._voices))
            result.extend(self.release(tick, oldest))
        used = {event.voice for event in self._voices.values()}
        free = (v for v in (1, 2, 3) if v not in used)
        for pitch in notes:
            event = Event(tick, "on", next(free), pitch, self._next)
            self._voices[event.token] = event
            self._next += 1
            result.append(event)
        return tuple(result)

    def release(self, tick, token):
        """Match the original attack, even if the shift has since changed."""
        if type(token) is not int or token < 1:
            raise ValueError("Use the positive integer token from an attack")
        self._advance(tick)
        event = self._voices.pop(token, None)
        if event is None:
            return ()  # This voice was already released or reassigned.
        return (Event(tick, "off", event.voice, event.pitch, token),)

    def stop(self, tick):
        self._advance(tick)
        self.lift()
        return tuple(self.release(tick, token)[0] for token in tuple(self._voices))


def example():
    """Repeat one triad in three passes. Lift the modifier before the second gate ends."""
    player = MomentaryTranspose()
    for start, shift in ((0, 0), (96, 7), (192, 0)):
        if shift:
            player.hold(shift)
        chord = player.attack(start + 3, (48, 52, 55))
        yield from chord
        if shift:
            player.lift()
        for event in chord:
            yield from player.release(start + 81, event.token)


if __name__ == "__main__":
    print("Tick  Gate  Voice  Pitch  Token")
    for e in example():
        print(f"{e.tick:4}  {e.action:4}  {e.voice:5}  {e.pitch:5}  {e.token:5}")
