# Protect dense first notes and verify installed apps

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Installation and rollback](../workstation/distribution.md#browser-support-and-upgrades)**

### Choose a download

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.8.0/Volca-Revival-Studio-2.8-portable.zip) | Extract and open **studio.html** |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.8.0/Volca-Revival-Studio-2.8.0-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.8.0/Volca-Revival-Studio-2.8.0-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.8.0/Volca-Revival-Studio-2.8.0-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.8.0/Volca-Revival-Studio-2.8.0-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.8.0/volca-revival-studio_2.8.0_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.8.0/Volca-Revival-Studio-2.8.0-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.8.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.8.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

One stable release covers the browser, Windows, Linux and both Mac architectures. The desktop packages lack publisher signatures. macOS builds use ad hoc signing without Developer ID or notarization. Keep system protections enabled. The offline browser ZIP includes Studio and four companion tools.

### Try Studio 2.8

| Feature | Try it in Studio |
| --- | --- |
| [First attack](../workstation/timing_compare.md#first-attack-and-timer-gaps) | Load the [Intel Mac study](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.7/Hosted-2.6-vs-2.7.json) in A under **MIDI → Timing → Compare saved timing**. Compare a late first setup with time left after a long callback gap. |
| [Clean installation checks](../desktop/install_check.md) | Choose a package for your system. See which files, launches and removal checks run on a fresh host before a draft can be staged. |
| [Route changes](../workstation/routing_checks.md#export-routing-changes) | Load a saved plan, compare the current layout and save the differences. Device names and port IDs stay private. |
| [Thin several lanes](../workstation/automation.md#thin-several-controller-lanes-together) | In **MIDI → Automation → Thin points**, use **Apply to** to review several curves together and keep the changes with one undo. |
| [FM takes](../recovery/archive_compare.md#compare-fm-takes-by-content) | Compare recorded settings, steps and CC41 events between backups, including renamed or moved performances. |
| [Monotribe SYNC](../recovery/tribe_sync.md#spot-changes-between-cycles) | Review changes between adjacent handoffs in each direction. Missing observations break the comparison. |
| [Bass and Keys](../recovery/cold_starts.md) | Review synthetic evidence for independent cold starts on both controllers. Physical recovery remains unverified. |

Balanced moves 93 ms of its initial wait into setup on a busy local first step. The nominal cold budget stays at 435 ms. If audio has already warmed up, the first start can take up to 93 ms longer. Live, Stage, sparse starts and connected MIDI retain their usual settings. [How it works](../workstation/latency.md#balanced-starts-in-studio-28)

### Synthetic checks

The [release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio.yml) checks the offline bundle on four native runners, launches the packaged apps and exercises synthetic MIDI routes, a mixed-meter song, Project MIDI recall, stereo rendering, backup verification and rollback. Four separate hosts check the finished installations and removal. The [browser suite](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio-web.yml) tests standalone Studio and Pages. [Historical browser results](../workstation/history-2.7.md) cover 21 previously published ZIPs.

These checks cover software operation. They leave [hardware MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/11), [publisher signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) and [physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) open. No firmware updater is included.

### Keep your music

[Back up the project](../recovery/librarian.md) before upgrading. Keep [encrypted files](../recovery/protected.md) and passphrases separately. [Change a passphrase on a copy](../recovery/migration.md). [Local checkpoints](../recovery/crash.md) are unencrypted. [Preview changes](../recovery/restore_previews.md) before applying a restore.

Routing checks leave live settings alone. Recheck the receive channel before arming any send. The [scheduler](../workstation/latency.md) can prepare dense internal rolls earlier, so last-moment edits may wait for a later pass. See [Intel Mac checks](../workstation/intel.md) and [trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).

[Archive comparison](../recovery/archive_compare.md) · [Coverage](../recovery/coverage_map.md) · [Bass and Keys](../recovery/bass_keys_records.md) · [FM timelines](../recovery/fm_takes.md) · [Verify FM links](../recovery/fm_slots.md) · [Kick, Beats and Monotribes](../recovery/instrument_records.md) · [Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

[Inspect a file](../recovery/inspection.md) · [Verify archive history](../recovery/archive_history.md) · [Compare instrument records](../recovery/record_compare.md)
