# Make sample kits and patches on Windows, macOS and Linux

**[Studio Web](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Stable offline edition](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v1.7.0)**

### Choose a desktop preview

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.7.0-beta.1/Volca-Revival-Studio-1.7.0-beta.1-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.7.0-beta.1/Volca-Revival-Studio-1.7.0-beta.1-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.7.0-beta.1/Volca-Revival-Studio-1.7.0-beta.1-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.7.0-beta.1/Volca-Revival-Studio-1.7.0-beta.1-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.7.0-beta.1/volca-revival-studio_1.7.0-beta.1_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.7.0-beta.1/Volca-Revival-Studio-1.7.0-beta.1-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.7.0-beta.1/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.7.0-beta.1/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### What to try

Choose **Try Prism Circuit** in the footer. Open [Sample kit](../workstation/samples.md) to audition or replace the three example clips. Select VCO 1, VCO 2 or Keys Chords and choose [Edit patch](../workstation/synth.md) to explore modulation or four-operator FM. Applied patches and clips need Studio 1.7. Review embedded audio before sharing.

[Play Prism Circuit](https://fantuz.github.io/KORG-VOLCA-revival/#prism) · [Listen to the WAV](https://fantuz.github.io/KORG-VOLCA-revival/Prism-Circuit.wav) · [Project MIDI](https://fantuz.github.io/KORG-VOLCA-revival/Prism-Circuit.mid) · [Download the kit](https://fantuz.github.io/KORG-VOLCA-revival/Prism-Circuit.kit.json)

Compare the web editor and desktop app with [Reference and Dense](../workstation/benchmark.md) under **MIDI → Timing**. A temporary increase in the scheduling window helps with repeated stalls. The [timing guide](../workstation/latency.md) describes the trade-off for live edits.

Desktop Preview 1 keeps the transport timer running when switching windows, asks before discarding unsaved work and requests a MIDI disconnect across sleep and resume. Save your set before sleeping and check the receiver before reconnecting.

### Preview limits

The [package checks](../workstation/distribution.md) use synthetic MIDI. [Physical ports](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [clean installation and signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) remain open. Windows and Linux packages lack publisher signatures. macOS uses ad hoc signing without Developer ID or notarization. Keep system protections enabled. Use Studio Web if installation is blocked.
