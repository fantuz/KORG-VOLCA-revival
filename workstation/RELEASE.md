# Compare rehearsals and simplify controller tracks

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Installation and rollback](../workstation/distribution.md#browser-support-and-upgrades)**

### Choose a download

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.7.0/Volca-Revival-Studio-2.7-portable.zip) | Extract and open **studio.html** |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.7.0/Volca-Revival-Studio-2.7.0-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.7.0/Volca-Revival-Studio-2.7.0-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.7.0/Volca-Revival-Studio-2.7.0-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.7.0/Volca-Revival-Studio-2.7.0-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.7.0/volca-revival-studio_2.7.0_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.7.0/Volca-Revival-Studio-2.7.0-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.7.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.7.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

One stable release covers the browser, Windows, Linux and both Mac architectures. The desktop packages lack publisher signatures. macOS builds use ad hoc signing without Developer ID or notarization. Keep system protections enabled. The offline browser ZIP includes Studio and four companion tools.

### Try Studio 2.7

| Feature | Try it in Studio |
| --- | --- |
| [Routing plans](../workstation/routing_checks.md#save-and-compare-a-routing-plan) | Check a set, save its routing plan and compare the same songs with a new layout. The comparison leaves ports and output permissions alone. |
| [Thin controller points](../workstation/automation.md#thin-a-controller-lane) | Choose **MIDI → Automation → Thin points**. Set an error limit, audition the result and keep one undoable edit. Start at zero to remove repeated values. |
| [Matched roll starts](../workstation/timing_compare.md#compare-roll-starts-across-runs) | Open the [Windows study](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.6/Windows-2.5-vs-2.6.json) under **MIDI → Timing → Compare saved timing**. Match the editions in A and choose **Measure → Roll starts**. |
| [Inspect instrument changes](../recovery/archive_compare.md#inspect-changed-instruments) | In **Librarian → Backups**, compare A and B and select an instrument and position. Review observations alongside changes to virtual steps without restoring either file. |
| [Monotribe cycles](../recovery/tribe_sync.md#compare-several-cycles) | In **Librarian → Inventory**, open the SYNC worksheet. Try the example, then add another cycle. Review each direction separately and save the private file. |

### Synthetic checks

The [release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio.yml) checks the offline bundle on four native runners, launches the packaged apps and exercises synthetic MIDI routes, a mixed-meter song, Project MIDI recall, stereo rendering, backup verification and rollback. The [browser suite](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio-web.yml) tests standalone Studio and Pages. [Historical browser results](../workstation/history-2.7.md) cover 21 previously published ZIPs.

These checks cover software operation. They leave [hardware MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/11), [publisher signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) and [physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) open. No firmware updater is included.

### Keep your music

[Back up the project](../recovery/librarian.md) before upgrading. Keep [encrypted files](../recovery/protected.md) and passphrases separately. [Change a passphrase on a copy](../recovery/migration.md). [Local checkpoints](../recovery/crash.md) are unencrypted. [Preview changes](../recovery/restore_previews.md) before applying a restore.

Routing checks leave live settings alone. Recheck the receive channel before arming any send. The [scheduler](../workstation/latency.md) can prepare dense internal rolls earlier, so last-moment edits may wait for a later pass. See [Intel Mac checks](../workstation/intel.md) and [trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).

[Coverage](../recovery/coverage_map.md) · [Bass and Keys](../recovery/bass_keys_records.md) · [FM timelines](../recovery/fm_takes.md) · [Verify FM links](../recovery/fm_slots.md) · [Kick, Beats and Monotribes](../recovery/instrument_records.md) · [Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

[Inspect a file](../recovery/inspection.md) · [Verify archive history](../recovery/archive_history.md) · [Compare instrument records](../recovery/record_compare.md)
