# KORG VOLCA Revival

[Bass and Keys backup & restore plan](recovery/independent.md) · [All-model recovery guide](recovery/README.md) · [Board evidence](recovery/hardware.md) · [Development instructions](DEVELOPMENT.md)

**Offline research only. No release is ready to install.** There is one experimental Bass firmware build, one Keys behavior model and no verified hardware restores. The first musical test is to play a sliding Bass line, double it on the FM and bring in a Beats fill every fourth pass.

| Project | Status | Try it |
| --- | --- | --- |
| [Bass Revival 0.1](bass/README.md) | Assembled and emulated against stock 1.02. Physical timing and rollback are unverified. | [Control layout](bass/docs/panel.png) · [Synthesized demo](bass/docs/musical-preview.wav) |
| [Keys transpose](keys/README.md) | Three-voice sequence model. No panel assignment or firmware image. | `python -m keys.transpose` |
| [Independent recovery](recovery/independent.md) | Compare two private main and optional panel exports, then a later readback. No programming or device access. | `python -m recovery.snapshots demo` |
| [Other models](recovery/theory.md) | Musical proposals and offline checks of update packages | Open [the guide](recovery/index.html) locally after cloning |

Both demos run from the repository root with standard Python 3.10+. No instrument, credentials or manufacturer files are needed. The repository excludes KORG firmware, lab images, manuals and instrument backups. Keep those private. For future testing, identify the FM generation and verify what each MIDI OUT modification actually transmits.

## First release

### 1. Bass · Make the sequencer useful as a MIDI controller

The offline prototype adds momentary transposition, two octave rhythms, stored step velocity and slide-aware MIDI OUT. The following checks still need a physical instrument.

Record a short phrase with two distinct incoming velocities, a slide, a detached note and a rest. Compare live input, recorded playback and MIDI OUT. Check whether velocity survives recording. If it does, preserve it on output. If it does not, document that limitation before designing an accent control.

For a slide, send the new note before releasing the previous one. For detached notes, release the old note first. Test repeated pitches, a slide across the loop boundary and Stop during a slide. Every sounding note must be released. The receiving synth determines whether overlap produces audible glide.

[mpasserini's Bass project](https://github.com/mpasserini/volca-bass-custom-firmware) reports fixes for both behaviours. Use it as a comparison and keep any existing fix that passes the tests.

### 2. FM · Play dynamics from an external keyboard or the Bass

Offer two modes on the original FM. Keep the current panel-controlled response as the default. In the second mode, incoming note velocity controls each note independently. Start with a velocity-sensitive patch and compare three notes at velocities 32, 80 and 120, then a chord with mixed velocities. Verify that velocity zero releases a note and that switching back restores the original behaviour.

Compare with [Pajen's FM firmware](https://ranzee.com/volca-fm-firmware-1-09-unofficial/) before doing new work. Test with a known MIDI source first so a Bass output problem cannot mask the result.

### 3. Beats · Turn one loop into a four-pass phrase

Assign one condition to each selected drum hit. Start with **always**, **odd passes**, **even passes** and **fourth pass only**. Count complete pattern loops, even when Active Step shortens the loop. A fresh Start begins on pass one. Continue preserves the count. For the pilot, keep conditions in working memory and clear them on pattern load. Avoid changing saved pattern data.

| Part | Steps | Condition | Pass 1 | Pass 2 | Pass 3 | Pass 4 |
| --- | --- | --- | --- | --- | --- | --- |
| Kick | 1, 5, 9, 13 | Always | ✓ | ✓ | ✓ | ✓ |
| Open hat | 11 | Odd | ✓ | | ✓ | |
| Clap | 13 | Even | | ✓ | | ✓ |
| Snare | 14, 15, 16 | Fourth only | | | | ✓ |

The clap and kick share step 13, so this checks that conditions are independent by part. Skipped hits should produce neither sound nor outgoing note events where the mod transmits them. Preserve stock Stutter on the hits that play. Repeat for eight passes and verify that passes five through eight match the first four.

Inspired by [Pajen's Sample bar filtering](https://synthanatomy.com/2020/03/korg-volca-sample-hack-brings-polyphony-probability-triggering-more.html) and [Elektron's conditional triggers](https://www.elektron.se/media/2026/10/Digitakt-2-User-Manual_ENG_OS1.17_260930.pdf#page=49).

## Next experiments

| Instrument | First candidate | Musical test |
| --- | --- | --- |
| Kick | Apply the Beats conditions to existing Roll events | Keep the downbeat on every pass and roll the last hit on pass four. Release Touch FX without disturbing the pattern. |
| Keys | [Momentary sequence transpose](keys/README.md) | Hold +7 for one pass, then release. Check chord intervals, Flux timing and recorded motion. Leave the stored phrase untouched. |
| Monotribe A + B | Independent drum loop lengths | Keep A stock as a reference. On B, cycle a seven-step hat against an eight-step kick. Check that both realign after 56 steps and that the synth stays in time. |

## What to measure first

Record model, installed version, add-on type if known, clock source and tempo for each unit. Capture one control at a time with a MIDI monitor. Use a logic analyzer for timing comparisons where needed. Check notes, knob changes, transport and clock separately. Mark absent messages as observed limitations of that setup.

Use the same phrase at 90 and 140 BPM with internal and external clock. Compare the original and proposed behaviour, including Start, Stop and a loop boundary. Keep a copy of the original captures. Verify each model's recovery options before any hardware update.

The first demo can be rehearsed with external MIDI. A successful rehearsal establishes musical value. On-device editing, memory capacity and timing still need separate verification. Defer permanent storage, random probability, a librarian and longer patterns until the three pilot tests pass.

## Stock references

[Bass](https://cdn.korg.com/us/support/download/files/c8dc45a2465c108921a3bfbcf71e6386.pdf) · [FM](https://www.korg.com/us/products/dj/volca_fm/specifications.php) · [Beats](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf) · [Kick](https://www.korg.com/us/products/dj/volca_kick/specifications.php) · [Keys](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf) · [Monotribe](https://www.korg.com/in/products/dj/monotribe/page_1.php)
