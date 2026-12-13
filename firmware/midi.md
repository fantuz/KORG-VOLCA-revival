# Test firmware 02 · MIDI clock and transport

**Milestone 0.3 · 13 December 2026 · emulation only.** These original Cortex-M3 programs follow a DAW's MIDI clock on Bass and Keys. They share a receiver and keep the existing gestures. No new buttons, saved settings or pattern formats. No KORG software or instrument is required.

## Watch a loop change

Open [transport.html](transport.html) in a browser from a local checkout. The page works offline. Choose a passage, select a hexadecimal byte or use the slider. Each row shows the last printed step reached, the pitches still held, and the events emitted in order. The examples are captured from actual emulator runs. The page sends no MIDI.

**Try Loop boundary, bytes 9 through 11.** The DAW has located to the last step of pass four. Bass holds C2, and Keys holds C3, E3 and G3.

| Input offset | Byte | Bass | Keys |
| ---: | --- | --- | --- |
| 9 | F8 | Still on step 16 | Still on step 16 |
| 10 | F8 | Step 1. Attack G2 before releasing C2 to preserve the slide. | Step 1. Keep C3 sounding, release E3 and G3, then attack F3 and A3. |
| 11 | FC | Release G2 | Release all three pitches once |

The four other examples show Stop and Continue in the middle of a step, an active rest in a three-step loop, and Keys at half and quarter tempo. The diagrams show logical notes. They make no claim about the installed MIDI OUT add-ons, real-time jitter or analog sound.

## Which behavior comes from where?

