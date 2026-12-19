# Upgrade in place and measure the first note

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Installation and rollback](../workstation/distribution.md#browser-support-and-upgrades)**

### Choose a download

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.9.0/Volca-Revival-Studio-2.9-portable.zip) | Extract and open **studio.html** |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.9.0/Volca-Revival-Studio-2.9.0-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.9.0/Volca-Revival-Studio-2.9.0-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.9.0/Volca-Revival-Studio-2.9.0-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.9.0/Volca-Revival-Studio-2.9.0-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.9.0/volca-revival-studio_2.9.0_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.9.0/Volca-Revival-Studio-2.9.0-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.9.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.9.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

One stable release covers the browser, Windows, Linux and both Mac architectures. The desktop packages lack publisher signatures. macOS builds use ad hoc signing without Developer ID or notarization. Keep system protections enabled. The offline browser ZIP includes Studio and four companion tools.

### Try Studio 2.9

| Feature | Try it in Studio |
| --- | --- |
| [Upgrade from 2.8](../desktop/install_check.md) | Save a copy of the project, set and recordings. Check the draft, checkpoint and Project MIDI after updating. |
| [First audio](../workstation/first-audio.md) | Start **Record set** while stopped and check the first signal beside the saved take. In **MIDI → Timing**, compare the estimate with the notification time. |
| [Review starts](../workstation/timing_compare.md#first-attack-and-timer-gaps) | Choose **Longest wait to first audio**. The starts CSV keeps every take, including records without a clock reading. |
| [Sustained playback](../workstation/stalls-2.9.md) | Inspect a dense Balanced roll after repeated scheduling delays. Check late voice setups separately from detected notes. |
| [Bass and Keys](../recovery/service_history.md) | Check the order of incomplete service records without assuming what happened between observations. |

Balanced moves 93 ms of its initial wait into setup on a busy local first step. The nominal cold budget stays at 435 ms. If audio has already warmed up, the first start can take up to 93 ms longer. Live, Stage, sparse starts and connected MIDI retain their usual settings. [How it works](../workstation/latency.md#balanced-starts-in-studio-28)

### Synthetic checks

The [release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio.yml) checks the offline bundle on four native runners, launches the packaged apps and exercises synthetic MIDI routes, a mixed-meter song, Project MIDI recall, stereo rendering, backup verification and rollback. Four separate hosts check clean installation and removal, then update pinned 2.8 copies and reopen the earlier projects on the same disposable profiles. The [browser suite](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio-web.yml) tests standalone Studio and Pages. [Historical browser results](../workstation/history-2.7.md) cover 21 previously published ZIPs.

These checks cover software operation. They leave [hardware MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/11), [publisher signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) and [physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) open. No firmware updater is included.

### Keep your music

[Back up the project](../recovery/librarian.md) before upgrading. Keep [encrypted files](../recovery/protected.md) and passphrases separately. [Change a passphrase on a copy](../recovery/migration.md). [Local checkpoints](../recovery/crash.md) are unencrypted. [Preview changes](../recovery/restore_previews.md) before applying a restore.

Routing checks leave live settings alone. Recheck the receive channel before arming any send. The [scheduler](../workstation/latency.md) can prepare dense internal rolls earlier, so last-moment edits may wait for a later pass. See [Intel Mac checks](../workstation/intel.md) and [trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).

[Routing checks](../workstation/routing_checks.md) · [Controller lanes](../workstation/automation.md) · [Monotribe SYNC](../recovery/tribe_sync.md) · [Intel Mac roll example](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.8/Repeat-2.7-vs-2.8.json)

[Archive comparison](../recovery/archive_compare.md) · [Coverage](../recovery/coverage_map.md) · [Bass and Keys](../recovery/bass_keys_records.md) · [FM timelines](../recovery/fm_takes.md) · [Verify FM links](../recovery/fm_slots.md) · [Kick, Beats and Monotribes](../recovery/instrument_records.md) · [Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

[Inspect a file](../recovery/inspection.md) · [Verify archive history](../recovery/archive_history.md) · [Compare instrument records](../recovery/record_compare.md)
