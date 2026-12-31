# Instrument experiments and recovery references

[Project home](README.md) | [Studio guides](STUDIO-INDEX.md) | [Recovery guide](recovery/README.md) | [Current findings](recovery/research.md)

The experiments below use software models. No hardware update or independent physical restore is available.

## Listening and preservation

**[Open Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian)** · [Save and restore backups](recovery/librarian.md) · [Check personal slot coverage](recovery/coverage_map.md) · [Adaptive Keys experiment](firmware/keys_variant.md#adaptive-on-a-step-boundary) · [Board continuity](recovery/continuity.md)

**[Rehearse a virtual restore](https://fantuz.github.io/KORG-VOLCA-revival/restore.html)** · [Save and reopen a Studio project](recovery/rehearsal.md) · [Preserve FM sound links](recovery/fm_slots.md) · [What each instrument saves](recovery/restore_evidence.md)

**[Check both original FM stages](https://fantuz.github.io/KORG-VOLCA-revival/fm.html)** · [Two-reader results](recovery/fm_reader.md) · [FM recovery and sound banks](recovery/fm_evidence.md) · [Keys Glide](firmware/keys_variant.md)

**[Compare virtual Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)** · [Kick 1.05 stereo extraction](recovery/kick_reader.md) · [Public firmware hashes](recovery/fingerprints.md) · [Service evidence](recovery/field_notes.md)

**[Listen to Replay Lab](https://fantuz.github.io/KORG-VOLCA-revival/replay.html)** · [Replay a private MIDI capture](firmware/replay.md) · [Rehearse Bass and Keys archive recovery](recovery/drill.md) · [Check firmware research and sources](recovery/research.md)

The recovery exercises use generated instrument data. Restore rehearsal can also keep your own Studio project locally. Physical restoration is still unverified.

## Earlier milestones

**Recovery research** · [Bass and Keys review](recovery/assessment.md) · [Check service export coverage](recovery/hexcheck.md) · [Compare two independent reads](recovery/hexcompare.md) · [Compare service offers](recovery/offers.md) · [Private assessment form](recovery/intake.html). A complete file alone cannot establish that a board can be restored.

**Milestone 0.6 is a software and recovery research checkpoint.** The [per-unit review](recovery/assessment.md) checks evidence for each controller, eight memories, unsaved music and independent startup. Both physical instruments remain unverified. No firmware installation is offered.

**[Listening Preview 01](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/listening-preview-01)** · [Download the player and music](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/listening-preview-01/Volca-Revival-Listening-Preview-01.zip) · [Release notes](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [MIT license](LICENSE) · [Credits](NOTICE.md)

Extract the listening ZIP and open `index.html` to compare the same four bars with and without variations. No programming tools or instruments are needed. The [offline field notes](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/listening-preview-01/Volca-Revival-Field-Notes-01.html) collect the model guides, engineering commentary and preservation research.

[Preservation notes and related projects](PRESERVATION.md) · [Bass and Keys backup & restore plan](recovery/independent.md) · [All-model recovery guide](recovery/README.md) · [Board evidence](recovery/hardware.md) · [Development instructions](DEVELOPMENT.md)

**Instrument firmware remains offline research. No instrument update is available.** The project includes original ARM programs for a virtual Cortex-M3, two earlier Bass profile experiments and software models for Beats, Kick and Monotribe. No hardware restore has been demonstrated.

**[Milestone 0.5 · Pattern library](librarian/README.md)** saves and reopens Bass and Keys scores. [Download the offline studio](librarian/studio.html) and open it locally. Listen to the three Bass oscillators and Keys motion, then switch between two Monotribe drum patterns. A waits through a silent eighth hi-hat step. B skips it. Jump to step 57 to hear B return to the downbeat. Save the editable example or inspect the two incomplete records below the player.

The [recall checklist](recovery/recall.md) explains why matching notes can sound different, what a panel photograph can miss and why a Monotribe starting on its demo leaves the saved sequence unverified.

**[Milestone 0.4 · Three loops, one downbeat](firmware/session.html)** is an eight-second musical example. Download the HTML file and open it locally. Mute individual Bass VCOs, hear the Keys chord changes between steps and follow the three lengths back to their first pad at step 61. The last step combines Beats Stutter with a Kick Roll. [Test firmware 03](firmware/performance.md) explains the timing assumptions and optional clock-loss behavior. The listening release above is unchanged.

**[Test firmware 02 · MIDI transport](firmware/midi.md)** runs Bass and Keys from raw MIDI clock, Start, Stop, Continue and Song Position Pointer on a virtual Cortex-M3. Open the [interactive trace viewer](firmware/transport.html) locally to see both instruments cross a loop, resume partway through a step or follow different tempo divisions. No new panel controls. [Test firmware 01](firmware/README.md) and the listening release remain reproducible.

For a failed SYNC receiver, see the [equipment and service checklist](recovery/bench.md), [service tool hazards](recovery/feasibility.md) and [readback verification](recovery/evidence.md). For saved and unsaved music, see the [performance checklist](recovery/performance.md) and [MIDI timing comparison](recovery/timing.md).

**[Listen to the 16-second comparison](ensemble/four-passes.wav)** · [What changes at eight seconds](ensemble/README.md) · [Bass Groove control card](bass/docs/groove.svg)

The same four bars play twice. On the second pass the Bass adds rhythmic fifths and an octave ending, Keys holds shared chord tones, Beats saves its snare fill for bar four and Kick adds a final Roll. The audio is synthesized from the proposed behavior.

## Models and commands

| Project | Status | Try it |
| --- | --- | --- |
| [Browser workstation](workstation/README.md) | Sequence, overdub, automate, exchange MIDI, render stems and record live sets | [Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) |
| [Service proposals](recovery/offers.md) | Separate main and panel coverage by provider and revision | `python -m recovery.offers demo` |
| [Linked Monotribes](monotribe/README.md) | Alternate eight-step turns and resume each instrument's own phase | `python -m monotribe.linked` |
| [Monotribe virtual firmware](monotribe/simulator.md) | Compare all eight pads per part, ties, drum rolls and volume changes in two CPU interpreters | `python -m firmware.tribe --count 32` |
| [Monotribe Flux](monotribe/performance.md#verify-a-set) | Check both ribbons on the virtual CPU, then compare the chain with a saved event trace | `python -m monotribe.flux Monotribe-set.json --chain --compare Monotribe-chain.json` |
| [Independent recovery assessment](recovery/assessment.md) | Check Bass and Keys evidence for one unit at a time | `python -m recovery.assessment demo` |
| [Bass Groove 0.2](bass/README.md) | Fifth rhythm, octave ending and MIDI accents. Same MEMORY gesture. [Classic 0.1](bass/docs/panel.png) remains available. | `python -m bass.groove` |
| [Keys chord variations](keys/README.md) | Nearest inversion, common-tone ties and momentary transpose. Standalone Thumb routine. | `python -m keys.phrase` |
| [Beats](beats/README.md) | Per-part, per-step conditions with a fourth-pass fill | `python -m beats.conditions` |
| [Kick](kick/README.md) | Conditional Roll with live Touch FX priority | `python -m kick.rolls` |
| [Drum timing](rhythm/README.md) | Trial Stutter and Roll pulses with live Active Step edits | `python -m rhythm.pulses` |
| [Personal music library](librarian/README.md) | Separate patterns, panel settings, captures, missing evidence and unsaved work | `python -m librarian demo` |
| [Monotribe A + B](monotribe/README.md) | Compare independent drum lengths through a full 56-step cycle | `python -m monotribe.sequence` |
| [Monotribe synth](monotribe/README.md#five-step-synth) | Variable gates, tied notes and midpoint strikes over polymetric drums | `python -m monotribe.synth` |
| [Independent recovery](recovery/independent.md) | Compare two private main and optional panel exports, then a later readback. No programming or device access. | `python -m recovery.snapshots demo` |
| [Backup verification drill](recovery/evidence.md) | Test a protected manifest and detect changes in all 68 ordinary flash blocks per model using disposable mock files. | `python -m recovery.evidence demo` |
| [MIDI performance check](recovery/timing.md) | Separate incoming clock drift from changes in the timing of outgoing notes using two synthetic recordings. | `python -m recovery.timing demo` |
| [Other models](recovery/theory.md) | Musical proposals and offline checks of update packages | Open [the guide](recovery/index.html) locally after cloning |

The commands above run from the repository root with standard Python 3.10+. No instrument, credentials or manufacturer files are needed. The repository excludes KORG firmware, lab images, manuals and instrument backups. Keep those private. For future testing, identify the FM generation and verify what each MIDI OUT modification actually transmits.

## Keeping the panel simple

The only proposed Bass gesture is to hold MEMORY and one pad from 9 through 16 during normal playback. The profiles are chosen on the computer. There are no extra shortcuts for Keys, Beats or Kick. Their presets are configured in the models. The experiments leave saved pattern formats alone. See the [panel notes and limitations](bass/README.md) before interpreting any simulation as hardware behavior.

## Musical goals and checks

### 1. Bass · Make the sequencer useful as a MIDI controller

The two profiles share momentary transposition, stored step velocity and slide-aware MIDI OUT. Classic offers two octave rhythms. Groove applies a 3 + 3 + 2 pulse to full-level output and replaces the rhythms on pads 15 and 16. The following checks still need a physical instrument.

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
| Bass | Compare unison behavior across three parts | Check how a shared gate and modified MIDI OUT would treat two VCOs holding the same pitch when one is muted. |
| Keys | Compare [Flux and motion](firmware/performance.md) against recordings | Measure the actual smoothing curve and whether a seek restores motion before the next attack. |
| Kick and Beats | Refine [repeat timing](rhythm/README.md) | Compare the assumed sub-step intervals and decay with observed settings. |
| Monotribe A + B | Compare recorded handoffs with the [virtual panel](monotribe/simulator.md) | Check whether a five-pad phrase resumes at pad 4 after eight active positions. Keep drum rolls and volume evidence separate for each unit. |

## What to measure first

Record model, installed version, add-on type if known, clock source and tempo for each unit. Capture one control at a time with a MIDI monitor. Use a logic analyzer for timing comparisons where needed. Check notes, knob changes, transport and clock separately. Mark absent messages as observed limitations of that setup.

Use the same phrase at 90 and 140 BPM with internal and external clock. Compare the original and proposed behaviour, including Start, Stop and a loop boundary. Keep a copy of the original captures. Verify each model's recovery options before any hardware update.

The first demo can be rehearsed with external MIDI. A successful rehearsal establishes musical value. The librarian stores computer-side sketches. On-device editing, memory capacity, persistent storage and timing still need separate verification.

## Stock references

[Bass](https://cdn.korg.com/us/support/download/files/c8dc45a2465c108921a3bfbcf71e6386.pdf) · [FM](https://www.korg.com/us/products/dj/volca_fm/specifications.php) · [Beats](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf) · [Kick](https://www.korg.com/us/products/dj/volca_kick/specifications.php) · [Keys](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf) · [Monotribe](https://www.korg.com/in/products/dj/monotribe/page_1.php)
