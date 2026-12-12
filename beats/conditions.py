"""Gate individual sequencer hits before Stutter and any MIDI mirroring."""

from dataclasses import dataclass

from rhythm.transport import STEPS, Condition, Position, Transport, check_step


# These numbers describe KORG's receive map, for use as offline reference events.
NOTES = {"kick": 36, "snare": 38, "low_tom": 43, "high_tom": 50, "closed_hat": 42,
         "open_hat": 46, "clap": 39, "claves": 75, "agogo": 67, "crash": 49}


@dataclass(frozen=True)
class Hit:
    step: int
    part: str
    stutter: tuple[int, int] | None = None  # resolved TIME, DEPTH at this step

    def __post_init__(self):
        check_step(self.step)
        if self.part not in NOTES:
            raise ValueError("Unknown Beats part")
        if self.stutter is not None and (
            not isinstance(self.stutter, tuple) or len(self.stutter) != 2 or
            any(type(n) is not int or not 0 <= n <= 127 for n in self.stutter)
        ):
            raise ValueError("Stutter expects a (time, depth) pair of 0–127 integers")


@dataclass(frozen=True)
class Event(Position):
    part: str
    stutter: tuple[int, int] | None

    @property
    def note(self):
        return NOTES[self.part]


class Beats:
    def __init__(self, hits=(), active_steps=STEPS):
        self.transport = Transport()
        self.load(hits, active_steps)

    def load(self, hits, active_steps=STEPS):
        rows = {n: {} for n in STEPS}
        for hit in hits:
            if not isinstance(hit, Hit):
                raise ValueError("Load the original Hit objects")
            if hit.part in rows[hit.step]:
                raise ValueError("Only one hit per part and step")
            rows[hit.step][hit.part] = hit
        self.transport.load(active_steps)
        self._rows = rows
        self._conditions = {}

    def condition(self, part, step, rule):
        check_step(step)
        if part not in self._rows[step]:
            raise ValueError("Select an existing hit")
        self._conditions[part, step] = Condition(rule)

    def advance(self, *, recording=False):
        """Pass through original triggers during recording, keeping loop phase."""
        if type(recording) is not bool:
            raise ValueError("Recording must be on or off")
        pos = self.transport.advance()
        if pos is None:
            return ()
        return tuple(
            Event(pos.index, pos.pass_number, pos.step, part, hit.stutter)
            for part, hit in self._rows[pos.step].items()
            if recording or self._conditions.get((part, pos.step), Condition.ALWAYS).allows(pos.pass_number)
        )


def example(passes=4, *, variations=True):
    """Repeat a quarter-note kick, alternating hat and clap, then a snare fill."""
    hits = [Hit(n, "kick") for n in (1, 5, 9, 13)]
    hits.extend((Hit(11, "open_hat"), Hit(13, "clap")))
    hits.extend(Hit(n, "snare") for n in (14, 15, 16))
    player = Beats(hits)
    if variations:
        player.condition("open_hat", 11, "odd")
        player.condition("clap", 13, "even")
        for step in (14, 15, 16):
            player.condition("snare", step, "fourth")
    player.transport.start()
    for _ in range(16 * passes):
        yield from player.advance()


if __name__ == "__main__":
    for event in example():
        print(f"Pass {event.pass_number}   step {event.step:2}   {event.part:8}   note {event.note}")
