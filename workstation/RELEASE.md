# Play a single instrument or rehearse several sets

**[Studio 2.41 guide](guide-2.41.md)** · [VOLCA Bass Solo](https://fantuz.github.io/KORG-VOLCA-revival/bass.html) and [MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) play independently. New Bass patches use a separate format. Existing MONOTRIBE patches open with Warmth at zero.

**[Studio 2.40 guide](../workstation/guide-2.40.md)** · [MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Studio](https://fantuz.github.io/KORG-VOLCA-revival/)

Play an independent monophonic voice, queue up to four sets, prepare the opening and review seven private inventories. MONOTRIBE Live keeps the last known output deadline across device ID changes. Windows recovery checks the source again before copying the application. Both Apple architectures remain on hold. The complete download table below still points to 2.36.

**[Studio 2.39 guide](../workstation/guide-2.39.md)** · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html)

[Results and limits](../workstation/results-2.39.md) · [Rehearsal panel](../workstation/show-2.39.png) · [Temporary Windows, Linux and offline validation builds](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044267756) · [2.39 checksums](../workstation/SHA256SUMS-2.39.txt)

Play a whole set once or twice, pause between bars, check scene changes and save a report. Inspect the old MIDI queue before restarting on the same port. Both Mac builds remain on hold. The download table lists the latest complete release.

See the [2.39 validation download table](../workstation/results-2.39.md#validation-downloads). In the [full show test](../workstation/results-2.39.md#two-passes-of-three-songs) Edge retained every marker but shifted the schedule by 394 ms after a delayed callback. Check timing resets as well as bar order.

**[Studio 2.38 guide](../workstation/guide-2.38.md)** · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Results and limits](../workstation/results-2.38.md) · [Rehearsal example](../workstation/rehearsal-2.38.png)

The [2.38 validation artifacts](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037285248) cover Windows, Linux and the offline web editor.

**[Studio 2.37 guide](../workstation/guide-2.37.md)** · [Measured results](../workstation/results-2.37.md) · [Follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/283) · [Roadmap to 2.40](../workstation/roadmap-2.40.md)

**[Compare three or more clips](../workstation/guide-2.31.md)** · **[Warm up Play](../workstation/mac-timing-2.31.md)** · **[Try a scene take](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html#scenes)** · [Scene guide](../workstation/guide-2.28.md) · [Check ACTIVE STEP lights](../workstation/guide-2.29.md) · **[Open Ribbon Relay](https://fantuz.github.io/KORG-VOLCA-revival/#ribbon)** · [Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Studio handbook](../workstation/README.md)

### Choose a download

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.36.0/Volca-Revival-Studio-2.36-portable.zip) | Extract and open **studio.html** |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.36.0/Volca-Revival-Studio-2.36.0-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.36.0/Volca-Revival-Studio-2.36.0-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.36.0/Volca-Revival-Studio-2.36.0-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.36.0/Volca-Revival-Studio-2.36.0-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.36.0/volca-revival-studio_2.36.0_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.36.0/Volca-Revival-Studio-2.36.0-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.36.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.36.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### What to try

| Feature | Try it |
| --- | --- |
| [Show rehearsal](../workstation/guide-2.39.md#try-the-set-list) | Run the list including filtered songs. Save the marker report after the final pass. |
| [MIDI reconnection](../workstation/guide-2.39.md#reconnect-monotribe) | Check held notes and restart manually after the previous queue expires. |
| [Rehearse a restore](../workstation/guide-2.38.md#seven-instruments) | Verify a selective restore, ten rollbacks and a clean retry without changing the workspace. |
| [Incoming clock](../workstation/guide-2.38.md#incoming-clock-loss) | Check pending and queued releases at the last pulse. |
| [Live timing](../workstation/guide-2.37.md#timing-activity) | Check the last opening voice, delayed chords and progress of the audio clock across a stall. |
| [MIDI Stop](../workstation/guide-2.37.md#stopping-monotribe-live) | Review releases at a clock restart and test Stop with positive output trim. |
| [Recording overlaps](../workstation/guide-2.37.md#recording-overlaps) | Select a conflicting save or startup label to inspect its clip on A or B. |
| [File locks](../workstation/guide-2.37.md#windows-file-locks) | Preserve the current installation when a reader returns after exit. |
| [Intel starts](../workstation/guide-2.36.md#starting-a-set) | Compare a fresh Play with Warm up and check how much time remained for the last voice. |
| [Balanced timing](../workstation/guide-2.36.md#scene-changes) | Check early reads on the opening, fourth scene step and busy rolls after a delay. |
| [MONOTRIBE MIDI](../workstation/guide-2.36.md#midi-releases) | Review queued and pending releases when a port disappears. Verify the returning route before restarting. |
| [Recording timeline](../workstation/guide-2.36.md#save-evidence) | Mark record readiness separately from a visible save. Inspect repeated references across cuts. |
| [Windows rollback](../workstation/guide-2.36.md#windows-file-locks) | Keep the failed exit check separate from later access. Compare samples, draft, checkpoint and Project MIDI. |
| [Source research](../recovery/research.md) | Review the new NuBass WAV and Bass component matches and their limits. |
| [Cold starts](../workstation/guide-2.35.md#starting-a-set) | Compare a dense first chord with and without warm-up. Check the time available for the earliest voice. |
| [Scene timing](../workstation/guide-2.35.md#scene-changes) | Change a busy third step. Check how many edits were deferred after an early read. |
| [Reconnect MIDI](../workstation/guide-2.35.md#reconnect-midi) | Verify the returning device, select each route and restart explicitly. |
| [Recording cuts](../workstation/guide-2.35.md#continuous-footage) | Label separate takes before comparing save and power events. |
| [Windows upgrades](../workstation/guide-2.35.md#windows-file-locks) | Compare read access between visits with the installer's own decision. |
| [Dense starts](../workstation/guide-2.34.md#dense-starts) | Try the same Live opening cold and prepared. The level meter now runs alongside playback. |
| [Scene transitions](../workstation/guide-2.34.md#scene-transitions) | Save a Balanced rehearsal with a late chord. Inspect the preceding callbacks even if playback continued. |
| [MIDI releases](../workstation/guide-2.34.md#midi-releases) | On an output without queue cancellation, choose local sound for externally synchronized MONOTRIBE scene replay. |
| [Event order](../workstation/guide-2.34.md#event-order) | Group overlapping clips from one recording. Compare saves and startup choices on each unit separately. |
| [Windows file locks](../workstation/guide-2.34.md#windows-file-locks) | A late release now gets three follow-up reads on the test host. The original refusal stands. |
| [Prepared Live starts](../workstation/guide-2.33.md#try-a-prepared-chord) | Warm up Play. A steady audio clock can shorten the lead for a dense first chord from 44 to 36 ms. |
| [Balanced playback](../workstation/guide-2.33.md#watch-balanced-after-a-stall) | Check how one extra step can protect a phrase after a delay and where a long stall still shifts playback. |
| [Overdub sync](../workstation/guide-2.33.md#check-an-overdub) | Read the output offset, tempo and queued gaps covered after Stop. Inspect the remaining limits on incoming sync. |
| [MONOTRIBE evidence](../workstation/guide-2.33.md#compare-two-monotribes) | Mark a save in progress and review conflicting save and startup observations on each unit separately. |
| [Windows diagnostics](../workstation/guide-2.33.md#windows-upgrade-checks) | Compare counts before, during and after denied reads. Later access leaves the two-second refusal intact. |
| [Recording timeline](../workstation/guide-2.31.md) | In Librarian, choose Inventory → Monotribe SYNC → Recording timeline → Try three clips. Compare up to 16 worksheets without filling unknown observations. |
| [Warm up Play](../workstation/mac-timing-2.31.md) | Under Timing & activity, prepare the audio output before playing. Release audio to cancel preparation. This is optional. |
| [Compare two clips](../workstation/guide-2.30.md) | In Librarian, open Inventory → Monotribe SYNC and choose Compare two clips. Check Hat on A3. Both recordings retain their original notes. |
| [Check active parts](../workstation/guide-2.29.md) | Compare existing MONOTRIBE panel observations with two sets of part notes. Keep ambiguous steps unknown. |
| [Replay during a stall](../monotribe/scenes.md) | Replay a saved performance across longer pauses. Internal replay can schedule up to 2.25 seconds ahead. Check guarded releases and the limits on ports without cancellation. |
| [Record scene changes](../monotribe/scenes.md) | Choose Try scene take and Replay take. Record actual slot changes under the internal or incoming MIDI clock while preserving the original order. |
| [Recover a take](../recovery/monotribe_scenes.md) | Compare the saved route and sequencer events. Extract the full source set to a new file. |
| [Mac timing](../workstation/mac-timing-2.30.md) | Check dense Balanced passages and inspect time spent preparing voices and reading the meter. |
| [Live original](../recovery/monotribe_original.md) | Load Ribbon Relay. Stop playback, choose Monotribes → Live original and hear the saved sounds. Export a WAV or recover the full Live set. |
| [Scene launch](../monotribe/scenes.md) | In Live, queue a chain slot on the next eight-step turn or pattern boundary. Follow internal or external clock. |
| [Measure jitter](../monotribe/calibration.md#measure-input-jitter) | Compare incoming notes against a shared clock and separate event timing from browser delivery delay. |
| [MONOTRIBE Live](../monotribe/studio.md) | Open the companion, keep Flux, drum and motion data, then reopen a Studio save in Live. |
| [Input and output timing](../monotribe/calibration.md) | Review an aligned measurement and manage separate corrections for each connected input and output. |
| [Continuous overdubs](../monotribe/overdub.md) | Play through a change while the backing renders. [Rehearsal checks](../monotribe/rehearsal.md) cover external clock loss and Continue. |
| [Preservation](../recovery/monotribe_motion.md) | Compare the underlying volume pads and controller points as well as the audible turn. |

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

The [release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio.yml) defaults to Windows and Linux checks. A complete release requires explicitly enabling both Mac architectures. The full matrix has four native targets and five additional jobs to check clean installation, upgrades from 2.36, an interrupted test driver, rollback and retry. Synthetic tests exercise native timing, project MIDI, audio rendering and offline recovery. The Windows setup program and portable ZIP are checked separately. These checks do not simulate a power failure during a disk write.

Keep the scene take as well as the Live project. A take preserves landed jumps and final patterns. It omits the live tempo history and timing of overdub edits. In a [local rehearsal](../monotribe/scenes.md), one heavily loaded replay missed three of 32 simulated MIDI attacks and the sampler missed audio. A repeat completed 128 turns. Rehearse on the intended system before a show.

Save your project and original simulator set before upgrading. Earlier readers can reject the new project fields. Use a separate grid-only export from Live for older clients. Studio audio uses its own patches. MIDI note output uses whole semitones. Check the instrument mapping before arming CC output.

The Windows packages lack publisher signatures. Mac builds use ad hoc signing without Developer ID or notarization. Keep system protections enabled. Read the [platform guide](../workstation/distribution.md#browser-support-and-upgrades). [Hardware MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) remain unverified. No instrument firmware is included.
