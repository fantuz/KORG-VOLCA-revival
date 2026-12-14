# Keys motion after Continue

**Virtual experiment [#77](https://github.com/fantuz/KORG-VOLCA-revival/issues/77)** · Two original Thumb programs run the same eight-step score on emulated Cortex-M3 CPUs. Neither needs KORG software, an instrument or a MIDI port. No hardware image is produced.

[Listen to both versions in the Keys comparison](https://fantuz.github.io/KORG-VOLCA-revival/keys.html). The web page illustrates cutoff with a low-pass filter and delay with one quiet delayed copy. It synthesizes the sound locally without recording audio.

When a song resumes halfway through a step, where should the cutoff and delay time begin?

- **Phase** is the unchanged [Test firmware 03](performance.md). It picks up the smooth curve at the current tick. Use this to follow the automation as if playback had continued.
- **Hold** plays the current step’s written values for the remainder of that step. It rejoins the smooth curve at the next step. This makes the first partial step steady, but the transition to the next step can be abrupt. A seek may select a different anchor from the last value heard before Stop.

Both programs release held notes on Stop. Continue advances from the retained position, including an accepted seek. It never reconstructs an earlier attack. At a step boundary, during stepped motion, or with motion disabled, both choices agree. A Start resets position to the first step.

## Follow one passage

The [demo](keys_variant.py) sends Song Position Pointer 5 while stopped. That sets the next clock to 30. Continue is followed by three clocks, then Stop and Continue at clock 33, then 45 more clocks and a final Stop. This is the same byte stream at every tempo ratio. Only the number of model ticks per incoming clock changes.

| Ratio | First changed tick in the score | Phase cutoff / delay | Hold cutoff / delay | Changed motion samples | Identical note events |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1/1 | 132 | 72 / 48 | 108 / 12 | 12 of 192 | 32 |
| 1/2 | 60 | 72 / 72 | 24 / 108 | 12 of 96 | 22 |
| 1/4 | 30 | 92 / 45 | 114 / 24 | 18 of 48 | 22 |

At full tempo the first Continue lands on a boundary. The second arrives halfway through step six. Both programs reach tick 144 together with cutoff 36 and delay 84. At the other tempos the initial seek already lands inside a step.

Listen for pitches 48, 52 and 55 at the beginning. Stop releases all three. The next chord has a link, yet pitch 48 attacks again because Stop cleared it. Three clocks later another linked chord keeps all three pitches sounding through the gate boundary. The releases arrive nine clocks from the beginning. The programs agree on every attack, release and tick in this passage.

## Reproduce the comparison

From the repository root with Python 3.12 and the [lab dependencies](../bass/requirements.txt) installed, run

```console
python -m firmware.keys_variant
python -m firmware.keys_variant --trace
python -m unittest -v firmware.test_keys_variant firmware.test_performance
```

The first command prints a summary. The second prints JSON for all three ratios. Each motion row gives the elapsed clock index, subdivision, loop tick, cutoff and delay. Note rows give the clock index, subdivision, pitch and velocity, with zero for release. Indices start at zero. A Stop release precedes an attack at the same clock index. `changed` lists motion row indices where the two controls differ individually or together. No timing is inferred from the host computer.

To regenerate the [public page](../docs/keys.html) from the synthetic score and check its controls, run

```console
python -m firmware.keys_page
node firmware/test_keys_ui.cjs
```

For a single score, choose the behavior at construction. The choice stays outside the score and adds no panel gesture or library field.

```python
from firmware.performance import Keys
from rhythm.midi import CLOCK, CONTINUE, pointer

player = Keys({}, steps=2, divisor=2, cutoff=(8, 104), smooth=True, resume="hold")
for byte in pointer(1) + bytes([CONTINUE]):
    player.receive(byte)
sample = player.receive(CLOCK).motion[0]
assert (sample.tick, sample.cutoff) == (12, 8)  # Phase gives (12, 56).
```

## Engineering record

The [MIDI receiver](midi.s) arms one state byte when a stopped receiver starts or continues. The [Flux routine](flux.s) computes the actual tick before applying Hold to the interpolation phase. A printed step boundary clears the flag, including at loop wrap. Only the opt-in assembly includes these instructions.

| Program | Bytes | SHA-256 of assembled code |
| --- | ---: | --- |
| Phase | 786 | `5e15aa365ec01ee03e611566df40c4ac0ccf4baaaddc83eee1166fe43e9d91b5` |
| Hold | 808 | `45d3fd2404fd1b28d09a995c3c27e8699282390fea340ba2b255550c417d24d8` |

The [tests](test_keys_variant.py) independently calculate each control value, cover all clock-aligned resume points in the last step at each ratio, and check ignored commands, timeout, explicit rests and ties. These results concern virtual events. Physical latency, actual filter and delay response, stock firmware behavior and recovery remain unverified.
