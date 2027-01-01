# Volca Beats · Four-pass fills

[Connect a modified instrument to Solo](../workstation/guide-2.48.md#connect-your-hardware) · Check the channel, the last CC and its destination before recording.

[Arrange a Solo take](../workstation/guide-2.47.md#place-bars) · Place selected source bars in scenes A–H, repeat them and [move or copy automation points](../workstation/guide-2.47.md#edit-a-range). Keep the original take in Project MIDI.

**[Play VOLCA BEATS Solo](https://fantuz.github.io/KORG-VOLCA-revival/beats.html)** · [Kit and controller guide](../workstation/guide-2.43.md#play-a-kit) · [Preservation notes](../recovery/research.md)

[![BEATS Solo mixer, kick, snare, toms, hats, sample controls and stutter](../workstation/beats-2.44.png)](https://fantuz.github.io/KORG-VOLCA-revival/beats.html)

[Studio 2.46](../workstation/guide-2.46.md) · Bring Keys and BEATS together with **Compare take → Add take…**. Edit one control lane at a time and keep both sources in Project MIDI.

[Studio 2.45 playback](../workstation/guide-2.45.md) · Choose **Compare take → Solo sound** to play recorded parameter changes through the sequencer, A/B loop and WAV exports.

The standalone instrument uses original synthesized and generated percussion. Choose channel 10 or match your input. [Capture a take](../workstation/guide-2.44.md#capture-a-take) to bring the opening kit, hits, velocities and mute order into Studio.

## Four-pass fills

The offline demo creates a backbeat variation without adding any buttons or changing a stored sequence. Run `python -m beats.conditions` from the project root with Python 3.10+. It prints 23 drum triggers across 64 positions.

| Pass | Kick | Open hat | Clap | Snare |
| --- | --- | --- | --- | --- |
| 1 | 1, 5, 9, 13 | 11 | — | — |
| 2 | 1, 5, 9, 13 | — | 13 | — |
| 3 | 1, 5, 9, 13 | 11 | — | — |
| 4 | 1, 5, 9, 13 | — | 13 | 14, 15, 16 |

The kick and clap share pad 13. Muting the clap on odd passes leaves the kick alone. Each rule applies to one part on one step. All ten drum parts are supported. Conditions default to `always`. Choose `odd`, `even` or `fourth` explicitly in the offline configuration.

```python
from beats.conditions import Beats, Hit

player = Beats([Hit(13, "kick"), Hit(13, "clap", stutter=(48, 92))])
player.condition("clap", 13, "even")
player.transport.start()
for _ in range(32):
    for event in player.advance():
        print(event.pass_number, event.step, event.part, event.note, event.stutter)
```

The model filters sequenced triggers **before** any Stutter or MIDI processing. An admitted hit carries its resolved Stutter time and depth unchanged. A suppressed hit emits no event. A future adapter can use this decision before KORG's selected-part or global Stutter engine. The example does not synthesize repeats, alter live playing or send MIDI. Note numbers follow the manufacturer's receive map. Output behavior on a modified unit is unverified.

Rules stay in working memory and clear on pattern load. Use `advance(recording=True)` to hear all written hits while recording. This keeps the current loop phase. [Shared timing and tests](../rhythm/README.md) cover Start, Stop, Continue and shortened loops. This Python model has no installable firmware or panel assignment.

## Milestone 0.4 · Stutter inside a step

Run `python -m rhythm.pulses` from the project root. A one-step test loop admits the snare only on the fourth pass. The [scheduler](../rhythm/pulses.py) prints the clock offsets and relative gains. In the [listening demo](../firmware/session.html), select Drum fill and mute the other layers to hear the three snare hits.

KORG describes TIME as the repeat interval and DEPTH as volume decay in the [Beats manual](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf#page=1). The following values are **trial settings** for one straight six-clock step. No physical timing or level curve has been measured.

| Example TIME, DEPTH | Clock offsets | Relative gains |
| --- | --- | --- |
| 48, 92 | 0, 2, 4 | 1.00, 0.72, 0.52 |
| 96, 127 | 0, 3 | 1.00, 1.00 |

Each repeat multiplies the prior gain by `depth / 127`. A zero depth leaves the original attack. An unmodeled TIME also keeps only the original attack, flagged `modeled=False`. The part's Stutter setting is supplied with the hit. The software assumes the choice of global or selected-part Stutter has already been resolved.

```python
from beats.conditions import Beats, Hit
from rhythm.midi import CLOCK, START, STOP
from rhythm.pulses import DrumClock

player = Beats([Hit(2, "snare", (48, 92)), Hit(5, "clap")], [2, 5, 16])
clock = DrumClock(player)
clock.receive(START)
assert clock.receive(CLOCK)[0].event.part == "snare"
player.transport.edit_active([5, 16])
assert [p.offset for _ in range(5) for p in clock.receive(CLOCK)] == [2, 4]
assert clock.receive(CLOCK)[0].event.part == "clap"
clock.receive(STOP)
```

An Active Step edit takes effect at the next boundary. Stop cancels pending repeats immediately, even across Continue. A skipped hit produces no Stutter. A simultaneous hit on another part keeps its own gain and interval. Use `clock.receive(byte, recording=True)` during overdub to suspend conditions. The model limits repeats to the original step and leaves recorded knob motion and longer tails for future measurement.

[KORG Beats manual](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf) · [KORG MIDI implementation and downloads](https://www.korg.com/us/support/download/product/0/141/)
