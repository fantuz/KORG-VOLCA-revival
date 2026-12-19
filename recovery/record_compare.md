# Compare Bass, Keys, Kick, Beats and Monotribe records

Studio 2.6 can [compare two verified backups](archive_compare.md) without loading them and [document handoffs between two Monotribes](tribe_sync.md). The SYNC worksheet is a separate private file.

[Open Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Bass and Keys](bass_keys_records.md) · [Kick, Beats and Monotribes](instrument_records.md) · [Protected backups](protected.md)

Studio 2.5 compares two observations of one instrument. Check a saved slot against a Live edit, or the same position before and after a rehearsal. The comparison reads local records without opening a MIDI port, changing the song, editing a record or writing to an instrument.

## Compare a saved position with Live

1. Stop playback and open **Librarian → Inventory → My notes**. Choose Bass, Keys, Kick, Beats, Monotribe A or Monotribe B. Select a slot that already has a record. If needed, expand **Add record** and enter what you observed.
2. Choose **Compare records**. Select another position or Live. The columns are **A** and **B** on a Volca, **Selected** and **Compared** on a Monotribe. Only recorded positions on the selected instrument appear.
3. Choose a step, or use the arrow keys on the grid. **Home** and **End** reach the first and last steps. **Next difference** and **Next gap** wrap around 16 Volca or eight Monotribe steps. On Kick, Beats or either Monotribe, choose a **Step lane** to narrow the grid, counts and navigation to a single part or switch. **All lanes** restores the full view. Settings stay available for every lane.
4. Review the two columns. Expand **Settings and sources** for the recorded alias, firmware, clock, instrument settings, notes and references. Check a different alias against the original evidence before assuming two records describe the same unit.
5. Choose **Compare records** again to return to the editor. Changing the selected inventory position also ends the comparison.

## Compare the same slot on two dates

Use **Inventory → Save records** to keep the earlier private JSON file. In a later session, choose the current record, then **Compare records → Compare file**. Studio selects the same slot in the file if present. Otherwise choose a recorded position from the file. **Use my records** drops the file reference and returns to the current book. An invalid file or a file without the chosen instrument leaves the comparison in place.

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

### Kick

Compare slots 1–16 and Live. Review Trigger and Active step independently, then Accent, Slide and Bend reverse. For a missing attack at the beginning of a phrase, check the preceding slide and the chain range. The [KORG Kick manual, p. 3](https://www.korg.com/us/support/download/manual/0/726/3248/) explains how Slide suppresses the next envelope trigger. A quiet step can still have a trigger in the pattern.

Keep a knob reference, motion playback state and performance recording together. Sequence recall leaves swing, tempo and volume alone. Check those settings before attributing a change in feel or loudness to the saved pattern.

### Beats

Compare slots 1–8 and Live. Inspect any of the ten drum parts, then select **Active step** to check the common playback path. For instance, a snare hit at step 5 may agree in both records while only one has that step enabled. Compare both lanes before marking the hit lost.

The [KORG Beats manual, p. 1](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf#page=1) describes how Stutter targets selected parts or the entire pattern. Keep the scope and part names alongside time and depth. Check Stutter motion and PCM speed motion independently. Retain the time-stamped performance to distinguish a repeated effect from a second programmed hit.

### Monotribe A and Monotribe B

Choose **01** for the single saved position or **Live** for a working edit. Select the other position or use **Compare file** for an earlier copy. Studio uses the unit label and position in the records file. A record from Monotribe B cannot appear in the Monotribe A list, even if someone reused an alias. A renamed A can still be compared against its earlier A record. Check the recorded aliases and evidence if the instruments have changed hands or swapped labels.

Expand **Active Steps by part**. Each row counts the eight front-panel pads as on, off or unknown. Compare the actual positions in the grid, too. If both hi-hat lanes have seven enabled pads, one may skip pad 3 and the other pad 8. The totals agree, yet two pads differ. An enabled pad may contain a rest. A skipped pad can still hold musical material.

| What to review | What to preserve alongside the record |
| --- | --- |
| Startup | The [owner’s manual, p. 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) distinguishes Initial, Saved and Demo. Hearing a different pattern at startup cannot by itself prove the saved pattern was overwritten. Keep a separate reference for the saved sequence. |
| Active Steps and Flux | KORG’s [sequencer description](https://www.korg.com/us/products/dj/monotribe/page_3.php) explains step selection and off-grid Flux timing. Keep a continuous recording for synth timing. Compare the synth, bass drum, snare and hi-hat lanes independently when the firmware supports that distinction. |
| Between-step events | The [version 2 features](https://www.korg.com/us/products/dj/monotribe/page_1.php) include intermediate synth events, drum rolls and volume automation with Flux. Use **Between-step notes and rolls** to reference the recording. The eight pad flags cannot represent every event or its velocity. **Present** for automation gives no information about the shape of the volume curve. |
| Link and clock | [KORG’s Link Sequence and Half Tempo descriptions](https://www.korg.com/us/products/dj/monotribe/page_1.php) identify the handoff at step 8 and a possible tempo division on external sync. Preserve the role, partner, SYNC edges, clock rate and any half-tempo evidence on each unit. Check a common time reference at the boundary. |

For example, if a performance seems to lose a snare after handoff, first compare Monotribe A's saved and Live snare pads. Then open Monotribe B and repeat with its own records. Check **Settings and sources** for both. A shared tempo marking or the same number of active pads cannot establish the exact handoff time or a shorter lane's phase when playback returns. Those behaviors remain [model assumptions](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/monotribe/README.md) pending measurements.

### MIDI evidence

Keep the source port, direction, channel, controller number, value, timestamp and routing map with each log. KORG's implementation charts describe the receiving instruments. A modified MIDI output and Studio's controller naming can differ from those mappings.

| KORG chart | Meaning of CC44 on input | Other evidence to check |
| --- | --- | --- |
| [Bass](https://www.korg.com/us/support/download/manual/0/140/1960/) | Pitch of VCO 2 | MIDI-only controls include CC5 slide time, CC11 expression and CC49 gate time |
| [Keys](https://www.korg.com/us/support/download/manual/0/138/1971/) | Filter cutoff | CC11 expression is MIDI-only |
| [Kick](https://cdn.korg.com/us/support/download/files/6ccaa99d5343b89209b19c07f47e3b0f.pdf#page=1) | Drive | CC49 sets accent amount. Which steps carry accents requires separate evidence. |
| [Beats](https://cdn.korg.com/us/support/download/files/456d19dc4cc9e6e73f7ed9ac34e38aec.pdf#page=1) | Closed hi-hat level | CC49 sets crash level. CC50–53 cover PCM speeds. CC54 and CC55 describe Stutter time and depth, leaving scope unresolved. |

All four charts condition controller reception on the short MIDI message setting. Preserve the clock source and short-message setting separately. A DAW lane documents intended output. A capture from a MIDI OUT modification documents what reached that port. Neither alone establishes which settings the instrument accepted or saved. In particular, Studio's [CC74 cutoff convention](../workstation/midi.md) cannot identify a KORG hardware destination without its mapping.

## Rehearse without hardware

Compare two invented records. Keep a known difference, a one-sided field and a step with no observations. Save the records, change one transcription and compare against that file. Verify the earlier text appears only in the right column. Close the comparison, export again and check that the newer text remains. The automated checks also verify the song and entire records book remain unchanged.

This is evidence for reconstructing musical observations. Hardware readback, calibration and recovery when SYNC fails still require [independent service evidence](assessment.md). No physical instrument was tested.
