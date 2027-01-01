# Volca FM and FM2 listening reference

[Connect a modified instrument to Solo](../workstation/guide-2.48.md#connect-your-hardware) · Check the channel, the last CC and its destination before recording.

[Play VOLCA FM Solo](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo) · [Keyboard, controller and patch guide](../workstation/guide-2.47.md#play-fm-solo). The Studio keyboard plays three voices with six operators and four original routing choices. Use a JSON patch for software playback. Keep hardware programs, firmware and [version-specific transport observations](../recovery/research.md#original-fm-follow-up) separate.

[Compare original FM programs and sequences](../recovery/fm_slots.md) or try an [exchange of two voices](https://fantuz.github.io/KORG-VOLCA-revival/restore.html). The checker preserves the recorded program number separately from each sequence fingerprint. See [the recovery evidence](../recovery/restore_evidence.md) for the difference between a saved reference and an observed Program Change.

For preservation, use the [original FM 1.07 pair checker](https://fantuz.github.io/KORG-VOLCA-revival/fm.html) and [FM service evidence](../recovery/fm_evidence.md). Keep updater files separate from musical examples. Never listen to updater audio.

This offline study for [issue 15](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) asks two separate questions. Does changing the incoming velocity change an individual note? How many notes in a chord remain audible together?

| Model | Published behavior | What to listen for |
| --- | --- | --- |
| [Original Volca FM](https://www.korg.com/us/products/dj/volca_fm/) | Three voices. Footnote 2 in KORG’s [MIDI implementation](https://www.korg.com/us/support/download/manual/0/558/2963/) says the original instrument ignores Note On velocity. The [panel slider](https://www.korg.com/us/support/download/manual/0/558/2903/) controls global velocity in PLAY mode. | At a fixed panel setting, repeated notes should sound similar. Four and six simultaneous pitches exceed the published voice count. |
| [Volca FM2](https://www.korg.com/us/products/dj/volca_fm2/) | Six voices and incoming MIDI velocity sensitivity. See also KORG’s [MIDI chart](https://www.korg.com/us/support/download/manual/0/892/4865/). | On a responsive patch, changes in velocity may alter loudness, brightness or both. In poly mode, six simultaneous notes fit the voice count. |

These are expectations for stock instruments. No physical FM or FM2 has been tested here. Record the model, firmware revision and any modifications separately.

[Download the 16-second comparison MIDI](https://fantuz.github.io/KORG-VOLCA-revival/Volca-FM-comparison.mid) · [Exact public file](../docs/Volca-FM-comparison.mid)

Use the original comparison file for the six-note chord. Studio’s editable lanes have their own chord vocabulary and importing arbitrary polyphony can simplify the notes. The [Glass Arcade Project MIDI](../docs/Glass-Arcade.mid) is a separate song for exploring the new Studio voices.

## Generate the comparison

From the repository root, use Node.js with no dependencies.

```console
node fm/reference.cjs
node --test fm/test_reference.cjs
node fm/reference.cjs fm/listen.mid
```

The first command computes the file in memory. The last requires a new filename and refuses to overwrite an existing one. The same original score always produces 243 bytes with SHA-256 `23f5707075504f7897cd39086130786f64313bc12d1034d634ca0b09e77e6aa6`.

The file is a one-track Standard MIDI File, format 0, at 480 ticks per quarter. It contains 23 note attacks and matched releases on channel 1, tempo, time signature and end-of-track metadata. There are no program changes, controllers, SysEx, transport or clock commands. The generator never opens ports, plays audio, reads patches or installs firmware.

## Listen in a DAW

1. Import the MIDI file into an empty project at 120 BPM in 4/4. Leave tempo, velocities and gates unchanged. Turn off looping, humanization, MIDI transforms and external MIDI outputs. Use a local polyphonic instrument with a velocity-sensitive sound to confirm the phrase.
2. In the piano roll or event list, check the notes below. Times start at the first beat of bar 1. MIDI note 60 is middle C. A DAW may name its octave differently.
3. For a future hardware comparison, route the track to just one receiver at a time. Match its receive channel and enable short messages. Leave clock sync and MIDI echo off. Use poly mode, turn off the arpeggiator and internal pattern, and choose a short sound with known velocity sensitivity. Keep panel settings and recording gain fixed. Record the instrument’s audio separately for each pass.

| Bar | Time | Notes and velocities | Question |
| --- | --- | --- | --- |
| 1–2 | 0–4 s | Four quarter notes at pitch 60 on beats 1 and 3, velocities 32, 80, 120, 80 | Do the two 80s sound alike? Does the pitch release after each note? |
| 3 | 4 s | Pitches 60, 64, 67 with velocities 32, 80, 120 | Which notes stand out? |
| 4 | 6 s | Same pitches with velocities 120, 80, 32 | Does emphasis shift between the outer pitches? |
| 5 | 8 s | Pitches 60, 64, 67 | Establish the three-voice baseline. |
| 6 | 10 s | Add 71 to the baseline | Which pitches remain audible? |
| 7 | 12 s | Add 74 and 77 to the four-note chord | How many pitches sustain together? |
| 8 | 14–16 s | No new events | Listen for tails or stuck notes. |

Each chord starts together in the file and lasts two beats. The last three chords use velocity 80 throughout. The second isolated note ends with Note Off and the fourth with a zero-velocity Note On. DAWs can convert both to the same release event. Confirm the actual outgoing bytes with a MIDI monitor before drawing conclusions about release encoding.

## Interpret a result

Record the patch, slider position, audio path, gain, DAW and channel alongside the two recordings. Compare the same pitch across takes. Repeat with a second responsive patch before treating a flat response as evidence about the receiver. Envelope tails, effects, voice allocation and the serial order of simultaneous MIDI events can all change which pitches stand out.

The [tests](test_reference.cjs) verify the file structure, note data, timing and release encodings. A software instrument can audition the score. Neither can establish hardware behavior, audible latency, MIDI OUT modification quality or whether an alternative firmware can be installed or recovered. Studio’s [live profiles](../workstation/devices.md) and original software sounds are separate from this reference.
