# Play MONOTRIBE Live takes in VOLCA Studio

**[Open Ribbon Relay](https://fantuz.github.io/KORG-VOLCA-revival/#ribbon)** · [Edit in Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Exchange projects](../monotribe/studio.md)

## Hear the difference

Choose **Load** beside *Ribbon Relay*, confirm and press **Play**. The link opens the set list first so you can save your current work. In the offline Studio file choose **Try Ribbon Relay** at the bottom.

A and B alternate every eight steps. Listen to A bend up at the start and B answer an octave higher. In scene B, the hats subdivide again and the snare closes with three quick strikes. The twelve-second arrangement plays scenes A, B and A at 120 BPM.

![Studio playing the two linked Monotribe parts with timing marks under the notes and drum hits](ribbon-relay.png)

1. Select **Monotribes**. Under the note names, small lines show when the original pitches sound. Drum ticks show every strike, including the ones between steps. Hover over a cell or focus it with a screen reader for details.
2. Stop, edit one of A’s hats and play again. A’s hat now follows its main grid velocities. The snare, kick, synth and other unit keep their own timing.
3. Choose **Undo** to restore the row. Matching the saved cells and length also restores native playback. Editing a mixer level, patch or step lock leaves the original performance active.
4. Open **Details** to check the whole song. A disabled gesture or a changed row plays from the grid. A saved take remains attached to its original scene and instrument. Keep the project before moving or copying rows.

## Edit synth motion

Stop playback and choose **Monotribes → Synth motion**. Choose A or B. Each volume slider follows its original physical pad, even when a pad is skipped. The pad cycle can be shorter than the eight steps of a Flux turn. A level of zero can open into a higher level on a held note without retriggering the envelope.

Change **Curve**, then draw across the graph. A precise edit uses **Tick** (0–191), **Value** (0–127) and **Set point**. A value holds until the next point and wraps across tick zero. Undo reverses a drag in one operation. Close the editor and press Play. Editing the underlying synth grid keeps its original motion stored but inactive.

| CC | Studio synth |
| --- | --- |
| 1 | Vibrato depth up to a semitone on a 5 Hz sine LFO |
| 7 and 11 | Volume and expression multiply the pad’s gain |
| 74 | Brightness through a low-pass filter from 100 Hz to 10 kHz |

Studio uses its own patches. The simulator's LFO shape, target and analog drum mix remain in Live. Controller playback on external devices depends on their mappings. In MIDI settings enable note output and Studio CCs, then arm **Send** in Automation. Arrangement lanes on the same channel and controller take priority. Without a recorded CC 11 lane, MIDI uses expression for pad changes. With explicit CC 11, MIDI uses attack velocity for the pad contribution. Keep the project for exact levels over ties. [Verify a saved take](../recovery/monotribe_motion.md) after reopening.

## Bring your own take

In [Live](../monotribe/motion.md), save a simulator set, then open **VOLCA Studio**. Leave **Keep exact Flux, drums and synth motion** selected and choose **New Studio project**. Review the conversion and open the downloaded project in current Studio. Use **Update a copy** to keep the rest of an imported Studio song. For earlier packaged Studio builds, clear the checkbox and export a separate copy.

**Native playback** follows the recorded tick, gate, tie and pitch in cents. One turn has 192 ticks at 96 ticks per quarter. Tied pitches retune the running voice without a second attack. Starting a range inside a note picks up the current pitch for the remaining gate. Linking pauses each unit during the other’s turn. Studio keeps its own mix, sounds, meter, scene order and tempo map. A project has a single Link setting. Review a set that changes link mode between patterns before accepting it.

| Destination | What to expect |
| --- | --- |
| Studio playback, recording, A/B rehearsal, WAV and dry stems | Original gesture timing and tuning on the Studio voice. The chosen instrument, mixer and effects determine the sound. |
| MIDI output and MIDI note tracks | The same attack and drum ticks with pitches rounded to semitones. A tied change to another MIDI key retriggers. No receiver bend range is assumed. |
| Project MIDI and Studio project | Original gestures and drum data survive in the project. Another program may strip the embedded MIDI project. Retain the JSON. |
| Live simulator set | Holds original simulator sound parameters, controller curves and synth pads needed to reproduce the original Live performance. |

Music already scheduled before a live grid edit may finish playing. Stop first for a clean comparison. An imported project made by the previous Live build can already contain original Flux. Drum hits previously omitted from a file need a fresh export from the simulator save.

## Verify a saved copy

Save the song again in Studio. From the repository root, compare that file with the original Live set.

```console
node recovery/monotribe_flux.cjs original-set.json reopened.volca.json
node recovery/monotribe_drums.cjs original-set.json reopened.volca.json
node recovery/monotribe_motion.cjs original-set.json reopened.volca.json
node --test workstation/test_native.cjs
node workstation/test_native_ui.cjs
```

The [Flux check](../recovery/monotribe_flux.md) compares individual events and expands Studio playback to compare pitch, silence and attacks on each tick. The [drum check](../recovery/monotribe_drums.md) compares the original pads, skipped steps, starting positions and emitted strikes. Check each unit separately when comparing hardware observations.

KORG describes [individual active steps, drum rolls and linked turns](https://www.korg.com/us/products/dj/monotribe/page_1.php). The [owner’s manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) documents saved and initial sequences at startup. Record that startup setting with any future recall evidence. A power-on demonstration alone cannot verify the contents of the saved sequence. The tick resolution, roll subdivisions and exact playback checks here describe this software. No device memory was read or restored.
