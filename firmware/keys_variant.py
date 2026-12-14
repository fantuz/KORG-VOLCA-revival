"""Compare the two virtual Keys motion programs on the same score and MIDI bytes."""

import argparse
from hashlib import sha256
import json

from rhythm.midi import CLOCK, CONTINUE, STOP, pointer
from .performance import Keys, Play


CUTOFF = (18, 114, 24, 120, 12, 108, 36, 84)
DELAY = (96, 24, 108, 36, 120, 12, 84, 48)
# Seek once while stopped, play three clocks, stop and resume at the next clock.
POSITION = 5
SEEK = pointer(POSITION)
TRANSPORT = SEEK + bytes([CONTINUE] + [CLOCK] * 3 + [STOP, CONTINUE] + [CLOCK] * 45 + [STOP])


def score():
    """Place a tied chord on each possible re-entry tick in one eight-step phrase."""
    events = {}
    for first, gate in ((30, 3), (60, 6), (120, 12)):
        events[first] = Play((48, 52, 55), gate)
        for offset in (gate, gate * 2):
            events[first + offset] = Play((48, 53, 57), gate, link=True)
    return events


def compare(divisor):
    """Run both CPUs in lockstep. Return zero-based clock, sub and tick indices."""
    events = score()
    players = {mode: Keys(events, steps=len(CUTOFF), smooth=True, divisor=divisor,
                          cutoff=CUTOFF, delay_time=DELAY, resume=mode)
               for mode in ("phase", "hold")}
    traces = {mode: dict(bytes=len(p.code), sha256=sha256(p.code).hexdigest(),
                         notes=[], motion=[]) for mode, p in players.items()}
    controls, changed = [], []
    clock = 0
    phase, hold = players["phase"], players["hold"]
    for i, byte in enumerate(TRANSPORT):
        a, b = phase.receive(byte), hold.receive(byte)
        if (a.notes != b.notes or phase.held != hold.held or phase.running != hold.running
                or phase.next_clock != hold.next_clock or len(a.motion) != len(b.motion)):
            raise RuntimeError(f"Keys transport, timing or voices differ at byte {i}")
        for left, right in zip(a.motion, b.motion, strict=True):
            if (left.sub, left.tick) != (right.sub, right.tick):
                raise RuntimeError(f"Keys motion tick differs at byte {i}")
            if left != right:
                changed.append(len(traces["phase"]["motion"]))
            for trace, row in ((traces["phase"], left), (traces["hold"], right)):
                trace["motion"].append([clock, row.sub, row.tick, row.cutoff, row.delay_time])
        for trace, result in ((traces["phase"], a), (traces["hold"], b)):
            trace["notes"].extend([clock, n.sub, n.pitch, n.velocity] for n in result.notes)
        if i == len(SEEK) - 1:
            controls.append([clock, f"Position {POSITION}", phase.next_clock])
        elif byte in (STOP, CONTINUE):
            controls.append([clock, "Stop" if byte == STOP else "Continue", phase.next_clock])
        if byte == CLOCK:
            clock += 1
    return dict(divisor=divisor, anchors=dict(cutoff=list(CUTOFF), delay_time=list(DELAY)),
                controls=controls, changed=changed, **traces)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--trace", action="store_true", help="Include every note and control sample")
    args = parser.parse_args(argv)
    runs = [compare(d) for d in (1, 2, 4)]
    if args.trace:
        print(json.dumps(runs, separators=(",", ":")))
        return
    print("Virtual Keys only. Identical notes, held pitches, ticks and transport required.")
    for mode in ("phase", "hold"):
        row = runs[0][mode]
        print(f"{mode}  {row['bytes']} bytes  SHA-256 {row['sha256']}")
    for run in runs:
        reference = run["phase"]
        print(f"1/{run['divisor']}  {len(reference['notes'])} note events  "
              f"{len(run['changed'])}/{len(reference['motion'])} motion samples changed")


if __name__ == "__main__":
    main()
