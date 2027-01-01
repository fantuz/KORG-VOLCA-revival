# Place Rack tracks in songs and play FM Solo independently

[Open MIDI Rack](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) · [Kick](https://fantuz.github.io/KORG-VOLCA-revival/kick-solo.html) · [NuBass](https://fantuz.github.io/KORG-VOLCA-revival/nubass.html) · [Drum](https://fantuz.github.io/KORG-VOLCA-revival/drum.html) · [Play FM](https://fantuz.github.io/KORG-VOLCA-revival/fm-solo.html) · [Play BEATS](https://fantuz.github.io/KORG-VOLCA-revival/beats.html) · [Play Keys](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) · [Play Bass](https://fantuz.github.io/KORG-VOLCA-revival/bass.html) · [Play MONOTRIBE](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Playing guide](../workstation/guide-2.51.md) · [Handbook](../workstation/README.md)

Play six-operator FM without opening the sequencer. Place a Rack performance on a particular bar, add more parts on another pass and hear each placement through the mixer. Keep all original tracks for recall.

### Choose a download

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51-portable.zip) | Extract and open **studio.html** |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/volca-revival-studio_2.51.0_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.51.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### What to try

| Feature | Try it |
| --- | --- |
| [Song layers](../workstation/guide-2.51.md#place-parts) | Select parts and a start bar, place, recall or move a layer and jump to it from Arrange. |
| [FM Solo](../workstation/guide-2.51.md#play-fm-without-a-project) | Switch routing, play three voices, edit six operators and take the panel full screen. |
| [Kick motion](../workstation/guide-2.51.md#kick-motion) | Place multiple passes, draw a ramp between points and compare pitch against your own dry WAV. |
| [Split Drum input](../workstation/guide-2.51.md#use-split-drum-input) | Map channels 1–6 to six parts. Save split mode in the Rack and check for port conflicts. |
| [DAW export](../workstation/guide-2.51.md#save-and-export) | Keep the song tempo and meter in Studio MIDI exports. Choose Format 1 for separate named parts. |
| [Clock rehearsal](../workstation/guide-2.51.md#check-mac-timing) | Compare 7.5 seconds and 60 seconds on the same output before a show. |
| [Preservation](../recovery/research.md) | Reconcile uncertain Drum records and missing original FM slots in disposable tests. |

Layers share mixer strips with the grid and stay local during live playback. MIDI file export includes them. Keep the original project before upgrading. Earlier versions can reject projects with layers and split-channel setups. The independent voices approximate the hardware. Physical MIDI OUT, pitch calibration and recovery remain unverified.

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

The [combined checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml) include both Mac architectures for this release. The full matrix has four native targets and five additional jobs to check clean installation, upgrades from 2.50, an interrupted test driver, rollback and retry. Synthetic tests exercise native timing, project MIDI, audio rendering and offline recovery. The Windows setup program and portable ZIP are checked separately. These checks do not simulate a power failure during a disk write.

Use Solo sound for native Keys and BEATS synthesis. Use a render lead-in to carry echoes into an export. A live seek still starts fresh. Grid edits can simplify a row. Continuous bend trajectories are omitted. Keep an original take for comparison.

Keep the scene take as well as the Live project. A take preserves landed jumps and final patterns. It omits the live tempo history and timing of overdub edits. In a [local rehearsal](../monotribe/scenes.md), one heavily loaded replay missed three of 32 simulated MIDI attacks and the sampler missed audio. A repeat completed 128 turns. Rehearse on the intended system before a show.

Save your project and original simulator set before upgrading. Earlier readers can reject the new project fields. Use a separate grid-only export from Live for older clients. MIDI note output uses whole semitones. Check the instrument mapping before arming CC output.

The Windows packages lack publisher signatures. Mac builds use ad hoc signing without Developer ID or notarization. Keep system protections enabled. Read the [platform guide](../workstation/distribution.md#browser-support-and-upgrades). [Hardware MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) remain unverified. No instrument firmware is included.
