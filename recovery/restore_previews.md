# Preview a restore in Studio 2.2

[Open Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Archive guide](librarian.md) · [Standalone rehearsal](https://fantuz.github.io/KORG-VOLCA-revival/restore.html)

## Choose the scope

For [encrypted backups](protected.md), enter the encrypted file digest if available and unlock the file. Use **Choose what to restore** to select only the song, one or more virtual units, private record groups and the coverage report. **Clear** starts a custom selection. A partial preview shows the combined workspace. Alias conflicts block confirmation. **Save verified song** always refers to the archived song.

## Compare a backup without replacing the draft

1. Stop playback. Choose **Librarian → Backups**. Select a recent copy, or paste its original SHA-256 and choose **Open backup**. The copy must pass its digest, format and virtual readback checks before Studio adds it to the list.
2. Expand **Preview changes**. Read from the current workspace on the left of each arrow to the chosen backup on the right. Review all three sections. Selecting a different copy recalculates the preview.
3. **Save verified song** exports a separate project file. **Run all 13 trials** tests the archive in memory. Neither replaces the draft.
4. Save the current project and private records before choosing **Restore in Studio**. Studio checks the selected copy again and asks for confirmation. Cancelling leaves the workspace intact.

| Section | What to check |
| --- | --- |
| Studio song | Tempo, meter map, arrangement, effects, hidden steps, locks, instrument patches, MIDI automation and mixer changes. Sample replacement and gain changes are listed separately. |
| Virtual set | Per-unit settings, saved patterns, working edits and program locations. For each affected FM sequence, compare its assigned numbers and whether it would recall the same virtual voice. |
| Private records | Changes to aliases, notes, status by position, reports and FM inventories. A version 1 archive keeps the current personal records. Version 2 replaces only the chosen records, with all selected by default. |

The count is the number of listed differences. One row can include several affected slots. It is independent of the 58-slot coverage count. The preview compares data values, so object key order and JSON spacing do not count as musical edits. It omits the contents of notes, recording bytes and fingerprints. Backups themselves include private data and are unencrypted.

Studio 2.2 reports changes to [instrument records](instrument_records.md) by unit and slot, alongside changes to [FM performance takes](fm_takes.md) without revealing private notes. Use [Test rollback](transaction.md) to simulate interruptions independently of the thirteen archive trials.

## Try an FM bank change

Start with **FM bank → Saved sequence 01**, assigned to program 01. Make a backup. Change the assignment to program 32, then open **Backups → Preview changes**. The preview shows the change from 32 back to 1. The virtual mapping and the two private fingerprint inventories are independent.

Under **Run all 13 trials**, expand **Trial results**. The clean trial verifies the full virtual destination. Twelve disposable copies exercise damage, missing data or incorrect reconstruction. The four FM bank trials isolate different causes. With the original example assignments, the expected results are as follows.

| Trial | Phrase contents | Saved numbers | Sound |
| --- | --- | --- | --- |
| Exchange voices 1 and 32 | Unchanged | Unchanged | Sequences 1 and 16 select different sounds |
| Lose voice 1 | Unchanged | Unchanged | Sequence 1 has an unresolved link |
| Reverse the bank | Unchanged | Unchanged | All 16 sequences select different sounds |
| Exchange and follow the voices | Unchanged | Sequences 1 and 16 change numbers | All sounds match |

Changing a virtual assignment changes which sequences are affected. A missing voice stays unresolved. A match on sound alone cannot establish the original bank order. Keep the working voice, settings and musical evidence separately. [Physical restoration](assessment.md) remains unverified.
