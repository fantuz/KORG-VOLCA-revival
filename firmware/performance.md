# Test firmware 03 · Independent Bass parts and Keys Flux

**Milestone 0.4 · 13 December 2026 · emulated only.** The two new Thumb programs run the existing MIDI receiver and voice code with different timing routines on a virtual Cortex-M3. There are no new gestures, menus or saved fields. Neither program contains a KORG image, hardware drivers or an installer.

## Hear all four instruments

Download [session.html](session.html) and open it locally. Press Play for four bars at 120 BPM. Click a track name to mute or restore its audio. The slider moves through the rendered performance. It does not transmit a seek or change stored notes.

| Listen from | What to notice |
| --- | --- |
| Opening | Bass VCOs 1, 2 and 3 repeat after 3, 4 and 5 active positions. Follow the pad numbers even when a part rests. |
| Keys motion | Each chord lands slightly late. Held common tones continue while other pitches and the illustrated cutoff and delay values change. |
| VCO reunion | At 7.5 seconds, the start of position 61, all three VCOs return to their first pad together. This happens after 60 intervals, the least common multiple of 3, 4 and 5. |
| Drum fill | At 7.875 seconds the final snare Stutter and Kick Roll each play three pulses. Mute Kick to hear the snare decay. |

[The score generator](session.py) feeds the same Start, 384 MIDI clocks and Stop to the two emulated programs and the [Python drum scheduler](../rhythm/pulses.py). The HTML stores their results and synthesizes six audio layers in a browser. The tones, envelopes, delay sound and drum timing are illustrative. The six playback buttons belong to the browser. Muting a track in this demo turns down a rendered layer. The separate firmware mute test below checks actual gate releases.

## Bass · one clock, three timelines

