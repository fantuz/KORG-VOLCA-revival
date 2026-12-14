# Keys motion after Continue

The [Hold experiment](https://github.com/fantuz/KORG-VOLCA-revival/issues/77), [Glide follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/82) and [Ramp experiment](https://github.com/fantuz/KORG-VOLCA-revival/issues/91) compare four original Thumb programs on emulated Cortex-M3 CPUs. Each passage gives all four the same eight-step score. No KORG software, instrument or MIDI port is needed. No hardware image is produced.

[Listen to the Keys comparison](https://fantuz.github.io/KORG-VOLCA-revival/keys.html). Choose a **Passage** and a tempo ratio. The default is A · Phase. Choose **Try Ramp** for the new boundary example, then press **Play D**. Switch to **C · Glide** to compare the same MIDI events. The web page illustrates cutoff with a low-pass filter and delay with one quiet delayed copy. It synthesizes the sound locally without recording audio.

When a song resumes halfway through a step, where should the cutoff and delay time begin?

- **Phase** is the unchanged [Test firmware 03](performance.md). It picks up the smooth curve at the current tick. Use this to follow the automation as if playback had continued.
- **Hold** plays the current step’s written values for the remainder of that step. It rejoins the smooth curve at the next step. This makes the first partial step steady, but the transition to the next step can be abrupt. A seek may select a different anchor from the last value heard before Stop.
- **Glide** starts at the last cutoff and delay values the receiver actually produced before Stop. It moves in a straight line to the next step’s written values, then continues normal smoothing. On a first seek with no playback history, it starts at the destination step’s written values.
- **Ramp** follows Glide inside a step. After a stopped seek to a step boundary, it can take two MIDI clocks to return to the intended control curve.

Stop releases held notes in every mode. Continue advances from the retained position, including an accepted seek. It never reconstructs an earlier attack. Phase, Hold and Glide take a written step’s anchor immediately on an aligned Continue. Ramp does the same if no seek was accepted or no earlier sample exists. Stepped motion and disabled controls also give identical results. A Start from stopped resets position to the first step and forgets the previous control values.

## Ramp on a step boundary

On **Two long seeks** at **1 / 1**, select **D · Ramp**. Move between **Last Continue**, **Later peak D** and **Ramp rejoins Phase**. At played clock 6 the previous cutoff and delay were 54 and 70. The new step calls for 108 and 12. Glide makes the full jump immediately. Ramp repeats 54 and 70 and moves straight to the values Phase will use at clock 8, namely 84 and 36. The largest change falls from 58 to 5 over the same interval. The notes and gate times agree at every tick.

**Seek to a step** is the sixth example. It jumps to Song Position Pointer 4 after three clocks and plays a chord at the destination. That position lands on a step at all three ratios. The blue band covers the same two MIDI clocks for every program, including the first resumed sample and the sample where Ramp rejoins Phase. Each cell shows **change on entry → largest later change** for cutoff or delay on a 0–127 scale.

| Passage | Ratio | Ticks to rejoin | Phase | Hold | Glide | Ramp |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Two long seeks | 1/1 | 8 | 58 → 3 | 58 → 3 | 58 → 3 | 0 → 5 |
| Seek to a step | 1/1 | 8 | 75 → 5 | 75 → 5 | 75 → 5 | 0 → 5 |
| Seek to a step | 1/2 | 4 | 68 → 4 | 0 → 4 | 40 → 4 | 0 → 6 |
| Seek to a step | 1/4 | 2 | 30 → 4 | 0 → 4 | 10 → 4 | 0 → 2 |

The earlier partial step can produce a different final value for each program. Each entry is measured against that program’s own last output. At half speed Hold happens to match the destination exactly and has a lower peak than Ramp.

**The trade-off is a temporary change to automation.** Two MIDI clocks last about 41.7 ms at 120 BPM. Ramp omits the destination anchor during this time. A short transition can even increase the largest jump. In the quarter-speed regression with prior value 0 and anchors 5 and 125, Glide plays 0, 5, 10, 15. Ramp plays 0, 0, 8, 15. Choose Phase for exact automation or try Ramp if preserving the first control value matters more. No physical panel changes are involved.

## Follow one passage

The default **Single stop** [demo](keys_variant.py) sends Song Position Pointer 5 while stopped. That sets the next clock to 30. Continue is followed by three clocks, then Stop and Continue at clock 33, then 45 more clocks and a final Stop. This is the same byte stream at every tempo ratio. Only the number of model ticks per incoming clock changes.

Ramp matches Glide throughout this example. The table shows cutoff / delay at the **second Continue**, after three played clocks. The last two columns count motion rows changed from Phase over the whole passage.

| Ratio | Tick | Phase | Hold | Glide | Hold changes | Glide changes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1/1 | 132 | 72 / 48 | 108 / 12 | 75 / 45 | 12 of 192 | 11 of 192 |
| 1/2 | 66 | 96 / 54 | 24 / 108 | 64 / 78 | 12 of 96 | 12 of 96 |
| 1/4 | 33 | 80 / 56 | 114 / 24 | 104 / 33 | 18 of 48 | 18 of 48 |

At full tempo the first Continue lands on a boundary. The second arrives halfway through step six. The cutoff just before Stop was 75. Glide repeats 75, then moves down to 39 by tick 143. Hold stays at 108 until then. At tick 144 all three reach 36. The last cutoff change is 3 units for Glide and 72 for Hold. At slower ratios the first Continue already lands inside a step, so the initial glide begins at that step’s anchor.

Listen for pitches 48, 52 and 55 at the beginning. Stop releases all three. The next chord has a link, yet pitch 48 attacks again because Stop cleared it. Three clocks later another linked chord keeps all three pitches sounding through the gate boundary. The releases arrive nine clocks from the beginning. The programs agree on every tick and note event, with 32 events at full tempo and 22 at each slower ratio.

## How large is the biggest jump?

Start with the last sample before elapsed clock 3 and include the first sample of the next printed step. For each pair of consecutive samples, measure the absolute change in cutoff and delay separately. The table shows the largest change in either control, in units on the 0–127 scale.

| Ratio | Phase | Hold | Glide |
| --- | ---: | ---: | ---: |
| 1/1 | 3 | 72 | 4 |
| 1/2 | 4 | 96 | 10 |
| 1/4 | 4 | 90 | 6 |

Phase has the smallest peak in this passage. Glide keeps the very first resumed value unchanged, then covers the remaining distance in less time. It reduces the large jump at the end of Hold. The values measure control changes only and cannot predict audible clicks.

For your own score and recorded transport, use [private replay with `--compare-glide`](replay.md#compare-motion-on-your-own-phrase). Keep the records and any generated private page local.

## Five ways to resume

The [extended comparison](https://github.com/fantuz/KORG-VOLCA-revival/issues/86) measures the final Continue in each passage. **On Continue** compares each program’s last output before the interruption with its first output after it. **Peak afterward** measures the largest single change from that first output through the step anchor. Each number uses the larger absolute change in the two controls, in units on the 0–127 scale.

Try **Two long seeks** at **1 / 4**. Press **Last Continue**, then **Later peak C** with Glide selected. The first change is zero and the largest later change is three. Switch to **1 / 1**. The same seek now lands on a step boundary, so the original three programs jump 58 units immediately. A dash in this historical table means the anchor was reached on the first sample. The page now extends the comparison by two clocks for that seek to include [Ramp](#ramp-on-a-step-boundary). **Later peak** visits the earliest sample with the largest later change.

Each table cell shows **first change → later peak**. The tick count is the number of intervals remaining at the last Continue.

| Passage | Ratio | Ticks left | Phase | Hold | Glide |
| --- | ---: | ---: | ---: | ---: | ---: |
| Single stop | 1/1 | 12 | 3 → 3 | 33 → 72 | 0 → 4 |
| | 1/2 | 6 | 4 → 4 | 0 → 96 | 0 → 10 |
| | 1/4 | 15 | 4 → 4 | 0 → 90 | 0 → 6 |
| Repeated stops | 1/1 | 12 | 3 → 3 | 0 → 72 | 0 → 4 |
| | 1/2 | 6 | 4 → 4 | 0 → 96 | 0 → 12 |
| | 1/4 | 15 | 4 → 4 | 0 → 90 | 0 → 6 |
| Two long seeks | 1/1 | 0 | 58 → — | 58 → — | 58 → — |
| | 1/2 | 12 | 35 → 4 | 60 → 96 | 0 → 7 |
| | 1/4 | 18 | 63 → 4 | 30 → 90 | 0 → 3 |
| Clock loss | 1/1 | 12 | 3 → 3 | 33 → 72 | 0 → 4 |
| | 1/2 | 6 | 4 → 4 | 0 → 96 | 0 → 10 |
| | 1/4 | 15 | 4 → 4 | 0 → 90 | 0 → 6 |
| One clock left | 1/1 | 4 | 3 → 3 | 52 → 66 | 0 → 4 |
| | 1/2 | 2 | 5 → 5 | 94 → 108 | 0 → 7 |
| | 1/4 | 1 | 4 → 4 | 0 → 90 | 0 → 10 |

Glide preserved the last output on all 14 mid-step returns in this set. That does not guarantee the smallest change later. At quarter speed with one tick left, Glide moves ten units in the only remaining interval. Phase moves four on entry and four more to reach the anchor. Phase stays the default.

- **Repeated stops** interrupts playback after one, two and three played clocks. A new Glide starts from the previous ramp’s most recent rounded output.
- **Two long seeks** jumps to Song Position Pointer 16,383 after three clocks, then back to 8,197 after six. These positions address absolute clocks 98,298 and 49,182. Both wrap into the same eight-step score.
- **Clock loss** omits the Stop byte. A simulated 250 ms watchdog releases the chord. One stray clock is ignored before Continue. Notes and motion match Single stop on the played clock axis. The audio illustrates the longer hold and gap at the chosen playback speed. No device timeout has been measured.
- **One clock left** resumes after 17 played clocks, at absolute clock 47. The score adds a chord at ticks 47, 94 and 188 to make the return audible at each ratio. All four programs receive the same additional notes.

## Reproduce the comparison

From the repository root with Python 3.12 and the [lab dependencies](../bass/requirements.txt) installed, run

```console
python -m firmware.keys_variant
python -m firmware.keys_variant --trace
python -m firmware.keys_variant --case all
python -m firmware.keys_variant --case seek --trace
python -m firmware.keys_variant --case aligned
python -m unittest -v firmware.test_keys_variant firmware.test_performance
```

The default passage is `single`. Use `--case repeat`, `seek`, `loss`, `last`, `aligned` or `all` for the other comparisons. The summary gives first and later peaks in Phase, Hold, Glide and Ramp order. With `--trace` each run includes all four programs. **Download trace** on the page saves the selected passage and ratio.

Each motion row gives the played clock index, subdivision, loop tick, cutoff and delay. Note rows give the clock index, subdivision, pitch and velocity, with zero for release. Indices start at zero. A Stop release precedes an attack at the same clock index. `changed` lists the Hold rows where one or both controls differ from Phase. `glide_changed` and `ramp_changed` do the same for Glide and Ramp.

`resume_window` gives the inclusive motion indices at the last Continue and its step anchor. The original Phase, Hold and Glide records retain the measurements through that anchor, including null later fields if the seek landed exactly there. For the four-way table, use `comparison_window` and `comparison`. They extend the interval through Ramp’s return to Phase on aligned seeks and give each mode’s `entry_jump`, `later_jump`, `later_index` and `peak_jump`. The Ramp record itself uses this same interval.

In the clock-loss passage `gap` maps played clock 3 onto the simulated timeline. At 120 BPM there are 48 clocks per second. The last clock before the gap is 2, timeout releases the notes at interval 14, the stray clock arrives at 15, and Continue and the next accepted clock arrive at 16. Timing comes from this script alone.

To regenerate the [public page](../docs/keys.html) from the synthetic score and check its controls, run

```console
python -m firmware.keys_page
node firmware/test_keys_ui.cjs
```

For a single score, choose the behavior at construction. The choice stays outside the score and adds no panel gesture or library field.

```python
from firmware.performance import Keys
from rhythm.midi import CLOCK, CONTINUE, pointer

player = Keys({}, steps=2, divisor=2, cutoff=(8, 104), smooth=True, resume="glide")
for byte in pointer(1) + bytes([CONTINUE]):
    player.receive(byte)
samples = player.receive(CLOCK).motion
assert [(m.tick, m.cutoff) for m in samples] == [(12, 8), (13, 16)]
```

## Engineering record

Set `resume="ramp"` in the Python constructor for the opt-in program. An accepted Song Position Pointer arms it only while stopped. At the first tick after Continue, a destination with offset zero uses a duration of `8 / divisor` ticks. The target is the rounded Phase value at that offset. The program interpolates from the last rendered value to this target, rounding half units up. Notes keep their original clock. A repeated Stop or timeout preserves the most recent sample. An ordinary Continue without another pointer resumes with Glide. Start clears the history.

The [MIDI receiver](midi.s) arms Glide on Continue from stopped. The [Flux routine](flux.s) freezes both previously rendered values on the first resumed tick. If the tick is offset `p` into a step, there are `24 − p` intervals to the next boundary. Each value is the rounded linear interpolation from the frozen value to the next anchor across those intervals. Half units round upward. The actual tick used for notes and gates never changes.

Another Stop or [clock timeout](performance.md#clock-loss) during a glide leaves the last rounded pair available for the next Continue. A stopped seek changes the destination and preserves those values. The next printed boundary clears the glide, including at loop wrap. If only one interval remains, the entire difference still falls on that interval. These virtual controls cannot guarantee click-free sound.

| Program | Bytes | SHA-256 of assembled code |
| --- | ---: | --- |
| Phase | 786 | `5e15aa365ec01ee03e611566df40c4ac0ccf4baaaddc83eee1166fe43e9d91b5` |
| Hold | 808 | `45d3fd2404fd1b28d09a995c3c27e8699282390fea340ba2b255550c417d24d8` |
| Glide | 860 | `1a538eee07ca7710afe2dae96fdb1e75563fed88a3a1a244e0ab3bfbcbb7efdd` |
| Ramp | 978 | `2d3ca61fa5959a38c8591a305fa75dfd22c62f54f1d168308043fd7c001a0251` |

The [tests](test_keys_variant.py) independently calculate each control value, cover all clock-aligned resume points in the last step at each ratio, and check ignored commands, timeout, explicit rests and ties. These results concern virtual events. Physical latency, actual filter and delay response, stock firmware behavior and recovery remain unverified.
