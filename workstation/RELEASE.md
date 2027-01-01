# Multitrack Rack recording, Kick motion and new Solo instruments

[Open MIDI Rack](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) · [Kick](https://fantuz.github.io/KORG-VOLCA-revival/kick-solo.html) · [NuBass](https://fantuz.github.io/KORG-VOLCA-revival/nubass.html) · [Drum](https://fantuz.github.io/KORG-VOLCA-revival/drum.html) · [Play FM](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo) · [Play BEATS](https://fantuz.github.io/KORG-VOLCA-revival/beats.html) · [Play Keys](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) · [Play Bass](https://fantuz.github.io/KORG-VOLCA-revival/bass.html) · [Play MONOTRIBE](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Playing guide](../workstation/guide-2.50.md) · [Handbook](../workstation/README.md)

Record up to nine parts together. Listen back against your arrangement, edit the Kick automation, and save a complete take or individual tracks. Try the new independent instruments and compare MIDI OUT observations from two sessions.

### Choose a download

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.50.0/Volca-Revival-Studio-2.50-portable.zip) | Extract and open **studio.html** |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.50.0/Volca-Revival-Studio-2.50.0-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.50.0/Volca-Revival-Studio-2.50.0-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.50.0/Volca-Revival-Studio-2.50.0-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.50.0/Volca-Revival-Studio-2.50.0-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.50.0/volca-revival-studio_2.50.0_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.50.0/Volca-Revival-Studio-2.50.0-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.50.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.50.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### What to try

| Feature | Try it |
| --- | --- |
| [Record the Rack](../workstation/guide-2.50.md#record-the-rack) | Check the strips, press Record and play. Save all tracks or select one for WAV, MIDI or take export. |
| [Kick motion](../workstation/guide-2.50.md#place-kick) | Keep the full performance, edit timed points and replace one Kick row with the first destination bar. |
| [Instruments](../workstation/guide-2.50.md#start-with-one-sound) | Play NuBass and Drum, try the shorter MONOTRIBE ribbon or open Kick without the sequencer. |
| [Compare reports](../workstation/guide-2.50.md#compare-hardware-observations) | Observe two passes and inspect changed CC ranges, transport and note evidence locally. |
| [Scene rehearsals](../workstation/guide-2.50.md#rehearse-a-scene) | Choose an arrangement bar with a tempo change. Hear the inherited meter before committing. |
| [Tests and limits](../workstation/results-2.50.md) | Check synthetic MIDI, audio output, recovery and upgrade coverage. |
| [Preservation](../recovery/research.md) | Distinguish observed MIDI behaviour from independent file evidence. |

The Rack holds one working take. Store it and save the project before closing. Only placed Kick plays automatically on the song timeline. The remaining strips replay from the Rack. The instruments are original approximations. No physical OUT kit, pitch match or recovery was verified.

### Verification and limits

<details>
<summary>Preservation and performance guides for this release</summary>

| Area | Guides |
| --- | --- |
| Backup and restore | [Backups](../recovery/librarian.md) · [Coverage](../recovery/coverage_map.md) · [Preview](../recovery/restore_previews.md) · [Checkpoints](../recovery/crash.md) · [Encryption](../recovery/protected.md) · [Passphrase changes](../recovery/migration.md) · [Inspection](../recovery/inspection.md) · [History](../recovery/archive_history.md) · [Archive comparison](../recovery/archive_compare.md) |
| Instrument records | [FM voices](../recovery/fm_slots.md) · [FM timelines](../recovery/fm_takes.md) · [Performance notes](../recovery/instrument_records.md) · [Bass and Keys](../recovery/bass_keys_records.md) · [Compare records](../recovery/record_compare.md) · [Paired sync](../recovery/tribe_sync.md) · [Board identity](../recovery/board_records.md) · [Service history](../recovery/service_history.md) · [Reconciliation](../recovery/record_reconciliation.md) · [Review](../recovery/coverage_review.md) · [Acquisitions](../recovery/acquisitions.md) |
| Playback and MIDI | [Automation](../workstation/automation.md) · [Routing](../workstation/routing_checks.md) · [Reconnection](../workstation/reconnect.md) · [Audio recovery](../workstation/audio-recovery.md) · [Live edits](../workstation/live-edits.md) · [Late notes](../workstation/late-additions.md) · [Live start](../workstation/live-start.md) |
| Timing | [Intel](../workstation/intel.md) · [Timing comparisons](../workstation/timing_compare.md) · [First signal](../workstation/first-audio.md) · [Stalls](../workstation/stalls-2.9.md) · [Startup](../workstation/startup.md) · [Long rehearsals](../workstation/long-rehearsal.md) · [Clock stability](../workstation/clock-stability.md) |
| Other experiments | [Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html) |

</details>

The [combined checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml) include both Mac architectures for this release. The full matrix has four native targets and five additional jobs to check clean installation, upgrades from 2.49, an interrupted test driver, rollback and retry. Synthetic tests exercise native timing, project MIDI, audio rendering and offline recovery. The Windows setup program and portable ZIP are checked separately. These checks do not simulate a power failure during a disk write.

Use Solo sound for native Keys and BEATS synthesis. Use a render lead-in to carry echoes into an export. A live seek still starts fresh. Grid edits can simplify a row. Continuous bend trajectories are omitted. Keep an original take for comparison.

Keep the scene take as well as the Live project. A take preserves landed jumps and final patterns. It omits the live tempo history and timing of overdub edits. In a [local rehearsal](../monotribe/scenes.md), one heavily loaded replay missed three of 32 simulated MIDI attacks and the sampler missed audio. A repeat completed 128 turns. Rehearse on the intended system before a show.

Save your project and original simulator set before upgrading. Earlier readers can reject the new project fields. Use a separate grid-only export from Live for older clients. MIDI note output uses whole semitones. Check the instrument mapping before arming CC output.

The Windows packages lack publisher signatures. Mac builds use ad hoc signing without Developer ID or notarization. Keep system protections enabled. Read the [platform guide](../workstation/distribution.md#browser-support-and-upgrades). [Hardware MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) remain unverified. No instrument firmware is included.
