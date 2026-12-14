"""Compare virtual Keys motion programs on the same score and MIDI bytes."""

import argparse
from dataclasses import dataclass
from hashlib import sha256
import json

from rhythm.midi import CLOCK, CONTINUE, STOP, pointer
from .performance import Keys, Play


CUTOFF = (18, 114, 24, 120, 12, 108, 36, 84)
DELAY = (96, 24, 108, 36, 120, 12, 84, 48)
ORIGINAL_MODES = ("phase", "hold", "glide")
MODES = (*ORIGINAL_MODES, "ramp")
# Seek once while stopped, play three clocks, stop and resume at the next clock.
POSITION = 5
SEEK = pointer(POSITION)
TRANSPORT = SEEK + bytes([CONTINUE] + [CLOCK] * 3 + [STOP, CONTINUE] + [CLOCK] * 45 + [STOP])
CLOCKS = 48


@dataclass(frozen=True)
class Return:
    clock: int  # Played clocks only. The first clock after the interruption is at this index.
    position: int | None = None
    timeout: bool = False


CASES = {
    "single": (Return(3),),
    "repeat": (Return(1), Return(2), Return(3)),
    "seek": (Return(3, 16383), Return(6, 8197)),
    "loss": (Return(3, timeout=True),),
    "last": (Return(17),),
    "aligned": (Return(3, 4),),
}
# At 120 BPM there are 48 MIDI clocks per second. Poll at the exact deadline,
# then deliver a stray clock and an explicit Continue one interval apart.
CLOCKS_PER_SECOND = 48
TIMEOUT_US = 250_000
TIMEOUT_CLOCKS = TIMEOUT_US * CLOCKS_PER_SECOND // 1_000_000


def score():
    """Place a tied chord on each possible re-entry tick in one eight-step phrase."""
    events = {}
    for first, gate in ((30, 3), (60, 6), (120, 12)):
        events[first] = Play((48, 52, 55), gate)
        for offset in (gate, gate * 2):
            events[first + offset] = Play((48, 53, 57), gate, link=True)
    return events


