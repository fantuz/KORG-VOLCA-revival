# Verify a restore, undo it and keep FM performance notes

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Desktop previews](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.0.0-beta.1)**

### Stable web edition

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.0.0/Volca-Revival-Studio-2.0-portable.zip) | Extract and open **studio.html** |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.0.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.0.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### Try Librarian

1. [Open Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) or extract the ZIP, open **studio.html** and choose **Librarian**. The [inventory](../recovery/coverage_map.md) keeps 58 saved sequence positions and seven working phrases separate across the seven virtual instruments.
2. In **FM bank**, compare [two original FM inventories](../recovery/fm_slots.md). Check the phrase, saved program number and voice before moving sounds between the 32 program positions.
3. In **Backups**, create a [private backup](../recovery/librarian.md) and keep the file and SHA-256 separately. [Preview what would change](../recovery/restore_previews.md) before restoring. The virtual rehearsal runs a clean readback and twelve fault checks without touching your instrument.
4. Choose **Test rollback** to interrupt ten disposable restores. A confirmed restore checks the installed workspace before autosave. **Undo restore** returns to the prior song, instruments and records in this tab. [Limits and walkthrough](../recovery/transaction.md)
5. In **FM bank**, add [performance takes](../recovery/fm_takes.md) for a saved sequence. Record clock, Warp, motion, expression and evidence. Keep the original recordings separately.

### Playback under load

Live and Balanced temporarily prepare up to 208 ms ahead during dense passages. Edits can take longer to reach already scheduled steps. [Reproduce the scheduler comparison](../workstation/stall-recovery.md) · [Ongoing investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/57)

### Also in the portable ZIP

[Compare Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html) or open **keys.html** offline. This separate virtual experiment adds an adaptive transition for seeks that land on a step boundary. [Review the comparison](../firmware/keys_variant.md) before choosing a mode. The ZIP also includes [Restore rehearsal](https://fantuz.github.io/KORG-VOLCA-revival/restore.html), [FM file checker](https://fantuz.github.io/KORG-VOLCA-revival/fm.html) and [Replay Lab](https://fantuz.github.io/KORG-VOLCA-revival/replay.html).

### Keep your music

Save projects, set lists, recordings and Librarian files before upgrading. Recent backups stay in this tab only. Personal backups are unencrypted and may contain samples and notes. [Installation and rollback](../workstation/distribution.md#browser-support-and-upgrades) · [Limits of virtual recovery](../recovery/restore_evidence.md)

No firmware or hardware updater is included. Physical recovery remains unverified.
