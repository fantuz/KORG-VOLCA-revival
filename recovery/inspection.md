# Check a backup before restoring

[Open Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Backups](librarian.md) · [Restore preview](restore_previews.md) · [Change a passphrase](migration.md)

If two copies have similar names, inspect each one before deciding which to restore. Studio 2.4 checks the file in memory, leaves the song and records alone and keeps the five recent backups in their original order.

1. Stop playback and open **Librarian → Backups**. For a plain JSON backup, paste the original 64-digit SHA-256. For a protected **.vrs** file, use the encrypted file's digest if available. Keep that reference separately from the backup.
2. Choose **Inspect file**. Enter the passphrase when requested. For a backup already in this tab, select it and choose **Inspect selected**. The recent copy is already decrypted.
3. Check the title, active bars, scenes, sampled parts, edited patches, controller lanes and points. Bars follow the current Chain setting. A saved curve can extend past the active bars.
4. Expand an instrument. Look for unknown or conflicting observations. A saved slot, a manual status and a detailed record are different things. For example, Kick 16 may contain a virtual pattern while the corresponding hardware position remains unknown. The original v1 format has no private records section.
5. Expand **Verification details** to check which bytes were verified. An encrypted file and its plain contents have different digests. Two re-encrypted copies can have identical contents. [Verify the downloaded copy](migration.md) to compare all the decrypted bytes.
6. Close the view. If you decide to recover something, open the backup separately and use **Preview changes** before choosing what to restore. Keep the originals.

## Keep a private list of versions

Choose **Add to history** after inspecting a file. [Verify backup history](archive_history.md) lets you save an ordered inventory with private digests. This is separate from the counts report and the five recently opened backups.

## What the report reveals

**Save counts report** exports `studio-counts.json`. It includes archive and records format versions, totals for the song, each model's saved slots and manual status counts, observation counts and flags for additional inventories. Saved status counts exclude Live. Position records include Live, and multiple FM takes can refer to one position. The report excludes your song name, aliases, notes, per-position information, music, hashes, passphrase and file path. Even these totals may be distinctive. Review the report before sharing. It cannot restore any data.

The local screen also shows your title, slot details and hashes. Close it before sharing the screen. Inspection decrypts a protected backup in memory. Closing the view clears its displayed details. It cannot guarantee that a computer has erased every memory copy.

## Independent check of an encrypted copy

Use Python 3 with the `cryptography` package. In the extracted portable folder run the following command. In a repository checkout use `recovery/open_backup.py` instead.

```sh
python open_backup.py practice.vrs --inspect
```

Supply `--sha256` with the previously saved encrypted file digest to check the specific copy. Type the passphrase at the hidden terminal prompt. For a migrated copy, add `--compare-copy changed.vrs` and optionally `--copy-sha256` with its own digest. The reader authenticates both, requires matching plain bytes and prints a single counts report. Inspection cannot be combined with `--output`.

Compare the JSON values with the Studio report. The independent reader checks the structure used for the counts. Studio also checks the full virtual rig and project. Matching counts alone cannot establish that two archives contain the same music. If either check fails, keep both files and receipts and test another preserved copy. A lost passphrase cannot be recovered by inspection.

## Limits of recovery

This inventory covers a Studio project, virtual instruments and any private observations you supplied. It cannot establish what a connected instrument contains or verify a firmware backup. See the [research notes](research.md) and [virtual rollback evidence](rollback_evidence.md).
