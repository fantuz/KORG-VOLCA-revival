"""Illustrative six-clock drum repeats driven by the shared MIDI receiver."""

from dataclasses import dataclass

from beats.conditions import Beats, Event as HitEvent, Hit
from kick.rolls import Kick, Event as NoteEvent, Note, ROLLS
from .midi import CLOCK, START, STOP, MidiClock


# Trial intervals in MIDI clocks. No timing curve has been measured.
STUTTER_INTERVAL = {48: 2, 96: 3}
ROLL_INTERVAL = {"3/1": 2, "2/1": 3}


@dataclass(frozen=True)
class Pulse:
    event: HitEvent | NoteEvent
    offset: int  # Zero-based clock within the current step.
    gain: float  # Relative to the original attack, independent of MIDI velocity.
    modeled: bool  # False if a timing label has no trial interval yet.


def _pulse(event, offset):
    interval, decay = 0, 1.0
    if isinstance(event, HitEvent) and event.stutter is not None:
        time, depth = event.stutter
        interval, decay = STUTTER_INTERVAL.get(time), depth / 127
    elif isinstance(event, NoteEvent) and event.roll is not None:
        interval = ROLL_INTERVAL.get(event.roll)
    if offset == 0:
        return Pulse(event, 0, 1.0, interval is not None)
    if interval and offset % interval == 0 and decay:
        return Pulse(event, offset, decay ** (offset // interval), True)
    return None


class DrumClock:
    """One player and one clock. Sample controls only on active-step boundaries."""

    def __init__(self, player):
        if not isinstance(player, (Beats, Kick)):
            raise ValueError("Expected a Beats or Kick player")
        self.player = player
        self.transport = player.transport
        self._row = ()
        self._touch = None
        self._recording = False
        self._clock = MidiClock(player=self)

    def advance(self):
        """Boundary callback for MidiClock. Only receive() drives playback."""
        if isinstance(self.player, Kick):
            return self.player.advance(touch_roll=self._touch, recording=self._recording)
        return self.player.advance(recording=self._recording)

    def receive(self, byte, *, touch_roll=None, recording=False):
        if type(recording) is not bool:
            raise ValueError("Recording must be on or off")
        if touch_roll is not None and (not isinstance(self.player, Kick) or touch_roll not in ROLLS):
            raise ValueError("Touch Roll requires a Kick timing")
        self._touch, self._recording = touch_roll, recording
        offset = self._clock.phase
        events = self._clock.receive(byte)
        if byte == STOP:
            self._row = ()
        if byte != CLOCK or not self._clock.running:
            return ()
        if events is not None:
            self._row = events  # An active rest replaces the previous row too.
        return tuple(p for event in self._row if (p := _pulse(event, offset)) is not None)


if __name__ == "__main__":
    beats = Beats([Hit(16, "snare", (48, 92))], [16])
    beats.condition("snare", 16, "fourth")
    kick = Kick([Note(16, roll="3/1")], [16])
    kick.condition(16, "fourth")
    for name, player in (("Beats", beats), ("Kick", kick)):
        receiver = DrumClock(player)
        receiver.receive(START)
        for _ in range(24):
            for pulse in receiver.receive(CLOCK):
                print(f"{name:5}  pass {pulse.event.pass_number}  clock +{pulse.offset}  gain {pulse.gain:.2f}")
        receiver.receive(STOP)