KORG already lists Song Position Pointer fixes for [Bass 1.02](https://www.korg.com/us/support/download/software/0/140/4365/) and [Keys 1.03](https://www.korg.com/us/support/download/software/0/138/4366/). Both MIDI charts tie reception of clock, commands and position to **MIDI Clock Src** ([Bass](https://cdn.korg.com/us/support/download/files/5b722ac465bb10f1907528e571968f4e.pdf?response-content-disposition=inline%3Bfilename%3Dvolca_bass_MIDI_Chart_E.pdf&response-content-type=application%2Fpdf%3B#page=1), [Keys](https://cdn.korg.com/us/support/download/files/d9a276cdfce7ff88c32a38ba6f3ba8aa.pdf)). This experiment models following an incoming clock in Auto. Internal ignores incoming transport. It does not synthesize its own tempo or switch clock sources automatically.

The [MIDI Association message summary](https://midi.org/summary-of-midi-1-0-messages) and [MIDI 1.0 Detailed Specification](https://midi.org/midi-1-0-detailed-specification), pp. 27–32, define the message format and clock relationship. Each direction below describes the receiver.

| Message in hex | Effect |
| --- | --- |
| FA · Start | Arm position zero from stopped. The first F8 plays the first active step. |
| FB · Continue | Arm the retained position. Wait for F8. No automatic replay of the last note. |
| F8 · Timing Clock | 24 per quarter note. Advance once while running. Stopped clocks leave position and gates unchanged. |
| FC · Stop | Immediately release every held voice. Preserve the next clock, including the fraction of the current step. |
| F2 low high · Song Position Pointer | Two seven-bit data bytes, least significant first. Multiply the value by six to get the next absolute clock. A subsequent Start overrides the seek. |

Redundant Start and Continue during playback and repeated Stop while stopped have no effect. Real-time bytes may appear inside a pointer without consuming a data slot. A new non-real-time status cancels a partial pointer. No running status applies to F2. This experiment accepts a pointer only when stopped at completion. A DAW should send Stop, the complete pointer, Continue and then clocks. Live repositioning during playback is outside the model.

**Model decisions to check against hardware**

- One Bass lane uses six clocks per active step. The existing [Keys tempo ratios](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) give six, twelve or twenty-four. A seek into the middle of a divided step waits for the next boundary. At 1/4 tempo, position 1 starts six clocks into a step, so the nineteenth received clock is the first attack. There is no reconstruction of a note that began before the seek.
- Filter the printed pads to the active ones and visit them in ascending order. Divide the absolute clock by the step duration, then divide the resulting step index by the number of active pads to get the pass and pad. Active rests consume time. Missing pattern entries are rests. A Bass accent follows its printed pad.
- Gate length is measured in incoming clocks, supplied separately from step length. A new attack on an expiration boundary wins so a tied note can remain held. Stop clears held pitches and their voicing history. Ties resume from a fresh attack after a stop.
- The selector and transport process logical inputs, with no UART, timer interrupts, audio, recording, per-VCO differences, Flux, motion, live mask edits, analog SYNC or MIDI echo. Unrelated input is ignored by this transport-only receiver. With a missing clock and no Stop, time freezes and a gate can remain held. There is no timeout or Active Sensing implementation. These are outstanding integration questions.

## Reproduce the run

Use Python 3.12 with the existing pinned dependencies.

```console
python -m pip install -r bass/requirements.txt
python -m firmware.midi
python -m unittest -v firmware.test_lab firmware.test_midi rhythm.test_midi
```

To examine another phrase, assign notes by printed step. Calls to `feed` retain clock, parser and voice state. The example below receives the final step of pass four, followed by step one on the seventh clock.

```python
from firmware.midi import MidiFirmware, Play
from rhythm.midi import CLOCK, CONTINUE, STOP, pointer

bass = MidiFirmware("bass", {
    16: Play((36,), gate=6, pad=15, velocity=127),
    1: Play((36,), gate=6, pad=15, velocity=127, link=True),
})
bass.feed(pointer(63))
trace = bass.feed(bytes([CONTINUE] + [CLOCK] * 7))
assert [pos.step for _, pos in trace.positions] == [16, 1]
assert bass.held == (43,)
assert bass.feed(bytes([STOP])).notes == ((11, 43, 0),)
```

Use `MidiFirmware("keys", {2: Play((48, 52, 55), gate=12)}, divisor=2)` for a half-tempo Keys phrase. Set `active_steps=(2, 5, 16)` to compress either model's loop to three positions. Trace offsets count all input bytes since initialization, with zero as the first. Velocity zero in an output record means release. Each receiver represents one fixed pattern and clock setting.

## Implementation and verification

[The Thumb receiver](midi.s) parses bytes, tracks a 32-bit next-clock count, selects positions and runs the original [Bass](bass.s) or [Keys](keys.s) voice code. [The emulator](midi.py) packs the pattern, feeds buffers of up to 128 bytes and reads separate position and note traces. The buffers are independent of musical boundaries. The host never appends Stop. [Test firmware 01](README.md) continues to assemble byte for byte with the shared [release routine](release.s).

| Virtual program | Size | SHA-256 of assembled code |
| --- | ---: | --- |
| Bass | 426 bytes | `836277d8797f39fa4fd0c2318058d6845bbb498c38e2d9e1c4f968df59785e24` |
| Keys | 660 bytes | `ee941e0b6d291aaa9edc0e9feb475609f8b5ac5e2e2e0cb571f2ce1287218eeb` |

The [ARM tests](test_midi.py) check all 16,384 pointer values on **each** program at normal speed with pads 2, 5 and 16 active. They also check divided tempo, split messages, Stop at six phases, long streams, rests, redundant commands, and the actual order of notes. The [Python reference](../rhythm/midi.py) counts phase separately and drives the [Beats and Kick regression](../rhythm/test_midi.py). Running `python -m firmware.viewer` updates the traces inside the standalone viewer. The tests verify that the checked-in examples reproduce exactly.

For any eventual physical comparison, record DAW output and modified MIDI OUT separately. See the [music preservation plan](../recovery/performance.md) and [timing comparison](../recovery/timing.md). [Independent restore](../recovery/bench.md) still requires separate evidence. There is no updater or hardware image here.
