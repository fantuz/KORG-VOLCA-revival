# Rehearse a set, merge controller takes and compare backups on desktop

**[Studio Web](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Stable offline edition](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.6.0)**

### Choose a desktop preview

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.6.0-beta.1/Volca-Revival-Studio-2.6.0-beta.1-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.6.0-beta.1/Volca-Revival-Studio-2.6.0-beta.1-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.6.0-beta.1/Volca-Revival-Studio-2.6.0-beta.1-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.6.0-beta.1/Volca-Revival-Studio-2.6.0-beta.1-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.6.0-beta.1/volca-revival-studio_2.6.0-beta.1_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.6.0-beta.1/Volca-Revival-Studio-2.6.0-beta.1-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.6.0-beta.1/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.6.0-beta.1/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### Try Studio 2.6

| Feature | Start here |
| --- | --- |
| [Rehearse MIDI routes](../workstation/routing_checks.md) | Open the [Evening set](https://fantuz.github.io/KORG-VOLCA-revival/#evening) and choose **Set lists → Check routing**. Try two parts on the same cable and channel. Review conflicts and held controllers across songs without connecting a port. |
| [Merge an automation range](../workstation/automation.md#merge-a-range-of-two-takes) | In **MIDI → Automation**, try the [controller study](https://fantuz.github.io/KORG-VOLCA-revival/Controller-study.mid). Compare takes, edit B and choose **Merge a range**. Listen to the second beat from B with A on either side. Keep the result in one undoable edit. |
| [Check dense rolls](../workstation/timing_compare.md#dense-roll-timing) | In **MIDI → Timing → Compare saved timing**, open the [Intel Mac sample](https://fantuz.github.io/KORG-VOLCA-revival/Studio-2.5-rolls.json) in A. Inspect pair 3 Live at step 48, compare with isolated probes and export the roll CSV. |
| [Compare two backups](../recovery/archive_compare.md) | In **Librarian → Backups**, [inspect](../recovery/inspection.md) or compare two copies independently. Check song, virtual set and private records before restoring. Save a counts-only summary and keep the [private history](../recovery/archive_history.md) separately. |
| [Monotribe SYNC](../recovery/tribe_sync.md) | In **Librarian → Inventory**, open the worksheet and **Try example**. Check both directions and save your own observations separately from [A and B records](../recovery/record_compare.md). The worksheet is unencrypted. No hardware clocks are sent. |

### Keep your music

[Back up the project](../recovery/librarian.md) before upgrading. Keep [encrypted files](../recovery/protected.md) and passphrases separately. [Change a passphrase on a copy](../recovery/migration.md). [Local checkpoints](../recovery/crash.md) are unencrypted. [Preview changes](../recovery/restore_previews.md) before applying a restore.

Routing checks leave live settings alone. Recheck the receive channel before arming any send. The [scheduler](../workstation/latency.md) can prepare dense internal rolls earlier, so last-moment edits may wait for a later pass. See [Intel Mac checks](../workstation/intel.md) and [trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).

[Coverage](../recovery/coverage_map.md) · [Bass and Keys](../recovery/bass_keys_records.md) · [FM timelines](../recovery/fm_takes.md) · [Verify FM links](../recovery/fm_slots.md) · [Kick, Beats and Monotribes](../recovery/instrument_records.md) · [Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

### Preview limits

The [package checks](../workstation/distribution.md) use synthetic MIDI. [Physical ports](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [clean installation and signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) remain open. Windows and Linux packages lack publisher signatures. macOS uses ad hoc signing without Developer ID or notarization. Keep system protections enabled. Use Studio Web if installation is blocked.
