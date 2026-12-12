"""Render a musical example from emulated MIDI events with a simple synth."""

import argparse
from array import array
import math
from pathlib import Path
import sys
import wave

from .build import build
from .codec import decode
from .emulator import Bass


RATE = 24000
STEP = RATE // 8  # sixteenths at 120 BPM
PHRASE = (36, 36, 48, 255, 36, 43, 39, 255, 36, 36, 46, 43, 255, 39, 41, 43)
VELOCITY = (118, 65, 89, 0, 115, 82, 65, 0, 120, 69, 93, 79, 0, 89, 72, 98)
SLIDES = (1 << 1) | (1 << 5) | (1 << 10) | (1 << 14)


def performance(image):
    machine = Bass(image)
    for pad in (None, 13, 15, 16, None):
        if pad:
            machine.memory(True)
            machine.pads(pad)
        for n, (note, velocity) in enumerate(zip(PHRASE, VELOCITY), 1):
            yield machine.step(n, note, velocity, SLIDES)
        if pad:
            machine.pads()
            machine.memory(False)
    machine.midi.clear()
    machine.call(0x6114)
    yield [b for b in machine.midi if b != 0xfc]


def render(image):
    # Illustrative monophonic voice. No samples from the update file are played.
    active = set()
    pcm = array("h")
    phase = amp = level = age = 0.0
    target = pitch = 36.0
    for events in performance(image):
        for i in range(0, len(events), 3):
            status, note, velocity = events[i:i+3]
            if status == 0x90:
                if not active:
                    pitch, age = note, 0.0
                target, level = note, velocity / 127
                active.add(note)
            elif status == 0x80:
                active.remove(note)
            else:
                raise ValueError("Unexpected MIDI status")
        for _ in range(STEP):
            pitch += (target - pitch) * 0.0018
            phase = (phase + 440 * 2 ** ((pitch - 69) / 12) / RATE) % 1
            age += 1 / RATE
            bright = math.exp(-age * 24)
            volume = level * (0.32 + 0.68 * math.exp(-age * 11)) if active else 0
            amp += (volume - amp) * (0.025 if active else 0.006)
            t = phase * math.tau
            signal = math.sin(t) + 0.36 * math.sin(2*t) + (0.18 + bright*0.45) * math.sin(3*t)
            signal += bright * (0.25 * math.sin(5*t) + 0.15 * math.sin(7*t))
            pcm.append(round(15000 * math.tanh(amp * signal)))
    if active:
        raise ValueError("Unreleased MIDI note")
    if sys.byteorder == "big":
        pcm.byteswap()
    return pcm.tobytes()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stock", type=Path)
    args = parser.parse_args()
    samples = render(decode(build(args.stock.read_bytes())))
    with wave.open(str(Path(__file__).parent / "docs" / "musical-preview.wav"), "wb") as out:
        out.setparams((1, 2, RATE, 0, "NONE", ""))
        out.writeframes(samples)
