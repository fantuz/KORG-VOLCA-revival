# Record MIDI automation and restore individual instruments

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Desktop previews](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.2.0-beta.1)**

### Stable web edition

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.2.0/Volca-Revival-Studio-2.2-portable.zip) | Extract and open **studio.html** |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.2.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.2.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### Try Studio 2.2

1. Choose **MIDI → Automation** to [draw a filter sweep or record a controller](../workstation/automation.md). Save up to 32 lanes. Project MIDI retains the editable data. Sequence exports carry standard control changes. External playback requires separate permission and arming. Studio's internal audio uses its existing sound controls.
2. Open **Librarian → Backups**. [Save an encrypted file](../recovery/protected.md), keep the passphrase separately and verify a second copy. The offline package includes an independent Python reader. Local [crash checkpoints](../recovery/crash.md) are still unencrypted.
3. [Preview a selection](../recovery/restore_previews.md) before restoring the song, a virtual unit, its private records or the coverage report. Select only Keys records to recover a transcription without touching newer Bass edits. Undo returns to the previous workspace.
4. [Document Bass and Keys](../recovery/bass_keys_records.md) across eight positions and a live edit each. Record three VCO patterns, chords, timing, Flux and motion with source references. Keep unknown values visible.
5. Run [sustained timing](../workstation/intel.md) in Live and Balanced. The new diagnostics report missing attacks and show where a note ran late. A controlled Windows Chromium test recovered 20 of 20 attacks after deliberate stalls, up from 17. It still reported about 75 ms of error. See [Intel Mac results and limitations](https://github.com/fantuz/KORG-VOLCA-revival/issues/110).

### Keep your music

[Back up your current work](../recovery/librarian.md) before upgrading. Studio 2.2 opens earlier backups. Keep it for songs with automation, new private records and encrypted files. The passphrase cannot be reset. Keep original recordings separately. Recovery remains a software rehearsal.

[Check coverage](../recovery/coverage_map.md) · [FM timelines](../recovery/fm_takes.md) · [Verify FM links](../recovery/fm_slots.md) · [Kick, Beats and Monotribes](../recovery/instrument_records.md) · [Compare Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

The offline ZIP includes Studio and four companion tools. Open **studio.html** after extraction. [Installation and rollback](../workstation/distribution.md#browser-support-and-upgrades) · [Virtual recovery limits](../recovery/rollback_evidence.md)

No firmware or hardware updater is included. Physical recovery remains unverified.
