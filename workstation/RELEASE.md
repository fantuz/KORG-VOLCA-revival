# Trace missed beats, inspect recording delays and recover across drives

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Installation and rollback](../workstation/distribution.md#browser-support-and-upgrades)**

### Choose a download

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.25.0/Volca-Revival-Studio-2.25-portable.zip) | Extract and open **studio.html** |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.25.0/Volca-Revival-Studio-2.25.0-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.25.0/Volca-Revival-Studio-2.25.0-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.25.0/Volca-Revival-Studio-2.25.0-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.25.0/Volca-Revival-Studio-2.25.0-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.25.0/volca-revival-studio_2.25.0_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.25.0/Volca-Revival-Studio-2.25.0-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.25.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.25.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

One stable release covers the browser, Windows, Linux and both Mac architectures. The desktop packages lack publisher signatures. macOS builds use ad hoc signing without Developer ID or notarization. Keep system protections enabled. The offline browser ZIP includes Studio and four companion tools.

### Try Studio 2.25

| Feature | Try it in Studio |
| --- | --- |
| [Scheduling stalls](../workstation/long-rehearsal.md) | Review a delayed beat alongside the sustained clock warnings. |
| [Recording waits](../workstation/live-start.md#cold-record-checks-in-225) | Separate repeated clock readings from long gaps between checks. |
| [Intel timing](../workstation/phase-recovery.md) | Compare setup time against both opening leads. Keep incomplete measurements separate. |
| [Windows recovery](../desktop/install_check.md#review-an-interrupted-restore-across-drives) | Inspect an interrupted copy and retry in a fresh destination on another drive. |
| [Bass and Keys](../recovery/coverage-2.25.md) | Compare both ends of a declared range of reviews. |
| [Early clock checks](../workstation/long-rehearsal.md) | Compare the beginning and end of a one-minute rehearsal. Finish it before preparing a take. |
| [Record startup](../workstation/live-start.md) | After a take, open MIDI → Timing → Prepare recording to see when the clock first moved and how long it took to reach the start threshold. |
| [Intel alignment](../workstation/phase-recovery.md) | Compare the scheduled audio with recorded samples before attributing a shifted marker to the scheduler. |
| [Recover a partial copy](../desktop/install_check.md) | Verify the application and project first. Retry in an empty location and preserve the previous attempt. |
| [Overlapping registers](../recovery/range_sources.md) | Find missing or competing reviews across independent lists for Bass and Keys. |
| [Prepare a take](../workstation/live-start.md#prepare-recording-in-223) | Open MIDI → Timing → Prepare recording. Load the WAV writer in silence before pressing Record set. |
| [Clock snapshots](../workstation/long-rehearsal.md) | Save progress before the minute ends. Check for a sustained slowdown after bar 20. |
| [Restart diagnostics](../workstation/phase-recovery.md) | Inspect the step and the time added to the original schedule when dense playback restarts. |
| [Independent recovery](../desktop/install_check.md) | Verify a separate Windows application, profile and project before replacement. Recover only into an empty location. |
| [Retained histories](../recovery/range_sources.md) | Compare more than two saved Bass and Keys histories, including missing and returning withdrawals. |
| [Restart after cancellation](../workstation/long-rehearsal.md) | Cancel a timing rehearsal on Mac, then try again. Stop the retry during the wait or let the new clock start. |
| [Cold Record](../workstation/live-start.md) | Press Record set from a stopped internal clock. Studio loads its writer while preparing audio. |
| [Dense rolls](../workstation/phase-recovery.md) | Use Live with dense openings or busy chords after a roll. An already prepared step can defer an edit to the next loop. |
| [Windows upgrade](../desktop/install_check.md) | Identify a blocked file by role. Preserve the earlier installation and backup if replacement stops. |
| [Board corrections](../recovery/range_sources.md) | Compare private Bass or Keys histories for missing or conflicting revisions before counting any independent reads. |
| [Mid-song clock](../workstation/long-rehearsal.md) | Compare elapsed time with audio progress. Check whether an accumulated delay clears later in the rehearsal. |
| [Opening evidence](../workstation/live-start.md) | Record a take and compare a measured attack with a recording that starts on an active frame. |
| [Changing scenes](../workstation/edit-feedback.md) | Replace a queued scene and pause across a meter change. Check the committed downbeat after resuming. |
| [Windows locks](../desktop/install_check.md) | Check which file a reader held during rollback and why a later read still leaves the first check failed. |
| [Conflicting histories](../recovery/range_sources.md) | Inspect the exact conflicting ranges and check how board identity affects agreement. |
| [Opening note](../workstation/sparse-opening.md) | Check what happens when the first attack and an automatic restart share an audio clock reading. |
| [Scene launches](../workstation/edit-feedback.md) | Replace a queued scene. Check which bar will play your request. |
| [Restart rehearsal](../workstation/long-rehearsal.md) | Cancel, start again and compare clock progress through the middle bars. |
| [Opening chords](../workstation/chord-preparation.md) | Start a dense Live pattern from cold. Preview a note and repeat. Compare the whole chord and first attack. |
| [Clock progress](../workstation/long-rehearsal.md) | Find the slowest four bars between the opening and closing windows and save the clock readings. |
| [Probe spacing](../workstation/probe-spacing.md) | Learn why the recording can contain signal even when the second onset goes uncounted. |
| [Deferred steps](../workstation/edit-feedback.md) | Check the interval between the last step read and the edit, including a loop or scene return. |
| [Windows exits](../desktop/install_check.md) | Compare app close, driver completion and file availability. A continuing lock keeps the original failure visible. |
| [Bass and Keys ranges](../recovery/range_sources.md) | Identify intervals without a comparable earlier entry. Distinguish those gaps from conflicting declarations. |
| [Play after preview](../workstation/warm-start.md) | Play a dense local passage after a preview. Live skips 20 ms of extra lead on a running clock. |
| [Timing under load](../workstation/warm-start.md#when-a-step-runs-late) | Compare early probe readings with the recording and review busy steps after a long pause. |
| [Deferred edits](../workstation/edit-feedback.md) | Follow an edit to its next scheduler read, or see why it stopped waiting. |
| [Busy Windows files](../desktop/install_check.md) | Give short sharing violations time to clear. Setup still stops if the file stays locked. |
| [Bass and Keys sessions](../recovery/collections_review.md) | Look for reused evidence across multiple service records. |
| [Live first chord](../workstation/live-start.md) | Give a dense local first step on a new clock 44 ms to prepare within the original cold-start budget. |
| [Live edit history](../workstation/edit-feedback.md#review-a-busy-passage) | Open Live edits below the grid and filter for changes deferred during a busy passage. |
| [Repeated wake cycles](../workstation/midi-wake.md) | Check returning devices and the clock direction on each wake. Reapply the route before starting playback. |
| [Windows Setup diagnostics](../desktop/install_check.md) | Identify the affected file and see whether Windows reported sharing or access trouble. |
| [Capture history](../recovery/acquisitions.md) | Check whether two Bass or Keys reports trace back to the same acquisition. |
| [Live edit feedback](../workstation/edit-feedback.md) | See when a step is queued and when a change has to wait. |
| [Interrupted rehearsal](../workstation/partial-clock.md) | Compare audio time to elapsed time and save the clock readings even after cancellation or timeout. |
| [MIDI after sleep](../workstation/midi-wake.md) | Refresh the ports after wake and confirm the route before restarting. |
| [Windows setup](../desktop/install_check.md) | Close the running copy before updating. Setup checks for an occupied installation. |
| [Compare reported bytes](../recovery/byte_comparison.md) | Distinguish agreement on memory ranges from agreement on their reported contents. |
| [Audio buffers](../workstation/output-check.md) | Compare the clock twice per buffer before a performance. Apply a request only after stopping and disconnecting MIDI. |
| [Queued edits](../workstation/queued-phrases.md) | Change a Keys chord, a Kick roll or a Beats stutter while a local pattern plays. |
| [Interrupted routing](../workstation/reconnect.md) | Cancel an opening attempt or review the ports again after a device changes. |
| [Readback comparison](../recovery/coverage_compare.md) | Compare two declarations of Bass or Keys memory coverage even when their totals agree. |
| [Late additions](../workstation/late-additions.md) | Add a step before its beat during local playback. Studio can now reach a step it already prepared. |
| [Reconnect devices](../workstation/reconnect.md) | After a cable change, review the previous input and outputs before applying the route. |
| [Mac clocks](../workstation/clock-stability.md) | Compare elapsed and audio time under load. Live and Balanced can prepare busy local steps earlier during sustained clock drift. |
| [Readback coverage](../recovery/coverage_review.md) | Look for gaps hidden by duplicate ranges in Bass and Keys service reports. |
| [Live edits](../workstation/live-edits.md) | Switch off a step before the beat. Notes already sounding and MIDI already sent are left alone. |
| [Audio recovery](../workstation/audio-recovery.md) | After sleep or an interruption, save any partial WAV and choose **Restore audio**. Check MIDI and start again manually. |
| [Mac timing](../workstation/long-rehearsal.md) | Compare elapsed audio time with the time on the host during rehearsal. Check for missed notes separately. |
| [Bass and Keys](../recovery/record_reconciliation.md) | Check that service reports, memory records and starts refer to the same board before drawing conclusions. |
| [Cold starts](../workstation/startup.md) | Press **Play** with local audio in Balanced. Studio can start sooner when the audio clock settles. |
| [Long rehearsal](../workstation/long-rehearsal.md) | In **MIDI → Timing**, play a continuous minute of generated music. Inspect each section for missed attacks and late voice setup. |
| [Upgrade and rollback](../desktop/install_check.md) | Save a project, a set and any takes in 2.23. Check the draft and checkpoint after upgrading. Keep the old files until you have verified the new copy. |
| [First audio](../workstation/first-audio.md) | Compare the first signal with its notification. [Review starts](../workstation/timing_compare.md#first-attack-and-timer-gaps) to separate the mixer, clock and recorder waits. |
| [Sustained playback](../workstation/stalls-2.9.md) | Check repeated stalls separately from first-note delay. |
| [Bass and Keys](../recovery/board_records.md) | Compare board identities and declared memory sizes before relying on a [service history](../recovery/service_history.md). |

A steady clock can shorten the first wait for local Balanced playback. Dense chords keep 128 ms of setup time. Live, Stage and external MIDI keep their existing startup rules. See [playback timing](../workstation/latency.md).

### Synthetic checks

The [release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio.yml) checks the offline bundle on four native runners, launches the packaged apps and exercises synthetic MIDI routes, a mixed-meter song, Project MIDI recall, stereo rendering, backup verification and rollback. Five separate jobs check clean installation and removal, then upgrade pinned 2.23 copies. Windows setup and portable packages each have their own installation job. After the first close a test process exits early. The checks restore a verified copy of the old profile, reopen it with 2.23 and try the upgrade again. Power cuts and interrupted installer writes remain untested. The [browser suite](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio-web.yml) tests standalone Studio and Pages. [Historical browser results](../workstation/history-2.7.md) cover 21 previously published ZIPs.

These checks cover software operation. They leave [hardware MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/11), [publisher signing](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) and [physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) open. No firmware updater is included.

### Keep your music

[Back up the project](../recovery/librarian.md) before upgrading. Keep [encrypted files](../recovery/protected.md) and passphrases separately. [Change a passphrase on a copy](../recovery/migration.md). [Local checkpoints](../recovery/crash.md) are unencrypted. [Preview changes](../recovery/restore_previews.md) before applying a restore.

Routing checks leave live settings alone. Recheck the receive channel before arming any send. The [scheduler](../workstation/latency.md) can prepare dense internal rolls earlier, so last-moment edits may wait for a later pass. See [Intel Mac checks](../workstation/intel.md) and [trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).

[Routing checks](../workstation/routing_checks.md) · [Controller lanes](../workstation/automation.md) · [Monotribe SYNC](../recovery/tribe_sync.md) · [Intel Mac roll example](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.8/Repeat-2.7-vs-2.8.json)

[Archive comparison](../recovery/archive_compare.md) · [Coverage](../recovery/coverage_map.md) · [Bass and Keys](../recovery/bass_keys_records.md) · [FM timelines](../recovery/fm_takes.md) · [Verify FM links](../recovery/fm_slots.md) · [Kick, Beats and Monotribes](../recovery/instrument_records.md) · [Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

[Inspect a file](../recovery/inspection.md) · [Verify archive history](../recovery/archive_history.md) · [Compare instrument records](../recovery/record_compare.md)
