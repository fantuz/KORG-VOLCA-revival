# Compare two backups without restoring either

Open [Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) and choose **Backups → Compare two backups**. Stop playback and recording first. Place the earlier copy in A and the proposed replacement in B.

1. For plain Studio backup JSON, enter the original 64-character SHA-256 for that file. For an encrypted .vrs backup, the encrypted file's digest is optional. Use the independently retained digest when available.
2. Choose each file separately. Unlock each encrypted copy with its own passphrase. A cancelled or failed replacement retains the last verified selection. Check the titles and abbreviated fingerprints on the cards before reading the result.
3. Read the differences from A to B. **Swap A and B** reverses that direction. You can compare original and current backup formats, even when only one includes private records.
4. Use **Save counts only** for a summary. **Clear copies**, collapsing the comparison or closing Librarian releases the selections. Neither file joins recent backups. Studio leaves the active project, notes, undo history and output permissions alone.

| Result | Interpretation |
| --- | --- |
| Identical files | The file SHA-256 values match. |
| Different files, identical plain backup bytes | Expected after [changing a passphrase on a copy](migration.md). The identity check covers the complete plain payload. |
| Different bytes, equivalent decoded fields | Inspect the originals if you need byte preservation. Serialization details can differ. |
| Different contents | Inspect the three sections and decide which differences were intended. |

**Studio song** includes automation by MIDI channel and CC. A move to another tick counts as one removal and one addition. **Virtual set** includes saved positions, working states and FM sound references. **Private records** covers personal observations and evidence. When only one copy has this section, the older format provides no evidence of its contents. Compare [individual instrument records](record_compare.md) separately for detailed steps.

The screen can contain sensitive information. The counts file records only the format, two identity flags, fixed section names, change flags and numbers of displayed details. A detail can summarize many edits. The counts cannot identify the original files, prove authorship, recreate the song or recover an instrument. Save the original archives and [private file history](archive_history.md) separately. For an independent migration check use the [standalone reader](open_backup.py).

## Inspect changed instruments

Select **Inspect changed instruments** above the summary. Choose an instrument and a changed slot, Live position, settings or FM sounds. Each row places A above B. Virtual step and motion values come from the software rig. Settings, observations and coverage come from the private section, when available.

A gap in an observation is distinct from a recorded Off value. A missing private section cannot tell you whether a physical instrument was empty. Check the recorded alias before interpreting a change. Monotribes A and B are independent, even when their step patterns match. FM includes virtual program links and the order of takes across slots. A changed sound is flagged without exporting patch bytes.

This private view can display note text. Clear both copies before sharing the screen. **Save counts only** excludes all these field values and positions.