KORG describes [three sequencer parts](https://www.korg.com/us/products/dj/volca_bass/page_2.php) and [three groupings, individual oscillator mutes and Active Step](https://cdn.korg.com/us/support/download/files/2f40ef4723d56c66090c59ef38ea2a1b.pdf#page=1). The [new routine](lanes.s) uses one shared song clock. Each VCO has its own held pitch and gate. Group members read the same sequence table.

| Supply to `Bass` | Sequence owners |
| --- | --- |
| One `Lane` | VCOs 1, 2 and 3 together |
| Two lanes | VCOs 1 and 2 together, VCO 3 separately |
| Three lanes | VCO 1, VCO 2 and VCO 3 separately |

A lane contains a pattern keyed by printed pad and a fixed set of active pads. Active rests use time. Skipped pads do not. The program divides the absolute clock by six, then computes each VCO's position and pass using its group length. This works directly on a Song Position Pointer seek. Groove accents still refer to the printed pad. A Bass `Play` gate is measured in MIDI clocks. A link on the incoming note models the transition from the preceding note.

In this experiment muting releases only the chosen VCO, even when its partner holds the same pitch. The muted part keeps time. Unmuting waits for the next attack. Logical VCO tags keep gate ownership visible. They do not imply separate MIDI channels or independent analog filters and envelopes. Shared analog articulation, MIDI OUT handling for unison, live regrouping and per-group pattern storage remain unresolved.

```python
from firmware.performance import Bass, Lane, Play
from rhythm.midi import START, CLOCK, STOP

pair = Lane({1: Play((36,), 6)}, (1, 2, 3))
other = Lane({1: Play((43,), 6)}, (1, 2, 3, 4, 5))
bass = Bass(pair, other)
bass.receive(START)
bass.receive(CLOCK)
assert bass.held == (36, 36, 43)
assert bass.mute(2).notes[0].vco == 2
assert bass.held == (36, None, 43)
bass.receive(STOP)
```

## Keys · notes between steps and motion after a seek

The [Keys manual](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) distinguishes continuous Flux playback, quantized recording, motion and tempo division. Step Trigger is unavailable during Flux. The [Keys MIDI chart](https://cdn.korg.com/us/support/download/files/d9a276cdfce7ff88c32a38ba6f3ba8aa.pdf) includes cutoff and delay time. These references do not specify the internal resolution, interpolation curve or behavior after a seek.

Our [Flux routine](flux.s) accepts complete chord changes at any of **24 model ticks per step**. Each incoming MIDI clock interval contains four virtual subdivisions, giving 96 per quarter note. At 1/2 and 1/4 tempo the program advances one pattern tick every two or four subdivisions. An onset, its gate and the motion curve therefore slow down together. The emulator computes four subdivisions together without a physical timer. Stop takes effect between clock intervals and cannot interrupt an already rendered group of four.

- Use a contiguous loop of 1–16 steps. Keys event offsets and gate lengths use **pattern ticks**, unlike Bass gates. A missing tick lets a gate count down. The explicit value `"rest"` silences every voice. The longest gate in one packet is 255 ticks. Use tied attacks to continue a longer note.
- A simultaneous attack takes precedence over gate expiry. The existing [selector](../keys/core/nearest.s) chooses eligible close inversions. Shared pitches on linked chords survive once each, even with duplicate notes.
- Each optional control gets one 0–127 anchor per step. Stepped playback holds the anchor. Smooth playback linearly interpolates to the next anchor, rounds half up and wraps to the first anchor. Values are computed from the current position even during a rest. These are control targets, with no CC transmission.
- Stop clears held voices. After a seek, the first clock recovers the motion value for the new phase. It never recreates a note that started before the seek. New events later in that same step can still play. Flux recording, sparse Keys masks, Step Trigger and actual knob smoothing remain outside this model.

```python
from firmware.performance import Keys, Play
from rhythm.midi import pointer, CONTINUE, CLOCK

keys = Keys({1: Play((50,), 20), 13: Play((55,), 1)},
            steps=2, divisor=2, cutoff=(8, 104), smooth=True)
for byte in pointer(1) + bytes([CONTINUE]):
    keys.receive(byte)
row = keys.receive(CLOCK)
assert [(m.tick, m.cutoff) for m in row.motion] == [(12, 56), (13, 60)]
assert [(n.sub, n.pitch) for n in row.notes] == [(2, 55)]
```

## Clock loss

**Off by default.** Without Stop, silence on the clock input freezes the last state. Supply a positive `timeout_us` to either receiver to test a different policy. Supply monotonic `at_us` timestamps with every byte and call `poll(at_us)` to simulate a timer while no messages arrive. No background timer runs.

Start or Continue arms the deadline when stopped. Only a running Timing Clock refreshes it. At the deadline, before processing a simultaneous input, the virtual CPU releases its voices, discards any partial pointer and freezes the next clock. It reports `timed_out=True` once. Further clocks alone cannot restart playback. Continue retains position and Start resets it. An explicit earlier Stop disarms the timer. This is a project experiment, independent of MIDI Active Sensing.

At 20 BPM, clocks arrive 125,000 microseconds apart. Both a 100,000 and a 125,000 microsecond threshold falsely stop this ideal stream. A 150,000 microsecond threshold survives this example. No universal value is recommended. A real design needs measured jitter, operating tempo limits, pause behavior and a reliable timer.

## Engineering record

Use the same Python 3.12 environment and pinned [dependencies](../bass/requirements.txt) as Test firmware 02.

```console
python -m firmware.performance
python -m rhythm.pulses
python -m unittest -v firmware.test_performance rhythm.test_transport rhythm.test_pulses
python -m firmware.session
```

The final command refreshes the embedded score in the listening page. The [tests](test_performance.py) compare each grouping with three Test firmware 02 receivers, check the 60-step realignment and seeks, and compare 1,536 consecutive Keys chord frames with the independent [phrase player](../keys/phrase.py). They also exercise a last-tick tie, motion wrap, divided seeks, missing clocks and the embedded score. Both earlier generations retain their fingerprints.

| Program | Thumb code only | SHA-256 |
| --- | ---: | --- |
| Bass | 544 bytes | `7987041a0945d90a102cfdd9b52c6c47d5427aa7042075c211b7030147d8a1f7` |
| Keys | 786 bytes | `5e15aa365ec01ee03e611566df40c4ac0ccf4baaaddc83eee1166fe43e9d91b5` |

The [host](performance.py) supplies a fixed pattern, synthetic input and optional elapsed time. The [shared receiver](midi.s) parses transport, and the ARM routines compute positions, gates, voicing and motion. Code sizes omit pattern tables, stack, runtime state, trace buffers and all device integration. The dense Keys table alone can use 3,072 bytes. No device memory fit or real-time execution budget has been demonstrated. [Independent recovery](../recovery/feasibility.md) remains an open requirement for any installation.
