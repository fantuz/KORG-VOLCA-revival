# Record MIDI automation and restore individual instruments on desktop

**[Studio Web](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Stable offline edition](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.2.0)**

### Choose a desktop preview

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.2.0-beta.1/Volca-Revival-Studio-2.2.0-beta.1-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.2.0-beta.1/Volca-Revival-Studio-2.2.0-beta.1-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.2.0-beta.1/Volca-Revival-Studio-2.2.0-beta.1-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.2.0-beta.1/Volca-Revival-Studio-2.2.0-beta.1-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.2.0-beta.1/volca-revival-studio_2.2.0-beta.1_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.2.0-beta.1/Volca-Revival-Studio-2.2.0-beta.1-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.2.0-beta.1/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.2.0-beta.1/workstation/distribution.md#check-the-download-before-opening-it)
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

### Preview limits

The [package checks](../workstation/distribution.md) use synthetic MIDI. [Physical ports](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [clean installation and signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) remain open. Windows and Linux packages lack publisher signatures. macOS uses ad hoc signing without Developer ID or notarization. Keep system protections enabled. Use Studio Web if installation is blocked.