def compare(divisor, case="single"):
    """Run all CPUs in lockstep. Return zero-based played clock, sub and tick indices."""
    if case not in CASES:
        raise ValueError("Choose a known Keys passage")
    returns = {point.clock: point for point in CASES[case]}
    events = score()
    if case == "last":
        # Sound the return even though the original phrase is silent at these ticks.
        for tick in (47, 94, 188):
            events[tick] = Play((48, 53, 57), 12)
    if case == "aligned":
        # Position 4 is a step boundary at every supported ratio.
        events[96 // divisor] = Play((48, 53, 57), 12)
    players = {mode: Keys(events, steps=len(CUTOFF), smooth=True, divisor=divisor,
                          cutoff=CUTOFF, delay_time=DELAY, resume=mode, timeout_us=TIMEOUT_US)
               for mode in MODES}
    traces = {mode: dict(bytes=len(p.code), sha256=sha256(p.code).hexdigest(),
                         notes=[], motion=[]) for mode, p in players.items()}
    controls = []
    changes = {mode: [] for mode in MODES if mode != "phase"}
    phase = players["phase"]
    gap = None
    offset_clocks = 0

    def send(clock, byte, at):
        now = at * 1_000_000 // CLOCKS_PER_SECOND
        results = {mode: p.poll(now) if byte is None else p.receive(byte, at_us=now)
                   for mode, p in players.items()}
        original = results["phase"]
        if original.timed_out != (byte is None):
            raise RuntimeError(f"Unexpected watchdog state at clock {clock}")
        for mode, indices in changes.items():
            other, result = players[mode], results[mode]
            if (original.notes != result.notes or phase.held != other.held
                    or phase.running != other.running or phase.next_clock != other.next_clock
                    or original.timed_out != result.timed_out or phase.deadline != other.deadline
                    or len(original.motion) != len(result.motion)):
                raise RuntimeError(f"Keys {mode} transport, timing or voices differ at clock {clock}")
            offset = len(traces[mode]["motion"])
            for j, (left, right) in enumerate(zip(original.motion, result.motion, strict=True)):
                if (left.sub, left.tick) != (right.sub, right.tick):
                    raise RuntimeError(f"Keys {mode} motion tick differs at clock {clock}")
                if left != right:
                    indices.append(offset + j)
        for mode, result in results.items():
            trace = traces[mode]
            trace["motion"].extend([clock, m.sub, m.tick, m.cutoff, m.delay_time] for m in result.motion)
            trace["notes"].extend([clock, n.sub, n.pitch, n.velocity] for n in result.notes)
        return original

    def command(clock, label, data, at):
        for byte in data:
            send(clock, byte, at)
        controls.append([clock, label, phase.next_clock])

    command(0, f"Position {POSITION}", SEEK, 0)
    command(0, "Continue", [CONTINUE], 0)
    for clock in range(CLOCKS):
        at = clock + offset_clocks
        if point := returns.get(clock):
            if point.timeout:
                expiry = at - 1 + TIMEOUT_CLOCKS
                gap = dict(clock=clock, expiry=expiry, stray=expiry + 1, resume=expiry + 2)
                previous = phase.next_clock
                command(clock, "Timeout", [None], expiry)
                stray = send(clock, CLOCK, gap["stray"])
                if phase.running or phase.next_clock != previous or phase.held or stray.notes or stray.motion:
                    raise RuntimeError("Clock after timeout must wait for Continue")
                controls.append([clock, "Ignored clock", previous])
                at = gap["resume"]
                offset_clocks = at - clock
            else:
                command(clock, "Stop", [STOP], at)
            if point.position is not None:
                command(clock, f"Position {point.position}", pointer(point.position), at)
            command(clock, "Continue", [CONTINUE], at)
        send(clock, CLOCK, at)
    command(CLOCKS, "Stop", [STOP], CLOCKS + offset_clocks)
    run = dict(case=case, divisor=divisor, anchors=dict(cutoff=list(CUTOFF), delay_time=list(DELAY)),
               controls=controls, gap=gap, changed=changes["hold"], glide_changed=changes["glide"],
               ramp_changed=changes["ramp"], **traces)
    first, last = resume_window(run["phase"]["motion"], CASES[case][-1].clock)
    # Preserve the original three traces and their through-anchor measurements.
    # For an aligned seek also compare everyone through Ramp's return to Phase.
    run["resume_window"] = [first, last]
    for mode in ORIGINAL_MODES:
        run[mode].update(measure(run[mode]["motion"], first, last))
    join = first + 8 // divisor if first == last and CASES[case][-1].position is not None else last
    run["comparison_window"] = [first, join]
    run["comparison"] = {mode: measure(run[mode]["motion"], first, join) for mode in MODES}
    run["ramp"].update(run["comparison"]["ramp"])
    if run["ramp"]["motion"][join:] != run["phase"]["motion"][join:]:
        raise RuntimeError("Ramp did not rejoin Phase at the expected tick")
    return run


def resume_window(motion, clock=3):
    """A Continue on an anchor has no remaining interpolation interval."""
    resume = next(i for i, row in enumerate(motion) if row[0] == clock)
    boundary = next(i for i in range(resume, len(motion)) if motion[i][2] % 24 == 0)
    return resume, boundary


def measure(motion, first, last):
    """Compare against each mode's own prior output, including both control lanes."""
    def jump(i):
        return max(abs(motion[i][lane] - motion[i - 1][lane]) for lane in (3, 4))

    entry = jump(first)
    peak_index = max(range(first + 1, last + 1), key=jump, default=None)
    later = jump(peak_index) if peak_index is not None else None
    return dict(entry_jump=entry, later_jump=later, later_index=peak_index,
                peak_jump=max(entry, later or 0))


def peak_change(motion, clock=3):
    """Largest cutoff or delay jump from before Continue through the first anchor."""
    return measure(motion, *resume_window(motion, clock))["peak_jump"]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--trace", action="store_true", help="Include every note and control sample")
    parser.add_argument("--case", choices=[*CASES, "all"], default="single",
                        help="Choose a passage or compare all six")
    args = parser.parse_args(argv)
    passages = CASES if args.case == "all" else (args.case,)
    runs = [compare(d, case) for case in passages for d in (1, 2, 4)]
    if args.trace:
        print(json.dumps(runs, separators=(",", ":")))
        return
    print("Virtual Keys only. Identical notes, held pitches, ticks and transport required.")
    for mode in MODES:
        row = runs[0][mode]
        print(f"{mode}  {row['bytes']} bytes  SHA-256 {row['sha256']}")
    for run in runs:
        reference = run["phase"]
        jumps = []
        for mode in MODES:
            row = run["comparison"][mode]
            later = row["later_jump"]
            jumps.append(f"{row['entry_jump']}->{later if later is not None else 'n/a'}")
        first, last = run["comparison_window"]
        print(f"{run['case']} 1/{run['divisor']}  {len(reference['notes'])} note events  "
              f"{len(reference['motion'])} motion samples  changes vs Phase "
              f"Hold {len(run['changed'])}  Glide {len(run['glide_changed'])}  "
              f"Ramp {len(run['ramp_changed'])}  {last - first} intervals  "
              f"entry->later peak Phase/Hold/Glide/Ramp {' / '.join(jumps)}")


if __name__ == "__main__":
    main()
