# Preserve an original FM performance

[Open Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Compare FM fingerprints](fm_slots.md) · [Research and sources](preservation_review.md)

Two takes can recall the same voice and phrase yet sound different. Studio shows the steps and CC41 values of each private observation. Unknowns stay visible even if a virtual assignment or a matching fingerprint suggests a likely value.

## Record a take

1. Stop playback and open **Librarian → Inventory → My notes**. Select Original FM and check the unit alias. A new take keeps that alias even if you rename the unit later.
2. In **FM bank**, choose the **Saved sequence** from 01 to 16. Expand **Performance takes** and choose **Add take**. Give the take a name such as a date and set number. The list shows takes for this sequence, each labelled by unit.
3. Record the observed program, evidence reference and firmware version, including any modifications. Use a local recording or log ID that you can match to the original later. Leave unobserved settings unknown. Keep the underlying audio, photos, MIDI logs and full automation separately.
4. Enter the clock source, tempo ratio, Warp state and transport at the relevant point. Record the tempo history, chain range and observed downbeat. Each step cycles from unknown to active to inactive. **All active** provides a starting point when the whole mask is known. **Clear mask** returns all 16 steps to unknown.
5. Record motion playback, smoothing and short-message reception independently. Enter **CC41** values in event order, including those before the first note. Preserve repeats and zeros. For example, `0, 1, 1, 127` keeps four entries. A blank field means unknown, while `none` means you checked and observed no CC41. Studio accepts up to 128 values per take from 0 to 127. Invalid input reverts to the previous list when you leave the field. Keep timestamps in the original log.
6. Use **Inventory → Save records** to download the observations alone as plain JSON. For the song, virtual set and records together, choose **Backups → Create backup** and then **Save encrypted** or **Save plain backup**. Save the matching digest separately. Reopen a records file using **Open records** and confirm the replacement only after saving your current work.

**Remove** asks before deleting the selected take. Earlier downloaded copies keep it. A take never changes the virtual program, marks a coverage slot as recorded or sends MIDI. A standalone Studio song export omits the private take records.

## Read the timelines

1. Open **FM bank → Performance takes**, select a saved take and press **Timelines**. The selected take is **A**. Its settings and plots update as you edit it.
2. Choose another observation in **Compare with B**, or select **A only**. Both observations belong to the selected sequence. Studio initially pairs A with the previous take in entry order for the same alias, or the next available one for that alias. If you select a different alias, check the warning and both unit labels. Selecting a comparison leaves the saved data unchanged.
3. Read the sixteen step positions from left to right. A appears above B. A dot means active, a dash means inactive and a question mark means unknown. A pink line under the number identifies steps known to differ. Each step with one or two unknown observations counts once under **unknown**.
4. The length bars use a common scale in full-speed step periods. A longer bar means a longer nominal loop at the same clock rate. The masks keep the original slot order, including inactive positions.
5. Read the CC41 bars in message order. A appears on the left of each pair and B on the right. Click a column or move the slider with the arrow keys. **Home** and **End** select the first and last messages. **Next difference** cycles through changed or unpaired positions when both streams have been observed.

The CC41 axis counts messages from the beginning of each observation. It has no timing information. An extra message in the middle can shift all subsequent pairs. Use the original logs to locate an event against a beat. The viewer preserves raw zeros and repeats, including messages before the first note. **Unknown** means no observation was recorded, **none** means a checked stream contained no CC41 messages and **no entry** means the other stream has more values at that point.

For example, compare `0, 1, 1, 127` with `0, 1, 2`. The third pair differs and the fourth value has no partner. A blank second list leaves the comparison unresolved. Entering `none` for the second list instead leaves all four events unpaired.

## Compare two loops

Create two takes for the same sequence, both with eight active steps. Choose Warp on at 1/1 for the first, then Warp off at 1/2 for the second. Choose **Timelines**. Both bars show 16 full-speed step periods even though the settings differ. With Warp off at 1/1 the loop lasts eight periods. The estimate assumes a steady clock and a single pattern. It stays unresolved if a mask position, Warp state or ratio is unknown, or no active step is recorded.

The [KORG original FM manual, page 3](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=3) documents the clock ratios, and [KORG’s FM overview](https://www.korg.com/us/products/dj/volca_fm/) describes Warp. The [preservation review](preservation_review.md) explains the limits of nominal duration and MIDI evidence.

## Archive compatibility

- The `fmTakes` array holds up to 128 observations across all sequences. Each entry has a unit alias, a one-based sequence number, an optional observed program, a 16-position mask and the independent settings above. Unknown options, mask positions and unobserved CC41 data use `null`. Free text starts blank.
- FM takes require at least `revival-preservation/2`. [Kick, Beats or Monotribe observations](instrument_records.md) require version 3, and [Bass or Keys records](bass_keys_records.md) require version 4. Studio 2.2 reads all four layouts. The timeline display itself adds no fields.
- A `revival-virtual-rig/2` backup includes private records. Restoring the FM records replaces current takes. Compare the per-sequence take counts and changes in **Preview changes** before confirming. The preview omits take names, values and notes. A version 1 rig keeps current records.
- The virtual checks can verify that archived observations survived. They cannot establish whether the instrument received a message or whether a physical recovery would succeed.
