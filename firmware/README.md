# Test firmware 01 · Bass and Keys

**[Dual Monotribe simulator](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html)** runs its own [Thumb sequencer](tribe.s) and [ribbon gate program](ribbon.s) in the browser. Edit both units, inspect note and drum ticks, and check a [panel](../monotribe/simulator.md#verify-your-own-loop) or [complete Flux chain](../monotribe/performance.md#verify-a-set) in Unicorn.

**[Keys motion comparison](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)** compares seven passages, five virtual programs and three tempo ratios. Choose **Try Adaptive** for a steep rise where cutoff and delay take different paths. [Read the measurements](keys_variant.md#adaptive-on-a-step-boundary). Try the [offline comparison](replay.md#compare-motion-on-your-own-phrase) with your own saved phrase.

**[Replay lab](replay.md)** drives Test firmware 03 from an existing MIDI log and compares two clock-loss policies. [Listen to the public example](https://fantuz.github.io/KORG-VOLCA-revival/replay.html) or create a private offline page.

**[Test firmware 03](performance.md)** adds independent VCO groups, off-grid chords, motion and an optional clock timeout. Try the [interactive listening demo](session.html).

**[Test firmware 02](midi.md)** adds incoming MIDI timing, transport, position and a local [step-by-step viewer](transport.html). This page preserves the original tick-based test and its build fingerprints.

Two original Thumb-2 programs run from start to Stop on a **virtual Cortex-M3**. They test a timing decision that matters on stage. When a held note meets the next step on the very tick its gate would expire, does it keep sounding, retrigger or stick?

The test uses no KORG software, instrument, MIDI link or programmer. Both programs use the same virtual clock and existing musical gestures. There are no new panel controls. These programs are separate from the [Bass 1.02 experiments](../bass/docs/engineering.md). They have no hardware startup vectors, peripheral drivers, flash writer or SYNC packaging.

## Run the test

From the repository root in a Python 3.12 virtual environment, use the pinned assembler and emulator versions.

```console
python -m pip install -r bass/requirements.txt
python -m firmware.lab
python -m unittest -v firmware.test_lab
```

The runner builds in memory, prints a fingerprint and reports tick, pitch and attack velocity or release. There is no output binary to install. The reproducible builds on 13 December 2026 used Keystone 0.9.2 and Unicorn 2.1.4.

| Program | Bytes | SHA-256 of assembled code |
| --- | ---: | --- |
| [Bass](bass.s) | 228 | `0d0084c332e1a763295f3232b60073437c79f2d36231e9e2b861b512c8dbb1e2` |
| [Keys](keys.s) | 462 | `6c8e5bfd37df1c08aa6bbe335ebf799dc9d2027ba20349ee11d8f7f37b2d43e6` |

## The two examples

| Tick | Bass, Groove pad 15 across step 16 to 1 | Keys, C major to F major |
| --- | --- | --- |
| 0 | Attack 36 at velocity 88 | Attack 48, 52 and 55 |
| 1 | Hold | Hold |
| 2 | Attack 43 at 127, then release 36 for the slide | Keep 48 sounding. Release 52 and 55, then attack 53 and 57. |
| 3 | Hold | Hold |
| 4 | Release 43 on gate expiry | Release 48, 53 and 57 on gate expiry |
| 5 | Stop produces no further events | Stop produces no further events |

The written second chord is 53, 57, 60. The ARM code chooses the closer inversion 48, 53, 57. Holding 48 across the boundary avoids a second attack. Both examples expire before Stop without the host calling a release routine.

## What runs where

[The runner](lab.py) validates a score of up to 128 logical ticks and appends Stop. It maps read-only program and score pages, private writable memory and a bounded event buffer. It runs the CPU once, checks the final cursor, tick, stack, state and guard bytes, then reads the trace. There is no mapping for real peripherals.

[The clock and gate loop](engine.s) consumes one eight-byte record per tick. A new attack replaces the previous gate deadline, even on the expiration tick. An empty tick counts down the gate. A rest or Stop releases every surviving pitch once. Each trace entry contains a 16-bit tick, an 8-bit pitch and an 8-bit velocity, with zero denoting release. These are logical events rather than serialized MIDI bytes.

- **Bass** accepts one sounding pitch. The program evaluates the [Groove](../bass/groove.py) fifth rhythm or octave ending, velocity fallback and high-note fold. A linked repeat renews the gate. A linked change sends the new attack before release. A detached attack releases first.
- **Keys** accepts one to three sorted pitches with one shared gate duration. It calls the existing [nearest inversion selector](../keys/core/nearest.s) for eligible triads, consumes each shared pitch once on a tie and releases old voices in attack order. Duplicate pitches are counted separately.

[The tests](test_lab.py) compare 2,016 Bass attacks to the independent Groove model and 32 deterministic Keys scores of 128 ticks each to the [phrase model](../keys/phrase.py) with gate deadlines. Other cases cover pitch zero, duplicates, repeated notes, Stop, rests, a full event buffer and invalid scores.

## What this establishes

The machine code implements the musical rules for these synthetic inputs. Logical ticks have no measured duration. The test omits actual timer interrupts, panel scanning, MIDI transport, analog voices, recording, motion, storage and the stock execution environment. The code sizes describe only the virtual programs. They say nothing about spare flash or safe integration into stock firmware.

A useful next comparison would replay the same events against captured MIDI timing and the Bass sequencer's own gate logic. [Independent hardware recovery](../recovery/bench.md) remains unproven for both models. No installation or new release is proposed here.
