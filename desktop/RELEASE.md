# Rehearse a full set and test sustained timing on desktop

**[Studio Web](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Stable offline edition](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.1.0)**

### Choose a desktop preview

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.1.0-beta.1/Volca-Revival-Studio-2.1.0-beta.1-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.1.0-beta.1/Volca-Revival-Studio-2.1.0-beta.1-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.1.0-beta.1/Volca-Revival-Studio-2.1.0-beta.1-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.1.0-beta.1/Volca-Revival-Studio-2.1.0-beta.1-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.1.0-beta.1/volca-revival-studio_2.1.0-beta.1_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.1.0-beta.1/Volca-Revival-Studio-2.1.0-beta.1-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.1.0-beta.1/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.1.0-beta.1/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### Rehearse and recover

1. Stop playback. In **Librarian → Backups → Crash recovery**, save a checkpoint and wait for verification. [Review either of two recent copies](../recovery/crash.md) after reopening the same profile. The interruption test uses disposable music.
2. In **FM bank → Performance takes**, choose **Timelines**. [Compare step masks and CC41 values](../recovery/fm_takes.md). The controller chart follows event order. Exact timestamps remain unknown.
3. In **Inventory**, select Kick, Beats, Monotribe A or Monotribe B. Select a saved position or Live and [add instrument details](../recovery/instrument_records.md). Keep the two units’ link roles and working edits separate.

### Playback under load

Choose **MIDI → Timing → Sustained** for four bars of generated music. [Compare Live and Balanced](../workstation/load.md) with recurring timer gaps. Studio may queue steps up to 208 ms ahead after repeated delays. Edits can take longer to reach scheduled notes. [Mac timing investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/57)

[Preview changes](../recovery/restore_previews.md) · [Check slot coverage](../recovery/coverage_map.md) · [Verify FM sound links](../recovery/fm_slots.md) · [Compare Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

### Keep your music

[Export an archive and a separate digest](../recovery/librarian.md) before upgrading. Local checkpoints are optional and unencrypted, and clearing storage can erase both. Studio 2.0 cannot open private records or backups containing the new instrument observations. Keep earlier copies and the original recordings.

### Preview limits

The [package checks](../workstation/distribution.md) use synthetic MIDI. [Physical ports](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [clean installation and signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) remain open. Windows and Linux packages lack publisher signatures. macOS uses ad hoc signing without Developer ID or notarization. Keep system protections enabled. Use Studio Web if installation is blocked.
