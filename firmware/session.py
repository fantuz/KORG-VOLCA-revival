"""Capture the 0.4 demo from the virtual receivers and drum models."""

from collections import defaultdict, deque
import json
from pathlib import Path

from beats.conditions import Beats, Hit
from kick.rolls import Kick, Note
from rhythm.midi import CLOCK, START, STOP
from rhythm.pulses import DrumClock
from .performance import Bass, Keys, Lane, Play


PAGE = Path(__file__).with_name("session.html")
MARKER = '<script type="application/json" id="score">'
LENGTH = 64 * 24


def score():
    bass = Bass(
        Lane({1: Play((36,), 5, velocity=108), 3: Play((36,), 2, velocity=64)}, (1, 2, 3)),
        Lane({2: Play((51,), 4, velocity=74), 4: Play((55,), 3, velocity=71)}, (1, 2, 3, 4)),
        Lane({1: Play((48,), 3, velocity=76), 4: Play((46,), 5, velocity=66)}, (1, 2, 3, 4, 5)),
    )
    keys = Keys({3: Play((60, 63, 67), 100, True), 103: Play((63, 67, 70), 91, True),
                 194: Play((56, 60, 63), 101, True), 295: Play((53, 56, 60), 92, True)},
                cutoff=(26, 47, 79, 113, 101, 84, 60, 51, 34, 26, 50, 74, 121, 98, 68, 39),
                delay_time=(52, 52, 53, 54, 55, 56, 56, 55, 54, 53, 52, 51, 50, 50, 51, 52),
                smooth=True)
    kit = Beats([Hit(n, "closed_hat") for n in (3, 7, 10, 11, 15)]
                + [Hit(5, "snare"), Hit(13, "snare"), Hit(16, "snare", (48, 92))])
    kit.condition("snare", 16, "fourth")
    drum = Kick([Note(1, accent=True), Note(7), Note(9), Note(12), Note(16, roll="3/1")])
    drum.condition(16, "fourth")
    beats, kick = DrumClock(kit), DrumClock(drum)
    for player in (bass, keys, beats, kick):
        player.receive(START)

    tracks = [[] for _ in range(6)]
    held = defaultdict(deque)
    pads, cutoff, delay = [], [], []
    for clock in range(LENGTH // 4 + 1):
        byte = STOP if clock * 4 == LENGTH else CLOCK
        low, high = bass.receive(byte), keys.receive(byte)
        if low.positions:
            pads.append([p.step for p in low.positions])
        if len(cutoff) < 384:
            cutoff.extend(sample.cutoff for sample in high.motion)
            delay.extend(sample.delay_time for sample in high.motion)
        for event in low.notes + high.notes:
            track = (event.vco or 4) - 1
            tick = clock * 4 + event.sub
            queue = held[track, event.pitch]
            if event.velocity:
                queue.append((tick, event.velocity))
            else:
                begin, level = queue.popleft()
                tracks[track].append([begin, tick - begin, event.pitch, level])
        for track, player in ((4, beats), (5, kick)):
            for pulse in player.receive(byte):
                note = pulse.event
                pitch = note.note if track == 4 else note.pitch
                level = 110 if track == 4 or note.accent else 94
                tracks[track].append([clock * 4, 8, pitch, round(level * pulse.gain)])
    if any(held.values()):
        raise RuntimeError("Stop left a voice active")
    return dict(tracks=[sorted(t) for t in tracks], pads=pads, cutoff=cutoff, delay=delay)


def render():
    head, body = PAGE.read_text(encoding="utf-8").split(MARKER)
    data = json.dumps(score(), separators=(",", ":"))
    return head + MARKER + data + body[body.index("</script>"):]


if __name__ == "__main__":
    PAGE.write_text(render(), encoding="utf-8", newline="\n")
