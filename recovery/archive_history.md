# Verify a backup history offline

[Open Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Inspect one backup](inspection.md) · [Independent checker](check_history.py) · [Restore preview](restore_previews.md)

Use a history when you keep several versions of a set, move backups to another disk or [change a passphrase](migration.md). It records the versions you choose, in the order you add them. Studio never scans a folder or alters your files.

## Make the first list

1. In **Librarian → Backups**, choose **Inspect file**. Paste the original file SHA-256 first for a plain backup. For an encrypted backup, use its digest if available and enter its passphrase when prompted.
2. Review the music and observations. Choose **Add to history**, then close the inspector. Repeat for each version, oldest first. Use the actual downloaded file if you want to track its encrypted bytes. **Inspect selected** adds the plain version held in this tab.
3. Expand **Verify backup history**. Check the numbered entries. The first 12 characters help identify files on screen. Verification uses the whole digest.
4. Choose **Save list** and **Save digest**. Store the digest separately where it cannot be replaced along with the list. Keep the list private. It reveals sizes, file digests and which copies share identical plain contents. It omits paths, dates, aliases, names, notes and passphrases.
5. Choose **Check backup files** and select the actual backups together. Leave out the list and digest. Keep at least one independently stored copy of each backup. You can test that second set separately with the same list.

The list exists only in this tab until you save it. **Clear list** leaves the five recent backups, checkpoints and downloaded files untouched. A history can contain 64 distinct files. An exact duplicate belongs to the same entry. An encrypted copy with a different file digest can appear as a separate entry with **Same contents as** an earlier one.

## Check a later copy

In a fresh tab, enter the separately kept **History SHA-256** and choose **Load list**. Then choose **Check backup files**. Passphrases are unnecessary for the file check. Studio compares the saved file digests, sizes and container types with the bytes you select. The selection can contain up to 128 files in any order.

| Result | Meaning and useful next step |
| --- | --- |
| Exact file set | Each listed file appeared once. Before relying on a recovery, separately inspect the critical files and rehearse a restore on disposable copies. |
| Missing entry | No selected bytes match this entry. Check the original digest and another stored copy. |
| Unlisted file | A selected file has a different digest. It may be a new version, an accidental selection or a changed file. Verify it separately. |
| Duplicate file | A later selection matches an entry already found. This cannot fill a different gap. |
| History mismatch | Check the separately kept digest and list before using either. Do not replace the receipt to silence the error. |

Missing numbers refer to the list. Extra and duplicate numbers refer to the file picker order, starting at one. A renamed file still matches.

To extend a history, load the earlier list first. Add inspected files and save a **new** list and digest. To compare lists from different dates, load the older one first, then enter the newer digest and load the newer list. Studio accepts an unchanged prefix and rejects removed, edited or reordered earlier entries. It cannot tell if someone omitted a version before the first inventory. Preserve earlier receipts and dates separately.

## Check without Studio

Use Python 3 from the extracted offline folder. In a repository checkout, use `recovery/check_history.py`. Replace each placeholder with the separate 64-digit digest.

```sh
python check_history.py history.json set.vrs previous.json --sha256 HISTORY_DIGEST
python check_history.py history.json previous.json set.vrs --sha256 HISTORY_DIGEST --prior older.json --prior-sha256 OLDER_DIGEST --inspect
```

The basic file check uses only Python's standard library. With **--inspect**, the reader additionally authenticates each matched encrypted file, checks the plain digest and validates the structure used for inventory counts. Keep [open_backup.py](open_backup.py) beside the checker and install `cryptography` for encrypted inspection. Enter each passphrase at its hidden prompt. No passphrases belong on the command line.

The JSON result lists the selected file number for each entry, with `null` for a missing entry. Exit status 0 means the exact set matched, 1 means missing, unlisted or duplicate copies, and 2 means a read, digest, format or inspection error. The tool writes no backups or decrypted files. Full musical validation happens in Studio.

These checks depend on a trusted, independently retained digest. They do not identify the creator, prove that every instrument was recorded, retrieve a lost passphrase or certify a hardware restore. See [the preservation evidence](research.md).
