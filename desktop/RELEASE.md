# Compare automation takes and verify backup histories on desktop

**[Studio Web](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Stable offline edition](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.5.0)**

### Choose a desktop preview

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.5.0-beta.1/Volca-Revival-Studio-2.5.0-beta.1-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.5.0-beta.1/Volca-Revival-Studio-2.5.0-beta.1-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.5.0-beta.1/Volca-Revival-Studio-2.5.0-beta.1-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.5.0-beta.1/Volca-Revival-Studio-2.5.0-beta.1-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.5.0-beta.1/volca-revival-studio_2.5.0-beta.1_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.5.0-beta.1/Volca-Revival-Studio-2.5.0-beta.1-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.5.0-beta.1/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.5.0-beta.1/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### Try Studio 2.5

| Feature | Start here |
| --- | --- |
| [Preview presets](../workstation/automation.md#reuse-a-named-preview-preset) | Import the [two-lane MIDI study](https://fantuz.github.io/KORG-VOLCA-revival/Controller-study.mid). Under **MIDI → Automation → Map & audition**, choose Keys CC44 for channel 1 CC74 and save a named preset. Recall it with outputs disarmed. |
| [Compare takes](../workstation/automation.md#compare-two-takes-before-saving) | Choose **Compare takes**. Edit or record B, listen to A and B locally and keep the preferred lane. Keeping a change creates one undo step. Closing MIDI discards temporary takes. |
| [Match across releases](../workstation/timing_compare.md) | Open the [2.3 and 2.4 Windows study](https://fantuz.github.io/KORG-VOLCA-revival/Studio-2.4-matched.json) in A under **MIDI → Timing → Compare saved timing**. Match the editions, review warnings and save the CSV. |
| [Monotribe A and B](../recovery/record_compare.md) | Under **Librarian → Inventory → My notes**, compare each unit with its own Live, saved or earlier record. Check the eight steps and follow the four parts separately. |
| [Verify backup history](../recovery/archive_history.md) | Under **Backups**, [inspect a file](../recovery/inspection.md) and add it to a private list. Save the list and digest separately. Check a second set of copies without loading them into Studio. |

### Keep your music

[Back up the project](../recovery/librarian.md) before upgrading. Keep [encrypted files](../recovery/protected.md) and passphrases separately. [Change a passphrase on a copy](../recovery/migration.md). [Local checkpoints](../recovery/crash.md) are unencrypted. [Preview changes](../recovery/restore_previews.md) before applying a restore.

Presets store preview choices only. Recheck the receive channel before arming any send. The [scheduler](../workstation/latency.md) can prepare dense internal rolls earlier, so last-moment edits may wait for a later pass. See [Intel Mac checks](../workstation/intel.md) and [trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).

[Coverage](../recovery/coverage_map.md) · [Bass and Keys](../recovery/bass_keys_records.md) · [FM timelines](../recovery/fm_takes.md) · [Verify FM links](../recovery/fm_slots.md) · [Kick, Beats and Monotribes](../recovery/instrument_records.md) · [Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

### Preview limits

The [package checks](../workstation/distribution.md) use synthetic MIDI. [Physical ports](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [clean installation and signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) remain open. Windows and Linux packages lack publisher signatures. macOS uses ad hoc signing without Developer ID or notarization. Keep system protections enabled. Use Studio Web if installation is blocked.
