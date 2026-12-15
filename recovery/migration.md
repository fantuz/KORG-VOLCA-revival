# Change a backup passphrase on a copy

[Open Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Encryption and file format](protected.md) · [Selective restore](restore_previews.md)

Use this when you have a working encrypted Studio backup and know its current passphrase. You do not have to restore the file or export plain JSON first. The original stays readable with its original passphrase. A lost passphrase cannot be recovered.

## Make and check the new file

1. Keep a second copy of the original `.vrs` offline. Stop playback and recording. Choose **Librarian → Backups → Change a backup passphrase**.
2. If you kept the original encrypted SHA-256, paste it into **Original SHA-256**. Click **Choose encrypted backup** and select the original file. The encrypted digest and the plain archive digest are different.
3. Enter the current passphrase. Enter a different, long and unique new one twice. Studio requires at least 12 characters after trimming surrounding whitespace for the length check. The passphrase itself includes every space and accent exactly as entered. Keep the new passphrase separately.
4. Choose **Create encrypted copy**. Studio authenticates and validates the source, then encrypts the exact same bytes with a fresh salt and nonce. It reopens the new envelope in memory with the new passphrase and compares the entire payload by SHA-256. The filename begins with `studio-` followed by the first 12 characters of the **new** file digest. Save it to a new location. Never replace the original during this test.
5. Choose **Save new digest**. Before closing the tab, click **Verify downloaded copy**, select the file you actually saved and re-enter the new passphrase. Studio checks both the encrypted file digest and the original content digest. Look for **Download verified**. This step catches the wrong download or an incomplete save.
6. Try **Open backup** in a fresh browser profile with the new digest and passphrase. Check the song, embedded audio, instrument records and FM references. Use **Run all 13 trials** without confirming a restore. Retain a separate verified offline copy.

Migration works on the selected file. It leaves the editor, history, set lists, undo point and local checkpoints alone. The migration panel retains the last successful receipt in this tab. If a later attempt fails, its error is separate from that receipt. Closing the tab loses this comparison. Use the independent reader below if the tab is gone.

## Check both files independently

The offline ZIP includes [open_backup.py](open_backup.py). Prepare Python 3 and [cryptography](https://cryptography.io/en/latest/hazmat/primitives/aead/#cryptography.hazmat.primitives.ciphers.aead.AESGCM) as described in the [offline reader guide](protected.md#independent-recovery-without-studio). Use an interactive terminal, substituting your filenames and the two trusted 64-digit SHA-256 values.

```text
python open_backup.py original.vrs --sha256 ORIGINAL_DIGEST --compare-copy changed.vrs --copy-sha256 NEW_DIGEST
```

If you lack a digest, omit that flag and its value. Enter each passphrase at the appropriate prompt. The reader checks both authentication tags, rejects identical files or identical passphrases and compares every decrypted byte. Expect **Both files authenticated. All decrypted bytes match.** The printed SHA-256 identifies the plain JSON. No plain file is written unless you explicitly supply `--output` and a new path.

## What rotation can and cannot do

A changed passphrase protects the new file. **It cannot revoke an old copy** obtained by someone who knows the old passphrase. Account for old downloads, removable media, sync history and copies held by other people. If the old passphrase was exposed, treat old files as potentially readable. Decide which older copies still need retaining once replacement backups have been independently tested. Browser drafts, checkpoints and the live workspace stay unencrypted.

The v1 envelope is unchanged from 2.2. Older readers can authenticate it when they support its contents. Keeping the format stable lets a separate reader verify recovery. The design uses the decrypt-and-re-encrypt approach described in [OWASP's cryptographic storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html#rotating-keys). The offline duplicate and readback exercise follows [CISA's backup testing advice](https://www.cisa.gov/sites/default/files/2025-03/StopRansomware-Guide%20508.pdf#page=5).

No archive test measures instrument flash coverage, calibration or the ability to boot after a failed update. See [independent recovery research](research.md) and [Bass and Keys evidence](record_compare.md).
