# Studio Librarian & Preservation

Studio 2.6 can [compare two verified backups](archive_compare.md) without loading them and [document handoffs between two Monotribes](tribe_sync.md). The SYNC worksheet is a separate private file.

[Open Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Standalone Studio](../studio.html) · [Restore rehearsal](https://fantuz.github.io/KORG-VOLCA-revival/restore.html) · [Coverage report](coverage_map.md)

Stop playback and finish recording. In the current Studio build, choose **Librarian** beside **Sample kit**. You can work offline with the new single-file Studio. Loading the panel requests no MIDI access. Closing the panel keeps the workspace in the tab. Closing the tab loses unsaved edits, recent in-memory backups and the one-step undo point.

## Check older copies and paired instruments

[Verify backup history](archive_history.md) checks an ordered inventory of files using separate digests. [Compare records](record_compare.md) now covers Monotribe A and B independently, alongside Bass, Keys, Kick and Beats.

## Check a file without restoring

Choose **Backups → Inspect file** for a saved archive or **Inspect selected** for a recent one. [Review the counts and the limits of verification](inspection.md). Compare [Kick and Beats observations](record_compare.md) by lane in **Inventory**.

## Compare observations and change a passphrase

[Compare two Bass or Keys positions](record_compare.md) in Inventory without overwriting a record. In Backups, [change a passphrase on a separate copy](migration.md) and verify the download against the original. Neither operation changes the song.

## Protect a file or restore selected sections

Choose [Save encrypted](protected.md) for an authenticated backup. Keep the passphrase and encrypted file digest separately. In **Choose what to restore**, review the song, each virtual unit, each private record group and the imported coverage report independently. Test and verify the combination before keeping it.

## Reopen a checkpoint

Choose [Backups → Crash recovery](crash.md) to save the full song, samples, virtual rig and private records in this profile. Checkpoints are opt-in and unencrypted. Review a saved copy before restoring. Keep separate file backups and trusted digests.

[Compare FM takes](fm_takes.md) or record [Kick, Beats and each Monotribe](instrument_records.md) from Inventory. Studio 2.2 accepts all four private record layouts, including [Bass and Keys](bass_keys_records.md). Earlier editors cannot read the new instrument records. The outer archive remains version 2.

## Back up a song and bring it back

1. Open a project in Studio. Choose **Librarian → Backups → Create backup**. For sampled parts, choose whether to include the audio. Excluding clips creates a copy without those samples. The current song stays intact.
2. Read the song name and sampled-part count. Creation includes an immediate restore to an empty virtual destination and a SHA-256 comparison. **Save backup** downloads a private file. **Save digest** downloads its SHA-256. Put the digest in a different trusted location and retain another independent copy of the backup.
3. Expand [Preview changes](restore_previews.md) to see the effect on the song, virtual set and private records. Expand any longer list to see all rows. Choose **Run all 13 trials** for one clean restore and twelve [fault checks](rehearsal.md#which-copy-failed). A mutation must actually change the selected example. Identical input values can make a particular test inconclusive. The command then stops and names that test. No trial changes the source song.
4. In a new tab, paste the 64 digits into **Original SHA-256**, then choose **Open backup**. An invalid file, unsupported version or incorrect digest cannot replace the active project. Changing the file and its expected digest together defeats a comparison with the trusted original.
5. Choose **Save verified song** to export just the recovered Studio project. **Restore in Studio** asks before replacing the active song and its undo history. An original v1 archive carries the virtual units and song and keeps the current private records. A v2 archive also restores its own notes, report view and FM inventories. Save current work first.
6. In Studio 2.0, [Test rollback](transaction.md) interrupts ten disposable restores. After a confirmed restore, **Undo restore** recovers the previous song, virtual set and private records, including unsaved edits. This one checkpoint lives only until undo, the next restore or tab close. Save later edits before using it.

Use **FM bank → Performance takes** to [record a take](fm_takes.md). Take notes travel in private records and full backups. They stay out of standalone songs. Older Studio versions cannot open private files containing takes.

Recent backups lists the five most recent distinct copies in this tab. Reopening the same digest selects a single entry. The app asks before removing the oldest copy when the list fills up. **Forget copy** affects only the in-memory entry. Downloaded files and the separate Studio autosave remain on your computer. The history itself is never included recursively in a backup.

## Inventory

**My notes** starts with 58 unknown saved positions. Select an instrument, then choose a slot or **Live** and record its status. Keep a short observation and a unique unit alias for each instrument. The seven working phrases do not increase the saved count. A manual mark is a statement about evidence you hold. It does not capture a sound or create the missing musical record.

**Import coverage** reads a [private coverage report](coverage_map.md) generated from your own librarian records, FM inventories or dated fingerprints. Switch between **My notes** and **Imported report**. Studio never merges the two. Unit aliases can differ between these views. The imported view retains aliases, statuses, program positions and sequence references. Keep the original source records and full report separately for provenance. No coverage status proves a hardware restoration.

| Status | How to read the imported view |
| --- | --- |
| Unknown | No usable observation for this slot |
| Partial | A record has gaps, such as an FM phrase without its linked voice |
| Recorded | Musical evidence is available for the slot |
| Conflict | Incompatible records need review |

**Save records** exports the manual observations, imported view and both private FM inventories as `preservation.private.json`. **Open records** asks before replacing those records. These controls leave the project and virtual sound assignments alone. Use **Create backup** to keep all of them together.

## Original FM in Studio

**FM bank** shows 32 virtual programs. Select one of the 16 saved sequences and assign a program using the numbered grid or selector. Other sequences using that program appear below. These assignments affect the virtual set in the next backup. The sound selected in Studio’s instrument editor is independent.

Choose **Save virtual inventory** to produce a fingerprint example. Change sequence 1 from program 1 to 32 and save a second inventory. Under **Compare private inventories**, open the first as the original, then choose the second as the copy. The same notes and motion now select another sound. The report shows the sequence, both numbers, the phrase comparison and possible locations of the old voice. If the voice itself moved, a correct sound can still have a different saved number.

Review [original FM timing and expression](preservation_review.md) if the links agree but the performance sounds different. For actual evidence, use two independently prepared [original FM inventories](fm_slots.md) for the same alias. Missing programs and phrases stay unknown even when both files have the same gap. Never use virtual inventory exports as proof of personal slot coverage. The fingerprints cannot recreate missing audio, program data or a hardware bank.

## Portable files and privacy

| File | Contents and limits |
| --- | --- |
| `rig-….private.json` | Version 2, up to 4 MiB for the whole file. One Studio song, seven virtual units, 58 simplified sequences, working edits, FM patches, firmware reference identities and personal records |
| `rig-….sha256` | Expected file digest. Retain separately |
| `preservation.private.json` | Private notes, optional coverage view and up to two original FM fingerprint inventories |
| `virtual-fm.case.json` | Virtual program and sequence fingerprints with one-based references |

Plain exports are unencrypted. Choose [Save encrypted](protected.md) for a passphrase-protected copy. Keep names, notes, fingerprints and embedded audio private. An active project snapshot stores the current Studio data. It cannot preserve original file formatting from before an edit. The standalone rehearsal can carry an existing project file byte for byte. Set lists, audio takes, local patch presets, port permissions, service exports and actual device contents remain outside the archive.

The [offline CLI](rehearsal.py) accepts versions 1 and 2. A v2 restore checks ten files in a fresh directory, including the records. Replace the sample paths and `DIGEST` with your own. Use the second command to package an existing song and records with a new example rig. Keep the first archive to retain its virtual assignments.

```console
python -m recovery.rehearsal restore backups/rig.private.json DIGEST backups/recovered
python -m recovery.rehearsal backup backups/another --project backups/recovered/restored.volca.json --records backups/recovered/preservation.private.json
```

The standalone [Restore rehearsal](../docs/restore.html) also retains v2 records when reopening a backup. Review them in Librarian. The [physical continuity review](continuity.md) describes what still requires independent service evidence.
