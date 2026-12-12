"""Render two passes through the same four-bar score. Standard library only."""

from array import array
from dataclasses import dataclass
from math import exp, pi, sin, tanh, tau
from pathlib import Path
from random import Random
import sys
import wave

from bass.groove import tone
from beats.conditions import example as beats
from keys.phrase import Frame, PhrasePlayer
from kick.rolls import example as kick


RATE = 24000
STEP = RATE // 8  # sixteenth at 120 BPM
TICKS = 6         # model ticks per sixteenth
ROOTS = (36, 32, 29, 31)
CHORDS = ((60, 63, 67), (68, 72, 75), (65, 68, 72), (67, 70, 74))
PADS = (None, 15, 15, 16)
BASS_STEPS = (1, 3, 4, 6, 7, 9, 11, 12, 14, 15, 16)


@dataclass(frozen=True)
class Sound:
    part: str
    step: float
    length: float
    pitch: int
    level: float


def score(variations):
    """Yield events in sixteenth-note units. Both halves share the written notes."""
    keys = PhrasePlayer(nearest=variations)
    active = {}
    for bar, (root, chord) in enumerate(zip(ROOTS, CHORDS)):
        for n in BASS_STEPS:
            note = root + (12 if n in (3, 11) else 0)
            pitch, vel = tone(n, note, 127, PADS[bar]) if variations else (note, 127)
            yield Sound("bass", 16*bar + n-1, 0.76, pitch, vel/127)
        # The same slight delay on both sides. No timing quantization.
        frame = Frame((16*bar)*TICKS + 1, chord, tie=variations)
        for event in keys.play(frame).events:
            if event.action == "on":
                active[event.token] = event
            else:
                start = active.pop(event.token)
                yield Sound("keys", start.tick/TICKS, (event.tick-start.tick)/TICKS, start.pitch, 1)
    for event in keys.stop(64*TICKS):
        start = active.pop(event.token)
        yield Sound("keys", start.tick/TICKS, (event.tick-start.tick)/TICKS, start.pitch, 1)
    if active:
        raise AssertionError("Keys still sounding at the end of the rehearsal")
    for event in beats(variations=variations):
        yield Sound("beats." + event.part, event.index, 1, event.note, 1)
    for event in kick(variations=variations):
        # Three short pulses illustrate a Roll. The model carries only the label.
        repeats = 3 if event.roll else 1
        for i in range(repeats):
            yield Sound("kick", event.index + i/repeats, 1/repeats, event.pitch,
                        (1 if event.accent else 0.83) * (1 - 0.16*i))


def render_bar_group(variations):
    mix = [0.0] * (64*STEP)
    for event in score(variations):
        start, length = round(event.step*STEP), round(event.length*STEP)
        noise = Random(start)
        hz = 440 * 2**((event.pitch-69)/12)
        previous = 0.0
        duration = length
        if event.part == "keys":
            duration += STEP
        if event.part == "kick" and length == STEP:
            duration += STEP
        for i in range(min(duration, len(mix)-start)):
            t = i/RATE
            phase = tau*hz*t
            edge = min(1, (duration-i)/180, i/24)
            if event.part == "bass":
                pluck = exp(-24*t)
                y = (sin(phase) + 0.56*sin(2*phase) + pluck*(0.58*sin(3*phase)
                     + 0.32*sin(5*phase) + 0.19*sin(6*phase)))
                y = 0.33*tanh(y)*(0.38 + 0.62*exp(-13*t))
            elif event.part == "keys":
                x = sin(phase) + 0.64*sin(phase*1.006) + 0.32*sin(2*phase) + 0.14*sin(3*phase)
                y = 0.060*x*min(1, i/360)*(0.52+0.48*exp(-6*t))*exp(-32*max(0, (i-length)/RATE))
                y *= 0.65 + 0.35*sin(pi*((start+i) % (4*STEP))/(4*STEP))
            elif event.part == "kick":
                y = 0.52*sin(tau*(51*t + 2.5*(1-exp(-63*t))))*exp(-14*t)
            elif event.part == "beats.kick":
                y = 0.28*sin(tau*(109*t + 1.7*(1-exp(-180*t))))*exp(-55*t)
            else:
                new = noise.uniform(-1, 1)
                transient = new - previous
                previous = new
                if event.part == "beats.snare":
                    y = (0.20*sin(phase*2.4) + 0.23*new)*exp(-28*t)
                elif event.part == "beats.clap":
                    y = 0.17*transient*exp(-25*t)*(1+0.55*sin(tau*94*t))
                elif event.part == "beats.open_hat":
                    y = 0.105*transient*exp(-18*t)
                else:
                    raise ValueError(event.part)
            mix[start+i] += y * event.level * edge
    # Fade the last 12 ms of each group to avoid clicks at the A/B boundary.
    return array("h", (round(29000*tanh(1.45*x)*min(1, (len(mix)-i)/288))
                       for i, x in enumerate(mix)))


def render():
    samples = render_bar_group(False) + render_bar_group(True)
    if sys.byteorder == "big":
        samples.byteswap()
    return samples.tobytes()


if __name__ == "__main__":
    path = Path(__file__).with_name("four-passes.wav")
    samples = render()
    with wave.open(str(path), "wb") as out:
        out.setparams((1, 2, RATE, 0, "NONE", ""))
        out.writeframes(samples)
    print(path.name, "| 0-8 s written | 8-16 s variations | synthesized music only")
