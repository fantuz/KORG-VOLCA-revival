# Live MIDI on Windows, macOS and Linux

**[Stable Web](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Stable offline edition](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v1.4.0)**

### Choose a desktop preview

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.4.0-beta.1/Volca-Revival-Studio-1.4.0-beta.1-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.4.0-beta.1/Volca-Revival-Studio-1.4.0-beta.1-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.4.0-beta.1/Volca-Revival-Studio-1.4.0-beta.1-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.4.0-beta.1/Volca-Revival-Studio-1.4.0-beta.1-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.4.0-beta.1/volca-revival-studio_1.4.0-beta.1_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.4.0-beta.1/Volca-Revival-Studio-1.4.0-beta.1-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.4.0-beta.1/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.4.0-beta.1/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### What to try

Choose **MIDI** to [play a keyboard or OpenTheremin Bridge](../workstation/live.md), preview [seven note-routing profiles](../workstation/devices.md) or try the shorter [Live scheduling lead](../workstation/latency.md). Studio uses the same editor on every platform.

Desktop Preview 1 keeps the transport timer running when switching windows, asks before discarding unsaved work and requests a MIDI disconnect across sleep and resume. Save your set before sleeping and check the receiver before reconnecting.

### Preview limits

The [package checks](../workstation/distribution.md) run on disposable build machines with synthetic MIDI. [Physical ports](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [clean installation and signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) remain open. Windows and Linux packages lack publisher signatures. macOS uses ad hoc signing without Developer ID or notarization. Keep your system protections enabled. Use Studio Web if installation is blocked.
