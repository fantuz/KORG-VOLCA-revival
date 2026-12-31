# Studio 2.38 · Rehearse a selective restore

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Complete downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/latest) · [Tracking issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)

## Seven instruments

Open **Librarian & Preservation → Backups → Rehearse a restore**. Choose **Try seven instruments**. The example includes a camera cut on MONOTRIBE A and an unknown edit page with a changed clock multiplier on B. Keep the original recordings and their timelines separately. The example never connects to a device or adds anything to recent backups.

To try a file you saved earlier, keep a separate copy of the current song and records.

1. Choose **Open backup**. For plain JSON, enter its original SHA-256 first. For encrypted material, use your passphrase.
2. Select **Run all 13 trials**. Check that all passed.
3. Expand **Choose what to restore**. Choose **Clear**, then, for example, Bass virtual data and MONOTRIBE B records. Data and records can be selected separately. A legacy backup without records can only supply music and virtual data.
4. Select **Rehearse selection**. Review what each row will keep or replace. A temporary copy starts from your current workspace. The exercise checks each selected section, verifies that the rest stayed put, interrupts ten writes in separate trials, checks each rollback and completes one uninterrupted retry. It leaves the existing undo point alone.
5. Choose **Save rehearsal report** to download the choices, counts and limitations. Changing the selection clears the previous result. The report omits titles, aliases, notes, samples, device names and file digests. It cannot restore a project. Keep the actual backup.

**Restore selection** is a separate action that changes the Studio workspace. A successful rehearsal proves only that the virtual sections passed these tests. A recorded slot can still be incomplete or disagree with an instrument.

| Unit | Musical evidence to retain | What remains unverified |
| --- | --- | --- |
| Bass | Eight slots, VCO grouping, slide and current phrase | Controller readback, working buffer and calibration |
| Keys | Eight slots, motion mode, smoothing, Flux and tempo ratio | Motion interpolation, controller state and calibration after restart |
| Beats | Eight slots, part levels, stutter and motion | PCM contents, live levels and persistent settings |
| Kick | Sixteen slots, pattern chain, accents and motion | Which chain and live control values survive a restart |
| Original FM | Sixteen sequences, program links, 32 voices and unsaved edits | Actual device bank and edit buffer |
| MONOTRIBE A | Its own song, startup choice and uninterrupted camera segments | Its own storage, ribbon calibration and page across a cut |
| MONOTRIBE B | Independently labelled song, visible page and measured sync rate | Active page, clock multiplier, startup state and calibration without corroboration |

## Incoming clock loss

After the external clock stops during playback, open **MIDI clock history** in MONOTRIBE Live before starting again. Compare elapsed time with the outstanding notes and timed Note Off messages at the last pulse. If the output supports cancellation, a queued release may already have a deadline. Without it, a held note can remain pending until the browser runs again. A different device or driver can behave differently. The panel cannot confirm what a receiver sounded. A deliberate Stop is a separate operation.

## Timing and Windows

The Live editor keeps its existing early-read policy. In the muted replay a replacement needs **more than 6 ms** of lead. At 6 ms or less the current drum hit stays in place. A blocked browser cannot accept an edit until its callback runs.

A Windows Setup check that finds the executable still shared after two seconds still refuses the upgrade. Diagnostic reads now target 25 ms spacing from 6.5 to 7.25 seconds after observation began. Timing can slip on a busy machine. Close Studio, keep a separate backup and try again only after the file is free. Do not remove an installation based on a later clear read.

The two Mac builds are paused. The last complete download set remains Studio 2.36. This work makes no claim of a new Intel or Apple silicon measurement or a physical firmware restore.
