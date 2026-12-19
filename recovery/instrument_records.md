# Keep a record of a Kick, Beats or Monotribe performance

[Open Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Compare records](record_compare.md) · [Bass and Keys](bass_keys_records.md) · [Slot coverage](coverage_map.md) · [FM takes](fm_takes.md) · [Verify and undo a restore](transaction.md)

Studio has space for 26 saved positions and four separate live edits across these instruments. A private record describes an observation you made. Keep the original recording, photographs and timing logs separately. This feature has no hardware connection.

## Save a reference

1. Stop playback and open **Librarian → Inventory → My notes**. Select an instrument and check its alias. For the two Monotribes, use the same A and B labels as in your source material.
2. Select a saved position or **Live**. Expand the instrument details below the unit note and choose **Add record**. Enter the original evidence reference and any settings you can establish. The alias at creation stays in the record even if the unit is renamed.
3. Pick a **Step lane**. Each press cycles a step through unknown, on and off. Keep unobserved steps unknown. **Reset lane** asks before clearing only that lane. The counts show how many states you entered, including explicit off values.
4. Save plain JSON via **Inventory → Save records** or include the records with the song via **Backups → Create backup → Save encrypted** or **Save plain backup**. Save the matching digest separately. Keep each version if you need multiple observations of one position. **Remove** changes only the current copy.

Adding a record leaves the slot status, imported report, virtual patterns and Studio song unchanged. Set **Recorded** separately if you have the musical evidence for that position. A note by itself cannot establish a complete copy.

## What to compare

| Instrument | Saved positions | Details to check |
| --- | ---: | --- |
| [Kick manual, p. 3](https://cdn.korg.com/us/support/download/files/8a661f5232cc2c13780c706191ff8356.pdf?response-content-disposition=inline%3Bfilename%3Dvolca-kick_OM_EFGSCJ_3.pdf&response-content-type=application%2Fpdf%3B#page=3) | 16 | Check the trigger, active-step, accent, slide and bend-reverse lanes independently. Record the chain and motion setting. Sequence recall excludes swing, tempo and volume. Keep those three observations alongside your knob reference. |
| [Beats manual, p. 1](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf#page=1) | 8 | Keep each of ten part patterns and the active-step mask. Note which part or group received Stutter, its time and depth, plus PCM speed by part. Preserve any underlying automation separately. |
| [Monotribe manual, p. 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) | 1 per instrument | Record startup selection, SYNC edges and any link partner separately for each unit. Hearing the demo at startup does not establish what is in the saved slot. |

The [Monotribe version 2 notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) describe individual Active Steps for synth, bass drum, snare and hi-hat, and the Link Sequence handoff after step 8. The four masks describe the eight front-panel positions. Use **Between-step notes and rolls** and retain the source timing for finer events. Leave version-specific settings unresolved when the evidence is missing.

## Check for lost edits

In Studio 2.5, choose either Monotribe, open **Compare records** and compare its saved position with Live or a previous **Save records** file. The selectors stay on that unit. Expand **Active Steps by part** for counts of enabled, skipped and unknown pads. Filter **Step lane** to check the exact pads for each part. [Review the two Monotribes independently](record_compare.md#monotribe-a-and-monotribe-b) before interpreting a change at the handoff.

For linked performances, use a common take ID in the two evidence references. Put clock source, external rate and any half-tempo observation in **Tempo or clock**. In **Link partner and handoff**, identify the other unit and a timestamp in the original take. Preserve any evidence about gate lengths independently of pitch. The [KORG version notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) describe Gate Time Hold, which can preserve gate lengths through a pitch edit.

For Kick or Beats, choose a position with a record and open **Compare records**. Choose another saved position, Live or **Compare file** for an earlier records export. **Step lane** isolates one part or switch. Review the [step comparison and MIDI evidence](record_compare.md#kick) before drawing conclusions from a recording.

For example, record Kick slot 16 with an accent at step 16 and a different **Live** accent. Add a Monotribe A saved record with the first link role and a Monotribe B live record with the following role. Create a backup, then change only B. **Preview changes** should name Monotribe B and Live without exposing the note text. A confirmed restore brings the earlier records back. **Undo restore** returns to the later edits while the checkpoint is available.

These instrument records use `revival-preservation/3` unless [Bass or Keys records](bass_keys_records.md) require version 4. Keys such as `kick/16`, `monotribe-a/1` and `monotribe-b/live` identify the position independently of the saved alias. FM takes can coexist in this file. Removing the last instrument record returns to version 2 if FM takes remain, or version 1 otherwise. Save an original copy before upgrading.
