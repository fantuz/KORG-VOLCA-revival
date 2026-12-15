# Compare Bass and Keys records

[Open Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Record a performance](bass_keys_records.md) · [Protected backups](protected.md)

Studio 2.3 compares your private observations of two Bass patterns or two Keys patterns. Use it to check a saved slot against a Live edit, or the same position before and after a rehearsal. The comparison reads local records without opening a MIDI port, changing the song, editing a record or writing to an instrument.

## Compare a saved position with Live

1. Stop playback and open **Librarian → Inventory → My notes**. Choose Bass or Keys. Select a slot that already has a record. If needed, expand **Add record** and enter what you observed.
2. Choose **Compare records**. The selected position is **A**. Choose another saved position or Live as **B**. Only positions with records appear in the list.
3. Choose a step, or use the arrow keys on the grid. **Home** and **End** reach the first and last steps. **Next difference** and **Next gap** wrap around the 16 positions.
4. Review the two columns. Expand **Settings and sources** for the recorded alias, firmware, clock, instrument settings, notes and references. Check a different alias against the original evidence before assuming two records describe the same unit.
5. Choose **Compare records** again to return to the editor. Changing the selected inventory position also ends the comparison.

## Compare the same slot on two dates

Use **Inventory → Save records** to keep the earlier private JSON file. In a later session, choose the current record, then **Compare records → Compare file**. Studio selects the same slot in the file if present. Otherwise choose a recorded position from the file. **Use my records** drops the file reference and returns to the current book. An invalid file or a file without the chosen synth leaves the comparison in place.

This action accepts only a Studio records JSON file of up to 4 MiB. **Open records** is a different command that asks to replace your current records. The comparison displays private text locally, including references that may identify a person or a device. Protect the JSON and any screenshots. A records export is unencrypted.

## Read the grid

| Symbol | Meaning |
| --- | --- |
| ≠ | At least one pair of observed values differs. Check the detail for other evidence gaps. |
| ± | Only one side has evidence for at least one field, with no conflicting pair. |
| = | At least one pair agrees. Both sides can still lack evidence for other fields. |
| ? | Neither record has an observation at this step. |

**Observed** shows fields with evidence on at least one side. **All fields** reveals every missing value. **Differences** shows only differing pairs of observed values. The filter applies to both step details and settings. A step with both a difference and a gap contributes to both counts. A blank transcription or unknown switch never means Off. Text is compared exactly, so differing spellings, units and time origins need a human review.

## What can a performance establish?

### Bass

The [KORG Bass manual](https://www.korg.com/us/support/download/manual/0/140/1958/) explains how oscillator groups share a sequence. Check grouping, mute, wave and pitch offsets before attributing an audible change to stored notes. The comparison keeps each oscillator's Active, Note, Slide and pitch or gate observations separate. A skipped step can retain a pitch annotation. A slide at step 16 can affect the next attack across the loop boundary.

For example, a slide recorded as On for VCO 3 in slot 8 and Off in Live is a difference. If the corresponding pitch was transcribed only in Live, that field is a gap. A recording of the mixed output cannot by itself establish all three stored parts.

### Keys

The [KORG Keys manual](https://www.korg.com/us/support/download/manual/0/138/1970/) describes continuous recording with Flux enabled. The 16 positions are then landmarks. Preserve the timing reference and original audio or event log. Compare the global Motion and Smooth settings separately from a step's observed knob movement. A past movement can be documented even when Motion playback is off.

For example, two transcriptions saying `Cutoff +23 ms` and `Cutoff +42 ms` differ. They support a 19 ms change only if the controller, clock, trigger reference and units agree. Check the tempo ratio and SYNC interval before comparing offsets. Step trigger depends on Flux being off.

### MIDI evidence

Keep the source port, direction, channel, controller number, value, timestamp and routing map with each log. KORG's implementation charts describe the receiving instruments. A modified MIDI output and Studio's controller naming can differ from those mappings.

| Chart | Meaning of CC44 on input | Controls the chart marks as MIDI-only |
| --- | --- | --- |
| [Bass](https://www.korg.com/us/support/download/manual/0/140/1960/) | Pitch of VCO 2 | CC5 slide time, CC11 expression, CC49 gate time |
| [Keys](https://www.korg.com/us/support/download/manual/0/138/1971/) | Filter cutoff | CC11 expression |

Both charts condition controller reception on the short MIDI message setting. Preserve the clock source and short-message setting separately. A DAW lane documents intended output. A capture from a MIDI OUT modification documents what reached that port. Neither alone establishes which settings the instrument accepted or saved. In particular, Studio's [CC74 cutoff convention](../workstation/midi.md) cannot identify a KORG hardware destination without its mapping.

## Rehearse without hardware

Compare two invented records. Keep a known difference, a one-sided field and a step with no observations. Save the records, change one transcription and compare against that file. Verify the earlier text appears only in column B. Close the comparison, export again and check that the newer text remains. The automated checks also verify the song and entire records book remain unchanged.

This is evidence for reconstructing musical observations. Hardware readback, calibration and recovery when SYNC fails still require [independent service evidence](assessment.md). No physical instrument was tested.
