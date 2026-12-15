# Check rollback and preserve FM takes on desktop

**[Studio Web](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Stable offline edition](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.0.0)**

### Choose a desktop preview

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.0.0-beta.1/Volca-Revival-Studio-2.0.0-beta.1-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.0.0-beta.1/Volca-Revival-Studio-2.0.0-beta.1-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.0.0-beta.1/Volca-Revival-Studio-2.0.0-beta.1-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.0.0-beta.1/Volca-Revival-Studio-2.0.0-beta.1-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.0.0-beta.1/volca-revival-studio_2.0.0-beta.1_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.0.0-beta.1/Volca-Revival-Studio-2.0.0-beta.1-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.0.0-beta.1/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.0.0-beta.1/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### What to try

- Stop playback and open [Librarian](../recovery/librarian.md). Compare recorded [FM sequence references](../recovery/fm_slots.md) with voice locations, or check [slot coverage](../recovery/coverage_map.md) for seven instruments.
- In **Backups**, create a copy of your song and virtual set. Keep the file and its digest separately. Run the 13 virtual trials and [preview changes](../recovery/restore_previews.md) before restoring. The five most recent copies stay in the current window until it closes.
- Use [Studio Web](https://fantuz.github.io/KORG-VOLCA-revival/) or the [browser ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.0.0) for comparison. The ZIP also includes the separate [Keys transition experiment](https://fantuz.github.io/KORG-VOLCA-revival/keys.html).

The app keeps the transport timer running when switching windows, asks before closing with unsaved work and requests a MIDI disconnect across sleep and resume. Save songs, set lists, takes and private backups before closing or sleeping.

- **Test rollback** simulates ten interruptions. [Undo restore](../recovery/transaction.md) recovers one earlier workspace in this window. Save later edits first.
- [FM performance takes](../recovery/fm_takes.md) are private observations. Keep the original audio and MIDI files separately.

### Playback under load

Live and Balanced prepare up to 208 ms ahead during [dense passages](../workstation/stall-recovery.md). Changes to queued steps may take longer. [Mac timing investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/57)

### Preview limits

The [package checks](../workstation/distribution.md) use synthetic MIDI. [Physical ports](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [clean installation and signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) remain open. Windows and Linux packages lack publisher signatures. macOS uses ad hoc signing without Developer ID or notarization. Keep system protections enabled. Use Studio Web if installation is blocked.
