"""Compare virtual Keys motion programs on the same score and MIDI bytes."""

import argparse
from hashlib import sha256
import json

from rhythm.midi import CLOCK, CONTINUE, STOP, pointer
from .performance import Keys, Play


CUTOFF = (18, 114, 24, 120, 12, 108, 36, 84)
DELAY = (96, 24, 108, 36, 120, 12, 84, 48)
MODES = ("phase", "hold", "glide")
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
    """Run all CPUs in lockstep. Return zero-based clock, sub and tick indices."""
    events = score()
    players = {mode: Keys(events, steps=len(CUTOFF), smooth=True, divisor=divisor,
                          cutoff=CUTOFF, delay_time=DELAY, resume=mode)
               for mode in MODES}
    traces = {mode: dict(bytes=len(p.code), sha256=sha256(p.code).hexdigest(),
                         notes=[], motion=[]) for mode, p in players.items()}
    controls = []
    changes = {"hold": [], "glide": []}
    clock = 0
    phase = players["phase"]
    for i, byte in enumerate(TRANSPORT):
        results = {mode: p.receive(byte) for mode, p in players.items()}
        original = results["phase"]
        for mode, indices in changes.items():
            other, result = players[mode], results[mode]
            if (original.notes != result.notes or phase.held != other.held
                    or phase.running != other.running or phase.next_clock != other.next_clock
                    or len(original.motion) != len(result.motion)):
                raise RuntimeError(f"Keys {mode} transport, timing or voices differ at byte {i}")
            offset = len(traces[mode]["motion"])
            for j, (left, right) in enumerate(zip(original.motion, result.motion, strict=True)):
                if (left.sub, left.tick) != (right.sub, right.tick):
                    raise RuntimeError(f"Keys {mode} motion tick differs at byte {i}")
                if left != right:
                    indices.append(offset + j)
        for mode, result in results.items():
            trace = traces[mode]
            trace["motion"].extend([clock, m.sub, m.tick, m.cutoff, m.delay_time] for m in result.motion)
            trace["notes"].extend([clock, n.sub, n.pitch, n.velocity] for n in result.notes)
        if i == len(SEEK) - 1:
            controls.append([clock, f"Position {POSITION}", phase.next_clock])
        elif byte in (STOP, CONTINUE):
            controls.append([clock, "Stop" if byte == STOP else "Continue", phase.next_clock])
        if byte == CLOCK:
            clock += 1
    return dict(divisor=divisor, anchors=dict(cutoff=list(CUTOFF), delay_time=list(DELAY)),
                controls=controls, changed=changes["hold"], glide_changed=changes["glide"], **traces)


def resume_window(motion):
    """Locate the demo's mid-phrase Continue and following printed step."""
    resume = next(i for i, row in enumerate(motion) if row[0] == 3)
    boundary = next(i for i in range(resume+1, len(motion)) if motion[i][2] % 24 == 0)
    return resume, boundary


def peak_change(motion):
    """Largest cutoff or delay jump from before clock 3 through the next anchor."""
    resume, boundary = resume_window(motion)
    return max(abs(motion[i][lane] - motion[i - 1][lane])
               for i in range(resume, boundary + 1) for lane in (3, 4))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--trace", action="store_true", help="Include every note and control sample")
    args = parser.parse_args(argv)
    runs = [compare(d) for d in (1, 2, 4)]
    if args.trace:
        print(json.dumps(runs, separators=(",", ":")))
        return
    print("Virtual Keys only. Identical notes, held pitches, ticks and transport required.")
    for mode in MODES:
        row = runs[0][mode]
        print(f"{mode}  {row['bytes']} bytes  SHA-256 {row['sha256']}")
    for run in runs:
        reference = run["phase"]
        peaks = "/".join(str(peak_change(run[mode]["motion"])) for mode in MODES)
        print(f"1/{run['divisor']}  {len(reference['notes'])} note events  "
              f"{len(reference['motion'])} motion samples  changes vs Phase "
              f"Hold {len(run['changed'])}  Glide {len(run['glide_changed'])}  "
              f"peak change Phase/Hold/Glide {peaks}")


if __name__ == "__main__":
    main()
