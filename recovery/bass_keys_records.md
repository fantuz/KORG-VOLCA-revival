# Preserve a Bass or Keys performance

[Open Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Compare two records](record_compare.md) · [Slot coverage](coverage_map.md) · [Kick, Beats and Monotribes](instrument_records.md) · [Original FM](fm_takes.md)

Studio keeps **eight saved positions and one Live record for each synth**. Start with the current performance. Loading a saved sequence on the instrument could replace an unsaved edit. This exercise uses existing recordings, photographs and logs. The editor never reads or writes an instrument.

## Record what you know

1. With Studio stopped, open **Librarian → Inventory → My notes**. Choose Bass or Keys, check the unit alias, then select **Live** or a numbered slot. Expand the details under the unit note and choose **Add record**.
2. Enter a recording or log identifier. Keep the original files separately. Note the firmware, clock source, tempo, SYNC interval and MIDI reception settings when known. A modified MIDI OUT recording alone cannot establish which incoming messages were accepted.
3. Choose a **Step lane**. Each pad cycles from unknown to on to off and back. A skipped step can still have a pitch observation. Keep the states separate. **Reset lane** clears only that mask.
4. Choose a step under **Transcription** to enter pitches, gates or timed gestures. Steps with entries show **noted**. Changing a mask leaves the transcription intact. Enter the time unit and reference point with any offsets.
5. Save with **Backups → Create backup → Save encrypted** or **Save plain backup**. Keep the matching file digest separately. **Inventory → Save records** exports the observations as plain JSON. Keep separate versions when comparing multiple takes of one slot.

## Bass example

The [KORG Bass manual, page 1](https://cdn.korg.com/us/support/download/files/2f40ef4723d56c66090c59ef38ea2a1b.pdf#page=1) describes three oscillator groupings. Grouped oscillators use the same sequence. Mutes, waveforms and pitch offsets can change the result. A slide affects the attack of the following step.

For a recording with VCO 1 and 2 together, select **1+2 / 3**. If the third part slides out of step 15, mark **VCO 3 slide** on step 15. Enter the pitch and gate in the VCO 3 transcription for that step. Compare active steps, notes and slides independently across the three parts. Studio leaves the other lanes untouched, even when oscillators share a sequence.

## Keys example

The [KORG Keys manual, page 1](https://www.korg.com/us/support/download/manual/0/138/1970/) describes continuous recording with Flux enabled. Step trigger applies only with Flux off. Keep the voice mode, tempo ratio, Motion, Smooth and tempo delay observations together. Save PEAK and TEMPO separately because knob motion excludes both.

For a chord played 15 ms after step 7, enter `D3 F3 A3 · +15 ms` under **Notes and offsets**. A separate **Knobs and offsets** entry such as `Cutoff +23 ms` can refer to the same step boundary. Use **Flux notes and timing reference** and **Motion recording reference** to locate the continuous sources. The 16 positions are landmarks. They cannot reproduce the full performance.

## Check the timing evidence

The March 2026 [Bass](https://www.korg.com/us/support/download/manual/0/140/1958/) and [Keys](https://www.korg.com/us/support/download/manual/0/138/1970/) manuals list one or two steps per SYNC pulse under global setting 8. Record the interval at both ends of a connection. On Keys, keep the tempo ratio separately. A slow recording alone cannot identify either setting. Retain the original clock log and any tempo changes alongside the take.

## Rehearse a restore

Create a backup with a Bass slot 8 slide and a Keys Live motion entry. Change both. Under **Choose what to restore**, select only the Keys private records. **Preview changes** should identify the Keys Live transcription without quoting it. Check that restoring brings back the Keys entry and leaves the newer Bass slide alone. [Undo restore](transaction.md) should return to both later edits while the checkpoint is available.

The record stores an alias at creation. A later rename leaves it intact. Adding a record never changes slot coverage, the virtual pattern or the song. A successful comparison only verifies Studio data. Neither the original sequence memory, controller firmware nor a working recovery path after a failed SYNC update has been verified on the hardware.

## File compatibility

Studio writes `revival-preservation/4` when the private records include Bass or Keys. The keys `bass/1` through `bass/8`, `bass/live`, `keys/1` through `keys/8` and `keys/live` each hold at most one record. The 16 entries in each mask use true, false or null. Each transcription lane stores 16 single-line observations of up to 160 characters, with empty strings for unknown values. All three earlier record layouts still open. Removing the last Bass and Keys records returns to the earliest layout that supports the remaining records. Keep original files for earlier Studio versions.
