# Volca Revival roadmap

The milestones below describe an order of work. Their numbers refer to project milestones, independently of KORG's firmware versions. Dates after the listening preview remain open.

| Milestone | Focus | Evidence we want |
| --- | --- | --- |
| [Listening Preview 01](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/listening-preview-01) · 13 December 2026 | Listen and compare | A four-instrument comparison, a Classic Bass example, two illustrated control cards and reproducible offline notes |
| [0.3 · emulated](firmware/midi.md) | MIDI positioning and sync | Bass and Keys passed all 16,384 positions on a three-step loop. Start, Stop, Continue and the first shortened-loop drum fill passed offline. Physical timing remains open. |
| [0.4 · emulated](firmware/performance.md) | Bass, Keys and drum timing | Three Bass timelines, 1,536 dense Keys chord frames, Flux and motion after seeks, clock loss, trial drum repeats and mid-loop Active Step edits. [Listen locally](firmware/session.html). |
| [0.5 · offline prototype](librarian/README.md) | Personal music and Monotribe | Reopened Bass and Keys scores, separate programs and performance evidence, per-unit slot coverage and [56 steps of Monotribe drums](monotribe/README.md). [Audition the example](librarian/studio.html). |
| [0.6 · desk assessment](recovery/assessment.md) | Independent recovery for Bass and Keys | A per-unit review of both controllers, configuration, music, service scope, unavailable SYNC and two cold starts. Physical evidence for the owner's units is still missing. |
| [0.6 · browser prototype](workstation/README.md) | Live studio and Monotribe synth | [Twelve parts](studio.html), project round trips, scene launches, recording and [five-step synth sequencing](monotribe/README.md#five-step-synth) over independent drum lengths. |
| [0.7 · web studio](https://fantuz.github.io/KORG-VOLCA-revival/) | Beats, Kick, MIDI and arrangements | [Studio](workstation/README.md) with eight scenes, MIDI snapshots and note interchange, optional live ports, linked playback, effects, six stems and library import. [Compare recovery offers](recovery/offers.md) without connecting hardware. |
| [0.8 · Studio preview](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v0.8.0) | MIDI and distribution | [Select up to 256 source bars](workstation/midi.md), remap MIDI and record CCs, exchange complete projects, build on [four native runners](workstation/distribution.md) and [detect gaps in service exports](recovery/hexcheck.md). |
| [0.9 · Studio preview](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v0.9.0) | DAW interoperability and long renders | [MIDI round trips](workstation/midi.md#measured-interchange-results), [virtual JACK cable](workstation/loopback.md), [six or 23 stereo stems](workstation/rendering.md), LMMS render checks and [independent read comparisons](recovery/hexcompare.md). |
| [1.0 · Studio RC1](https://github.com/fantuz/KORG-VOLCA-revival/milestone/4) | Tempo changes, time signatures and DAW compatibility | [Play from a bar](workstation/timing.md), interchange tempo and meter, [compare a mixed-meter session](workstation/hosts.md) in LMMS and Ardour and [check paired service exports](recovery/evidence.md#when-service-supplies-both-hex-and-binary). |
| [1.0 · Studio RC2](workstation/history.md) | Verify the DAW sessions and revisit Pages history | [REAPER 7.86](workstation/hosts.md) reproduced the full mix exactly. Compare original MIDI timing, cue a step, tap tempo, [share beat markers](workstation/beatgrid.md) and [review cached ranges](recovery/evidence.md#check-where-the-bytes-came-from). |
| [1.1 · Live performance preview](https://github.com/fantuz/KORG-VOLCA-revival/milestone/5) | Prepare a show and rehearse a passage | [A/B comparison and metronome](workstation/rehearsal.md), [set lists and printed cues](workstation/setlist.md), [expressive XY control](workstation/pad.md) and [address-labelled recovery evidence](recovery/evidence.md#check-blocks-before-file-assembly). |
| [1.2 · Rehearsal and set sheets](https://github.com/fantuz/KORG-VOLCA-revival/milestone/6) | Practice slowly and share the running order | [50–100% speed and beat navigation](workstation/rehearsal.md#practice-at-a-slower-speed), [CSV export](workstation/setlist.md#export-a-running-order) and [review of duplicate backup regions](recovery/evidence.md#review-repeated-regions). |
| [1.3 · Stable web edition and desktop previews](https://github.com/fantuz/KORG-VOLCA-revival/milestone/7) | Protect projects and clarify release scope | [Draft safeguards](workstation/README.md#keep-your-work), [browser compatibility and separate downloads](workstation/distribution.md), [historical projects](workstation/history.md) and [third-capture review](recovery/evidence.md#corroborate-repeated-regions). |
| [1.4 · Live MIDI and instrument routing](https://github.com/fantuz/KORG-VOLCA-revival/milestone/8) | Play a controller and preview a destination | [OpenTheremin and keyboard input](workstation/live.md), [seven output profiles](workstation/devices.md), [Live and Balanced timing](workstation/latency.md) and [comparison with eight projects](workstation/comparison.md). |
| [1.5 · Maps, outputs and timing](https://github.com/fantuz/KORG-VOLCA-revival/milestone/9) | Rehearse a multi-instrument set and compare editions | [Local maps](workstation/maps.md), [multi-output checks](workstation/preflight.md), [repeatable timing measurements](workstation/benchmark.md) and silent-gap preservation. |
| [1.6 · More Volcas and first-note timing](https://github.com/fantuz/KORG-VOLCA-revival/milestone/10) | Explore four timbres and rehearse a five-Volca rig | [Glass Arcade](workstation/voices.md), [13 output profiles](workstation/devices.md) and a [protected first start](workstation/latency.md) with setup margins. |
| [1.7 · Kits, patches and live scheduling](https://github.com/fantuz/KORG-VOLCA-revival/milestone/11) | Make sounds and test a dense set | [Ten-slot kits](https://github.com/fantuz/KORG-VOLCA-revival/issues/62), [FM operators](https://github.com/fantuz/KORG-VOLCA-revival/issues/63), [Modular patching](https://github.com/fantuz/KORG-VOLCA-revival/issues/64) and [timing under load](https://github.com/fantuz/KORG-VOLCA-revival/issues/65). Try [Prism Circuit](https://fantuz.github.io/KORG-VOLCA-revival/#prism). |
| [1.8 · Stage timing and repeatable comparisons](https://github.com/fantuz/KORG-VOLCA-revival/milestone/12) | Rehearse and compare the same score | [Three-pair runs](workstation/repeat.md), [Stage playback](workstation/stage.md) and [comparisons of archived editions](workstation/compare_versions.cjs) plus [offline audio repeatability](workstation/render_compare.md). |
| [Recovery · archive rehearsal](https://github.com/fantuz/KORG-VOLCA-revival/milestone/13) | Preserve two controller records per unit | [Loss rehearsal](recovery/drill.md) and [strict service review](recovery/review.md). |
| [Replay · captured MIDI](https://github.com/fantuz/KORG-VOLCA-revival/milestone/14) | Check a performance without connecting a device | [Transport comparison](recovery/tracecompare.md) and [interactive virtual replay](firmware/replay.md). |
| [Firmware · independent checks](https://github.com/fantuz/KORG-VOLCA-revival/milestone/15) | Compare extraction, changes and fingerprints separately | [Independent mono decoder](recovery/second_reader.md), [Bass lab checks and public evidence](recovery/research.md). |
| [Firmware · Kick and Keys](https://github.com/fantuz/KORG-VOLCA-revival/milestone/16) | Cross-read stereo data and compare two virtual programs | [Kick stereo transfer](recovery/kick_reader.md), [Keys motion and seek](firmware/keys_variant.md), [service evidence](recovery/field_notes.md) and [published hashes](recovery/fingerprints.md). |
| [Firmware · Original FM and Keys Glide](https://github.com/fantuz/KORG-VOLCA-revival/milestone/17) | Compare both stock FM transfers and avoid a jump on mid-step Continue | [FM verification](recovery/fm_reader.md), [recovery evidence](recovery/fm_evidence.md) and [three-way Keys motion](firmware/keys_variant.md). |
| [Recovery · Virtual rig, FM sequences and Keys Glide](https://github.com/fantuz/KORG-VOLCA-revival/milestone/18) | Rebuild all seven virtual units and a Studio project. Follow FM sounds through bank edits and compare Keys return after interruptions. | [Rehearsal](recovery/rehearsal.md), [FM slot verification](recovery/fm_slots.md), [Glide measurements](firmware/keys_variant.md#five-ways-to-resume) and [limits of recall](recovery/restore_evidence.md). |
| [Preservation · Studio librarian and Keys transitions](https://github.com/fantuz/KORG-VOLCA-revival/milestone/19) | Bring the seven-unit backup and original FM comparisons into Studio. Check observed music independently and smooth seeks onto a step. | [Librarian](recovery/librarian.md), [coverage](recovery/coverage_map.md), [Ramp](firmware/keys_variant.md#ramp-on-a-step-boundary) and [controller continuity](recovery/continuity.md). |
| [Studio 1.9 · Restore previews and adaptive Keys](https://github.com/fantuz/KORG-VOLCA-revival/milestone/20) | Compare a backup with the workspace, preserve FM references and choose a short Keys transition per control. | [Web](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v1.9.0), [desktop previews](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v1.9.0-beta.1), [13 virtual trials](recovery/restore_previews.md) and [Keys results](firmware/keys_variant.md#adaptive-on-a-step-boundary). |
| [Studio 2.0 · Verified restore and FM performance](https://github.com/fantuz/KORG-VOLCA-revival/milestone/21) | Verify the loaded workspace, recover the previous copy, document original FM takes and protect dense playback. | [Rollback](recovery/transaction.md), [take records](recovery/fm_takes.md), [timing comparison](workstation/stall-recovery.md) and [physical evidence limits](recovery/rollback_evidence.md). |
| [Studio 2.1 · Recovery after a restart](https://github.com/fantuz/KORG-VOLCA-revival/milestone/22) | Reopen optional checkpoints, compare FM takes and preserve four more instruments. | [Recovery checks](recovery/crash.md), [FM timelines](recovery/fm_takes.md), [Kick, Beats and both Monotribes](recovery/instrument_records.md) and [sustained timing](workstation/load.md). |
| [Studio 2.2 · MIDI and selective recovery](https://github.com/fantuz/KORG-VOLCA-revival/milestone/23) | Automate external controllers and recover individual instruments from protected copies. | [Controller lanes](workstation/automation.md), [Intel Mac diagnostics](workstation/intel.md), [independent archive verification](recovery/protected.md) and [Bass and Keys](recovery/bass_keys_records.md). |
| [Studio 2.3 · DAW exchange and recovery](https://github.com/fantuz/KORG-VOLCA-revival/milestone/24) | Bring controller lanes into a song and inspect changes before trusting a restore. | [MIDI conflict preview](workstation/automation.md), [timing comparisons](workstation/timing_compare.md), [passphrase migration](recovery/migration.md) and [Bass and Keys step comparison](recovery/record_compare.md). |
| [Studio 2.4 · MIDI mapping and rehearsal](https://github.com/fantuz/KORG-VOLCA-revival/milestone/25) | Improve hardware mapping and rehearsal repeatability. | Preview device-specific controller mappings for Bass and Keys. Audition a selected automation range. Compare repeated timing runs by workload and mode order. Review archive contents without restoring and extend step comparisons to Kick and Beats. |
| [Studio 2.5 · Reusable rehearsals and archive verification](https://github.com/fantuz/KORG-VOLCA-revival/milestone/26) | Make rehearsal settings reusable and give each Monotribe a comparison view. | Save named preview mappings without port IDs or send permissions. Compare two automation takes before keeping one. Compare matched timing groups across releases. Compare Monotribe A and B with their own earlier records and verify archive histories offline. |
| [Studio 2.6 · Set rehearsal and recovery comparisons](https://github.com/fantuz/KORG-VOLCA-revival/milestone/27) | Rehearse a whole set and verify what changed. | Review routing conflicts across a set without enabling outputs. Compare and keep a selected range of an automation take. Report timing around dense rolls separately from isolated attacks. Compare the contents of two verified archives and document sync handoffs for paired Monotribes. |
| [Studio 2.7 · Repeatable rehearsals and unified releases](https://github.com/fantuz/KORG-VOLCA-revival/milestone/28) | Repeat a rehearsal and trace what changed. | Save an offline routing plan and compare it with the next set. Thin crowded controller curves with a visible error limit and undo. Compare roll starts across matched runs. Drill into a changed instrument directly from two archives and compare multiple Monotribe cycles against a common reference. |
| [Studio 2.8 · Timing and clean installations](https://github.com/fantuz/KORG-VOLCA-revival/milestone/29) | Prepare busy starts and check the installed product. | [First-attack review](workstation/intel.md), [clean installation and removal](desktop/install_check.md), anonymous route changes, multi-lane thinning, FM take matching, adjacent SYNC handoffs and [cold-start evidence](recovery/cold_starts.md). |
| [Studio 2.9 · Upgrades and first-note latency](https://github.com/fantuz/KORG-VOLCA-revival/milestone/30) | Check older projects and measure the first sound. | [Upgrade rehearsal](desktop/install_check.md), [first signal](workstation/first-audio.md), [recurrent delays](workstation/stalls-2.9.md) and [incomplete histories](recovery/service_history.md). |
| [Studio 2.10](https://github.com/fantuz/KORG-VOLCA-revival/milestone/31) | [Verification results](workstation/results-2.10.md), [live edits](workstation/edit-latency.md), [shorter cold starts](workstation/startup.md), [one-minute rehearsals](workstation/long-rehearsal.md) and [rollback](desktop/install_check.md). | Compare the first note with 2.9, interrupt after first close, restore the old profile, retry the update and review [board records](recovery/board_records.md). |
| [Studio 2.11](https://github.com/fantuz/KORG-VOLCA-revival/milestone/32) | [Recover audio after sleep](workstation/audio-recovery.md), [remove queued local notes](workstation/live-edits.md) and compare browser and desktop clocks. | [Check Windows upgrades and clock results](workstation/results-2.11.md) from 2.10 and [reconcile Bass and Keys service reports](recovery/record_reconciliation.md). |
| [Studio 2.12](https://github.com/fantuz/KORG-VOLCA-revival/milestone/33) | [Add late notes](workstation/late-additions.md), [reconnect devices](workstation/reconnect.md) and [monitor the Mac clock](workstation/clock-stability.md). | [Separate Windows upgrade jobs](workstation/results-2.12.md) and [check reported readback coverage](recovery/coverage_review.md). |
| [Studio 2.13](https://github.com/fantuz/KORG-VOLCA-revival/milestone/34) | [Audio buffers](workstation/output-check.md), [queued chords and rolls](workstation/queued-phrases.md) and [interrupted MIDI routing](workstation/reconnect.md). | [Timing and upgrade results](workstation/results-2.13.md), [Windows installer checkpoints](desktop/install_check.md) and [readback comparisons](recovery/coverage_compare.md). |
| [Studio 2.14](https://github.com/fantuz/KORG-VOLCA-revival/milestone/35) | [Save interrupted clock checks](workstation/partial-clock.md), [see live edit status](workstation/edit-feedback.md) and [review MIDI after sleep](workstation/midi-wake.md). | [Check timing and installation results](workstation/results-2.14.md), [preserve busy Windows installations](desktop/install_check.md) and [compare reported Bass and Keys digests](recovery/byte_comparison.md). |
| [Studio 2.15](https://github.com/fantuz/KORG-VOLCA-revival/milestone/36) | [Prepare dense first chords](workstation/live-start.md), [review recent edits](workstation/edit-feedback.md#review-a-busy-passage), [recover MIDI after repeated wake](workstation/midi-wake.md). | [Intel timing and upgrade results](workstation/results-2.15.md), [Windows installer diagnostics](desktop/install_check.md) and [acquisition histories](recovery/acquisitions.md). |
| [Studio 2.16](https://github.com/fantuz/KORG-VOLCA-revival/milestone/37) | [Warm Play](workstation/warm-start.md), [probe spacing](workstation/probe-spacing.md), [deferred edits](workstation/edit-feedback.md), [Windows file locks](desktop/install_check.md). | [Performance and upgrade results](workstation/results-2.16.md), [interactive examples](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.16/) and [Bass and Keys session comparison](recovery/collections_review.md). |
| [Studio 2.17](https://github.com/fantuz/KORG-VOLCA-revival/milestone/38) | [Opening chords](workstation/chord-preparation.md), [clock windows](workstation/long-rehearsal.md), [scene returns](workstation/edit-feedback.md), [exit checks](desktop/install_check.md) and [memory ranges](recovery/range_sources.md). | [Results and exceptions](workstation/results-2.17.md) · [Interactive examples](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.17/) · [Intel Mac worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.17/intel.html). |
| [Studio 2.18](https://github.com/fantuz/KORG-VOLCA-revival/milestone/39) | [Cold Play and busy passages](workstation/chord-preparation.md), [middle bars](workstation/long-rehearsal.md), [step read times](workstation/edit-feedback.md), [file locks](desktop/install_check.md) and [gaps in evidence](recovery/range_sources.md). | [Timing and installations](workstation/results-2.18.md) · [Interactive examples](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.18/) · [Intel Mac worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.18/intel.html). |
| [Studio 2.19](https://github.com/fantuz/KORG-VOLCA-revival/milestone/40) | [Opening attacks](workstation/sparse-opening.md), [cancellation](workstation/long-rehearsal.md), [scene deadlines](workstation/edit-feedback.md), [Windows lock controls](desktop/install_check.md) and [source independence](recovery/range_sources.md). | [Results and limitations](workstation/results-2.19.md) · [Guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.19/) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.19/intel.html). |
| [Studio 2.20](https://github.com/fantuz/KORG-VOLCA-revival/milestone/41) | [Live phase recovery](workstation/phase-recovery.md), [clock delay](workstation/long-rehearsal.md), [opening evidence](workstation/live-start.md), [scene transitions](workstation/edit-feedback.md), [reader handoff](desktop/install_check.md) and [conflicting sources](recovery/range_sources.md). | [Results and limitations](workstation/results-2.20.md) · [Guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/intel.html). |
| [Studio 2.21](https://github.com/fantuz/KORG-VOLCA-revival/milestone/42) | [Mac restarts](workstation/long-rehearsal.md), [cold Record](workstation/live-start.md), [paired rolls](workstation/phase-recovery.md), [Windows reader handoff](desktop/install_check.md) and [corrected board histories](recovery/range_sources.md). | [Results](workstation/results-2.21.md) · [Guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.21/) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.21/intel.html). |
| [Studio 2.22](https://github.com/fantuz/KORG-VOLCA-revival/milestone/43) | [Mac retries](workstation/long-rehearsal.md), [Record startup](workstation/live-start.md), [Intel stalls](workstation/phase-recovery.md), [Windows placement](desktop/install_check.md) and [history comparison](recovery/range_sources.md). | [Results](workstation/results-2.22.md) · [Guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.22/) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.22/intel.html). |
| [Studio 2.23](https://github.com/fantuz/KORG-VOLCA-revival/milestone/44) | [Mac clocks](workstation/long-rehearsal.md), [prepared recording](workstation/live-start.md), [restart diagnostics](workstation/phase-recovery.md), [Windows recovery](desktop/install_check.md) and [review chains](recovery/range_sources.md#follow-a-chain-of-reviews). | [Results](workstation/results-2.23.md) · [Guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/intel.html). |
| [Studio 2.24](https://github.com/fantuz/KORG-VOLCA-revival/milestone/45) | [Early clock warnings](workstation/mac-clocks-2.24.md), [Record latency](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/), [Intel alignment](workstation/phase-recovery.md#intel-alignment-in-224), [Windows recovery](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/windows.html) and [two-register reconciliation](recovery/registers-2.24.md) | [Measurements and exceptions](workstation/results-2.24.md) |
| [Studio 2.25](https://github.com/fantuz/KORG-VOLCA-revival/milestone/46) | [Scheduling stalls](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/clocks.html), [cold starts](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/), [Intel opening margins](workstation/intel-deadlines-2.25.md), [recovery across drives](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/windows.html) and [declared coverage](recovery/coverage-2.25.md) | [Results and exceptions](workstation/results-2.25.md) |
| Studio · remaining checks | Devices and installation | [Physical MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/11), [physical installation checks, signing and macOS notarization](https://github.com/fantuz/KORG-VOLCA-revival/issues/13). |
| Instrument firmware · separate candidate | Hardware validation, one revision at a time | Consider an installable release only for a documented target with demonstrated recovery, preserved settings, physical musical tests and confirmed distribution rights. |

## Design priorities

**Monotribe firmware experiment**

The [dual simulator](monotribe/simulator.md) runs original Thumb programs for the sequencer and Flux gates. [Live performance](monotribe/live.md) includes incoming and outgoing notes, overdubbing on either clock, LFO waveforms and analog-style drums. [Exchange native Studio projects](monotribe/studio.md), [compare complete saves](recovery/monotribe_performance.md) and [inspect previously captured MIDI](recovery/monotribe_log.md).

[Motion and timing](monotribe/motion.md) adds per-unit CC automation, clock output, a signed output offset and individual drum controls. Studio now keeps original ribbon events alongside the playable grid. [Verify the saved events](recovery/monotribe_flux.md) and [compare timestamps](recovery/monotribe_offset.md) independently.

[Ribbon Relay](workstation/native.md) demonstrates original Flux and [intermediate drum timing](recovery/monotribe_drums.md) in Studio. Live [renders overdubs in the background](monotribe/overdub.md) and supports separate [output calibration](monotribe/calibration.md). Automated checks use synthetic clocks, timing logs and sustained notes under CPU load.

[Studio 2.26](https://github.com/fantuz/KORG-VOLCA-revival/issues/269) preserves [synth volume pads and controller curves](recovery/monotribe_motion.md), adds per-input [timing adjustments](monotribe/calibration.md) and bundles MONOTRIBE Live with Studio. [Clock rehearsals and installation checks](workstation/results-2.26.md) cover 480 linked turns across three extended runs and six native packages. Aligned recordings from each input are still needed.

[Studio 2.27](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.27.0) adds [scene launches](monotribe/scenes.md), [jitter measurements](monotribe/calibration.md#measure-input-jitter), [Live originals](recovery/monotribe_original.md) and [Mac stall replays](workstation/mac-timing-2.27.md). The [release study](workstation/results-2.27.md) records both Mac browser restarts, the Windows sharing delay and the independent installer checks.

[Studio 2.28](https://github.com/fantuz/KORG-VOLCA-revival/issues/272) records and replays [synchronized scene takes](workstation/guide-2.28.md). [Compare the original order and the route](recovery/monotribe_scenes.md), [replay Mac restarts](workstation/mac-timing-2.28.md) and [compare Windows file locks](desktop/install_check.md). [Read the release measurements](workstation/results-2.28.md) and [the Intel comparison](workstation/intel-2.28.md). Keep physical evidence separate for each unit.

[Studio 2.29](https://github.com/fantuz/KORG-VOLCA-revival/issues/275) adds [opening protection and Live startup changes](workstation/mac-timing-2.29.md), [scene replay across stalls](monotribe/scenes.md), a [two-unit light comparison](workstation/guide-2.29.md) and a third [Windows reader control](desktop/install_check.md).

[Studio 2.29 results](workstation/results-2.29.md) · [Public release](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.29.0) · [Replay the timing evidence](workstation/check_release229.cjs) · [Replay three Windows locks](desktop/test_locks229.py)

[Studio 2.30](https://github.com/fantuz/KORG-VOLCA-revival/issues/277) adds [dense step measurements](workstation/mac-timing-2.30.md), a [paired Intel experiment](.github/workflows/studio-intel-230.yml), [longer scene replay](monotribe/scenes.md), [two-clip comparisons](workstation/guide-2.30.md) and [Windows launch controls](desktop/install_check.md).

[Measured outcomes](workstation/results-2.30.md) · [Release downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.30.0) · [Compare two recordings](workstation/recordings-2.30.json)

[Studio 2.31](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.31.0) adds [optional playback preparation](workstation/mac-timing-2.31.md), [Mac comparison runs](.github/workflows/studio-mac-231.yml), [longer scene playback](monotribe/scenes.md), [paired Windows checks](desktop/install_check.md) and [recording timelines](workstation/guide-2.31.md).

[Studio 2.31 measurements](workstation/results-2.31.md) · All 2,880 release markers arrived. The Mac trials recorded 21 late voices and two browser restarts. In 16 paired Intel starts, warming up always reduced the wait after Play. One Windows check caught a temporary lock before the upgrade.

**[Studio 2.32 through 2.40](workstation/roadmap-2.40.md)** · [Progress and measurements](https://github.com/fantuz/KORG-VOLCA-revival/issues/283) · [Studio 2.34 field guide](workstation/guide-2.34.md)

**[Studio 2.32 results](workstation/results-2.32.md)** · The release run delivered all 2,880 markers. In the paired Intel study, prepared dense starts had 20 ms more setup margin. A dense desktop minute restarted at step 319.

**[Studio 2.35 results](workstation/results-2.35.md)** · Both builds delivered 2,880 markers. A release reference minute restarted. The independent Intel run had five late voices. Three Windows Setup attempts were refused after exit. Preserve those cases alongside the passing receipts.

**[Studio 2.36 results](workstation/results-2.36.md)** · Across three builds, all 8,640 markers arrived. A restart and 25 late voices in short Intel runs remain visible in the traces. Three installations of the same Windows Setup package completed 108 file checks without a denied read. The separate held-reader test refused both exits.

**[Studio 2.37 results](workstation/results-2.37.md)** · The web and offline editors share the new timing display, early reads and recording evidence review. Mac builds are paused. Keep the complete [2.36 downloads](workstation/distribution.md) available. The [overlap example](workstation/overlap-2.37.md) demonstrates independent A and B review across a camera cut.

**[Studio 2.39 results](workstation/results-2.39.md)** · [Rehearse a whole set](workstation/guide-2.39.md), inspect the previous MIDI queue and compare old and replacement drum hits across delayed scene changes. The complete release stays at 2.36 while both Apple runner types remain on hold.

**[Studio 2.40 results](workstation/results-2.40.md)** · [Play MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html), save a patch, rehearse several sets, compare seven private records and inspect MIDI deadlines. All 18 older project reopenings matched. Four desktop packages passed install and rollback. Both Mac architectures remain on hold.

**[Studio 2.41 results](workstation/results-2.41.md)** · [Play VOLCA Bass](https://fantuz.github.io/KORG-VOLCA-revival/bass.html), change the warmth of [MONOTRIBE](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) and compare matched recordings. Two Firefox rehearsals shifted partway through. A Windows retry across drives restored the independent snapshot after a mid-copy lock. Both Apple runner types remain on hold.

**[Studio 2.43 checks](workstation/results-2.43.md)** · [BEATS Solo](https://fantuz.github.io/KORG-VOLCA-revival/beats.html), [Keys capture and comparison](workstation/guide-2.43.md), dense local scheduling, MIDI wake, [BEATS evidence](recovery/research.md) and Windows source verification.

**[Studio 2.44 checks](workstation/results-2.44.md)** · [BEATS capture and Keys previews](workstation/guide-2.44.md), paired Mac rehearsal, replacement MIDI ports, dated input evidence and Windows rollback checks.

**[Studio 2.45 checks](workstation/results-2.45.md)** · [Solo transport, movement and rendering](workstation/guide-2.45.md), paired scheduling tests, monitored cycles and Windows retry evidence.

**[Studio 2.46 checks](workstation/results-2.46.md)** · [Combined Solo playback and curve editing](workstation/guide-2.46.md), Keys wake observations, per-cycle review and Windows retry checks.

**[Studio 2.47 checks](workstation/results-2.47.md)** · [FM Solo, placement and range editing](workstation/guide-2.47.md), Live scheduling, Windows readiness and cycle intervals.

**[Studio 2.48 checks](workstation/results-2.48.md)** · [FM recording, multiple sources, MIDI inputs and render lead-in](workstation/guide-2.48.md).

**[Studio 2.49 checks](workstation/results-2.49.md)** · [MIDI Rack, pickup, profiles, Kick Solo and scene auditions](workstation/guide-2.49.md).

**[Studio 2.50 checks](workstation/results-2.50.md)** · [Rack takes, Kick motion, hardware report comparisons, tempo-aware rehearsal and new instruments](workstation/guide-2.50.md)

### Proposed Studio 2.52 priorities

1. **Arrangement** · Trim and loop a Rack clip by beats, add independent gain and mute, and export isolated Rack stems without duplicating the grid.
2. **Players** · Add an independent Volca Modular player and a compact FM algorithm view with an editable performance velocity curve. Keep patch interchange explicit.
3. **Timing** · Compare first and second Intel desktop runs, retain the first divergent Apple silicon clock block, and pair prepared layers with otherwise identical grid passages.
4. **MIDI** · Preserve split Drum channels in optional hardware-oriented MIDI files, test overlapping note releases, and compare matched Roland input reports.
5. **Recovery** · Reconcile mixed missing and changed records without assuming transfer order. Retain Windows refusal evidence during 2.51 upgrades.

### Delivered in Studio 2.51

[Guide](workstation/guide-2.51.md) · [Rehearsals](workstation/results-2.51.md) · [Physical observations still needed](https://github.com/fantuz/KORG-VOLCA-revival/issues/334)

Rack layers can start on repeated scene occurrences. DAW files follow the arrangement. FM has an independent player. The pitch comparison accepts the user's own dry reference. No physical Roland, analog pitch or recovery measurements were available.

### Original Studio 2.51 priorities

1. **Performance** · Place more than one Rack track in the arrangement. Keep the raw take available and preserve tempo and meter in DAW exports.
2. **Kick and Drum** · Add multiple Kick placements, curve interpolation, a measured pitch reference and explicit split-channel Drum input profiles.
3. **Players** · Add an independent FM performance page, more instrument-specific Rack panels and an accessible full-screen playing view.
4. **Hardware** · Compare opt-in, labeled Roland input observations with a repeatable travel and clock test. Keep the original files local.
5. **Release and recovery** · Repeat Mac short and long pairs in the opposite order, preserve Windows reader evidence, and rehearse partial kit and program recovery on disposable fixtures.

### Original Studio 2.50 priorities

1. **Hardware** · Compare opt-in reports from the Roland inputs with the actual OUT kits. Flag changes in observed range, channel, note and transport behaviour across runs.
2. **Kick** · Capture strikes and knob movement in Studio, preserve velocity separately from accent and compare the pitch sweep with dry recordings.
3. **Rack** · Record selected strips on a shared timeline and preview the arrangement against the song meter and tempo map.
4. **Timing** · Compare short and long trials in alternate orders on the same Mac host. Retain the separate cold and warm startup measurements.
5. **Recovery** · Follow independent updater evidence and identify delayed lock reacquisition on Windows. Keep physical verification separate from synthetic rehearsals.

### Original Studio 2.49 priorities

1. **MIDI controllers** · Compare real MIDI OUT kits per model. Save local remapping profiles for nonstandard CCs and make pickup optional.
2. **FM Solo** · Show the original polyphonic events beside the grid and support recording a second performance while a backing scene plays.
3. **Arranging** · Show every source in one scene overview and audition changes before replacing an assigned scene.
4. **Timing** · Repeat paired buffer tests in reverse order. Compare output stability against measured first-note cost.
5. **Recovery** · Separate controlled Windows readers from asynchronous activity after release. Compare versioned panel logs with the audio and document remaining unknowns.

### Original Studio 2.48 priorities

1. **FM Solo** · Capture a performance with velocity and sustain, preview the result and retain the patch when moving to Studio.
2. **Arranging** · Preview multiple sources for the same instrument and make the difference between a shared curve and an independent copy explicit.
3. **Rendering** · Offer a lead-in for closer matches when starting inside a filter sweep or a drum tail.
4. **Timing** · Compare dense Live callback cost against remaining queue depth and separate cold audio readiness from first note delay in both Mac engines.
5. **Recovery** · Observe return of a controlled reader during project recovery and identify clock intervals that lack monitor coverage. Keep physical recovery unverified until independent evidence exists.

### Original Studio 2.47 priorities

1. **Arrangement** · Place a take at a selected scene and preview a trim or repeat before overwriting rows. Preserve untouched playback outside that range.
2. **Automation** · Select, copy and shift a group of points. Preview optional beat snapping without changing the recorded time base.
3. **Rendering** · Compare both groups against one uninterrupted render through tempo changes, scene repeats and a mid-song start.
4. **MIDI and timing** · Check replacement input and sustain during the first gesture after resume. Compare initial and delayed detections with clock movement and dense setup cost on both Macs.
5. **Recovery** · Compare transport changes and documented clock gaps at cycle boundaries. Separate the first Windows driver signal from project and audio readiness.

### Original Studio 2.46 priorities

1. **Solo** · Keep two independent Solo takes in one project. Plan per-instrument routing and safe replacement of a single take before expanding the file format.
2. **Editing** · Add undoable motion point edits on a copy. Compare the original, frozen and edited versions across a loop.
3. **Rendering** · Compare long dry stems across block boundaries and document how much effect history a mid-song start can recover.
4. **Timing** · Separate Worklet initialization from first-note time and trace the first dense passage in the desktop client and browser on both Macs. Preserve failures in the comparison.
5. **Recovery** · Retain multiple observed cycles and distinguish channel traffic from transport events. Exercise the Windows interval after the final read and before the first app heartbeat.

### Original Studio 2.45 priorities

1. **Studio playback** · Offer the opening Solo engine as an optional sound during normal transport and offline rendering. Test seeks, loops, scene boundaries and export parity before changing any defaults.
2. **Solo capture** · Retain timed kit and patch movements. Compare repeated notes, muted tails and sustained chords against the saved source before editing. Add a clear warning for simplified rows.
3. **Timing** · Repeat paired runs in both orders on each Mac, recording worklet, wall and input timestamps through a late dense step. Retain missed and restarted attempts.
4. **Preservation** · Match external clock division, monitored channel and actual cycle boundaries across two dated observations. Keep intervals outside the recording unresolved.
5. **Windows** · Test a late reader between rollback verification and launch. Recheck the saved file after a failed retry and report the original refusal separately.

### Original Studio 2.44 priorities

1. **BEATS** · Capture pad velocities, flams and mutes into a Studio drum part. Retain the source kit and label approximations.
2. **Keys** · Audition the stored Solo patch inside Studio. Preview grid changes before committing them and offer longer takes with a count-in.
3. **Timing and MIDI** · Compare the same prepared passage across Intel and Apple silicon with the extra read enabled and disabled. Exercise a port change during a wake and record separate clocks for input, rendering and recovery.
4. **Preservation** · Compare the same recorded slot with known and unknown incoming traffic. Document the observation interval and firmware version separately.
5. **Windows** · Check for another reader after a quiet interval, retain each attempt and verify the saved project before a retry.

**[Studio 2.42 results](workstation/results-2.42.md)** · [Keys Solo](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html), matched Warmth, MIDI wake, timed rehearsal interruptions and [Keys evidence](recovery/research.md). The combined release includes Intel and Apple silicon builders.

### Original Studio 2.43 priorities

1. **Keys Solo** · Compare two patches at a consistent level. Capture a chord from Solo into a new Studio part while retaining individual note lengths, pedal changes and the original patch.
2. **[Solo instruments](https://github.com/fantuz/KORG-VOLCA-revival/issues/310)** · Compare response at multiple pitches and input levels with matched, owner-provided dry audio. Exercise overlapping releases under sustained CC traffic.
3. **[Timing](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)** · Vary stall duration and position in repeated paired runs. Compare first-note and release distributions after wake on Chromium, Firefox and desktop. Separate controller input from audio output latency.
4. **[Preservation](https://github.com/fantuz/KORG-VOLCA-revival/issues/15)** · Compare dated recall and startup observations for the same slot. Mark uncertainty when incoming automation could explain apparent motion.
5. **[Windows recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)** · Compare reader contention with a changed source and check a second retry from the same snapshot across volumes.

### Original Studio 2.42 priorities

1. **VOLCA Keys Solo** · Reuse the input, patch and ribbon controls. Start with three-note allocation, unison, detune and delay. Test overlapping releases, sustain and the return from a disconnected keyboard.
2. **[Bass](https://github.com/fantuz/KORG-VOLCA-revival/issues/318) and [MONOTRIBE](https://github.com/fantuz/KORG-VOLCA-revival/issues/310)** · Compare held and rearticulated slides across pitches. Add a level-matched bypass for Warmth. Check controller input during audio wake and test changes of channel with the pedal down.
3. **[Clock and show recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)** · Log wall and audio progress at every transition. Reproduce the Firefox shifts around markers 23 and 139 with a controlled stall. Compare the same load in [visible Edge](https://github.com/fantuz/KORG-VOLCA-revival/issues/57).
4. **[Independent recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/15)** · Keep separate observations for oscillator grouping, waveform, tuning, incoming controllers and startup state. Preserve both dated reviews when the evidence conflicts. A software voice file cannot stand in for a hardware backup.
5. **[Windows copies](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)** · Move the reader to the last block of the copy and the verification boundary. Distinguish a refused copy from a changed source, verify the preserved music and retry to a clean destination. Keep the two earlier Setup refusals open.

### Proposed Studio 2.41 priorities

1. [Standalone instruments](https://github.com/fantuz/KORG-VOLCA-revival/issues/310) · Add a private comparison of matched isolated notes from MONOTRIBE A and B. Compare filter peak, glide and envelope timing against the [software reference](monotribe/solo.md). Keep the keyboard, patch files and input routing reusable for the next instrument.
2. [Full shows](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) · Repeat the long rehearsal alone and with a second browser in both orders. Separate audio clock progress, elapsed time and signed marker offsets. [Repeat the Edge pairs](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) on another visible desktop.
3. [MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) · Test two quick device replacements with overlapping held keys and sustain. Show when an old external note may still sound after its deadline. Retain deliberate rearming.
4. [Windows](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) · Exercise a reader that arrives during a large copy, then verify the partial music, original profile and independent retry across drives. Keep both earlier Setup refusals visible.
5. [Recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) · Compare dated working, saved and startup observations across two reviews of each unit. Keep contradictory evidence and unknowns explicit. Continue [source checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/80) without hardware writes.

### Proposed Studio 2.40 priorities

1. [Readiness review](https://github.com/fantuz/KORG-VOLCA-revival/issues/283) · Compare the same older projects in 2.32, 2.39 and the candidate on the same machine in both orders. Check import, edit, save and reopen, then extend the show across several sets with a pause during a scene transition. Count every missing marker, late voice and timing reset.
2. [MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) · Interrupt the clock with a sustained gate pending, a release already queued and a same-key retrigger. Test a returning device with a changed port ID and a driver that accepts cancellation but retains an event. Keep restart deliberate and report unknown receiver state.
3. [Playback](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) · Recheck the [Edge opening delay](workstation/results-2.39.md#edge-startup) in a visible window and on a second host. Compare immediate and prepared starts, including scene and song boundary edits. Measure physical output separately when available. Keep both Apple runner types paused pending explicit clearance.
4. [Windows recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) · Follow the two lock windows around 6.75 seconds. Compare anonymous console counts on ordinary and controlled reopens. Test a second reader appearing between the final check and the copy on a disposable target. Preserve the refusal, partial files and independent rollback records.
5. [Preservation](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) · Reopen the set and all seven private record collections together. Flag missing or conflicting working, saved and startup observations for each unit. Continue the [source review](https://github.com/fantuz/KORG-VOLCA-revival/issues/80) without instrument writes.

The [full distribution review](workstation/roadmap-2.40.md) still needs seven matching packages plus checksums and installation and rollback evidence for all six desktop packages. A web milestone can ship separately while the Mac hold continues.

**[Studio 2.38 results](workstation/results-2.38.md)** · Rehearse seven instruments on disposable copies, check the last MIDI pulse, review the muted Intel replays and compare four Windows exits under a reader with the normal upgrade.

### Proposed Studio 2.39 priorities

1. [Show rehearsal](https://github.com/fantuz/KORG-VOLCA-revival/issues/283) · Repeat a multi-song set on Pages, offline, Windows and Linux with automation, scene changes and repeated loops. Compare the same marker order, timing and edit counts across hosts.
2. [MIDI clock](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) · Exercise loss, deliberate Stop, cable removal and resume at the same positions. Distinguish already queued releases from sustained gates. Check for duplicate releases or truncated notes after a reconnect.
3. [Stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) · Replay the three Intel cases through the full transport including restart. Vary the placement of the step 47 load, use separate marker channels for old and replacement hits and track [clock progress](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) after suspension. Keep both Apple runner types on hold unless explicitly released.
4. [Windows](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) · Repeat matched launch and reopen tests after sleep or a blocked restart. Check whether the file becomes busy again after a clear read. Retain each original refusal.
5. [Preservation](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) · Save and reopen the whole show, verify each unit and its private records separately and roll back partial changes after an interrupted import. Keep controller evidence separate. Follow [external findings](https://github.com/fantuz/KORG-VOLCA-revival/issues/80) without writing to instruments.

### Proposed Studio 2.38 priorities

1. [Preservation coverage](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) · Rehearse export, selective restore and rollback of a synthetic seven-instrument set. Include camera cuts, unknown edit pages and a mismatched clock multiplier. List unverified storage and controller assumptions separately for each unit.
2. [MIDI releases](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) · Repeat the five phase offsets with several runs per offset. Check incoming-clock loss separately from live Stop. Measure actual queue depth and worker delivery during a two-second stall with and without cancellation.
3. [Windows](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) · Repeat clean launch, reopen and controlled reader runs in alternate orders. Sample the interval between the last busy and first successful read more closely. Preserve the two-second limit and the original refusal.
4. [Intel starts](https://github.com/fantuz/KORG-VOLCA-revival/issues/286) and [clock progress](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) · Keep Mac work on hold until runners are available and the pause is lifted. Compare both drum orders at a fixed lead, repeat the prepared start with its normal lead and monitor adjacent flat and advancing polls in browser and desktop.
5. [Stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) · Induce the three archived wake sequences in a muted render, check cutover on both sides of 6 ms and compare heard markers, late voices and deferred edits separately.

### Proposed Studio 2.37 priorities

1. [Recording evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) · Compare conflicting events in overlapping MONOTRIBE recordings. Keep independent A/B evidence, camera cuts and unknown times. Exercise reordered, older and mixed timelines. Track the [unmatched Bass WAV](recovery/research.md) separately from the component digest.
2. [Intel starts](https://github.com/fantuz/KORG-VOLCA-revival/issues/286) · Move the drum between early and late positions in the same chord. Repeat the long eleventh call and the prepared browser misses with the same 44 ms lead. Keep first-signal latency and last-voice margin separate.
3. [Clock progress](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) · Capture consecutive poll intervals around flat audio readings and callbacks with advancing audio. [Replay Live steps 3, 47 and 53](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and the Stage opening while checking how late an edit can still land.
4. [MONOTRIBE MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) · Sweep a 65 ms stall across the pulse cycle. Compare queue depth, preserved edits and received Note Off times. Keep receiver loss distinct from sender cancellation.
5. [Windows](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) · Reacquire a file between a clear exit and the replacement check. Preserve the original files, refuse the replacement and verify a fresh retry. Keep the existing two-second acceptance window.

### Previous milestones

**[Studio 2.36](workstation/guide-2.36.md) priorities**

1. [Windows recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) · Prioritize the first restart and final retry. Follow an independent reader across both exits and compare an idle profile with an imported project. Retain refusal and recovery as separate outcomes. Verify rollback, retry and the saved project on the original path and across drives.
2. [Intel startup](https://github.com/fantuz/KORG-VOLCA-revival/issues/286) · Compare cold launches in both orders. Isolate time before the observer's first block and the cost of the twelfth voice. Include failed onsets, frame jumps and the minimum preparation margin. Repeat the two Chromium launches above 770 ms and split the work before the graph and during the clock wait.
3. [Mac timing](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) · Replay the Apple silicon step 4 gap and [Intel steps 228 and 322](https://github.com/fantuz/KORG-VOLCA-revival/issues/57). Separate callback time, per-voice preparation and audio-clock progress before extending the editable queue.
4. [MONOTRIBE](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) · Test output loss during an already queued release with both clock directions. Verify pending, cancelled and received events separately and measure 55 to 85 ms gaps with live edits.
5. [Recovery evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) · Check repeated references and uncertain continuity across segments. Retain unknown timestamps and distinguish REC readiness, completed saves and startup preferences. Physical backup and recovery remain unverified.

**[Studio 2.35](workstation/guide-2.35.md) priorities**

1. [Intel startup and Chromium cold starts](https://github.com/fantuz/KORG-VOLCA-revival/issues/286) · Interleave two and four measurement inputs. Compare equal 36 or 44 ms preparations and inspect every frame-counter jump. Preserve the smallest first-chord margin, failed observations and output-loss tests.
2. [Mac clocks](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) · Trace elapsed time, audio-frame progress and callback gaps from Play through the end of the set. Check the Intel step 1 and Apple silicon step 12 reference cases.
3. [Scene changes](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) · Rehearse Live step 171 and Balanced step 269 with Stop, loop edges, a replaced cue and edits near the deadline. Track the number of commitments that prevent a later edit.
4. [MONOTRIBE transport](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) · Follow both clock directions through a set with overdubs, output loss and reconnect. Record actual gaps around a 52 ms pause and distinguish pending, queued and received releases. Keep real MIDI tests separate.
5. [Windows access after exit](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) · Connect the last successful read during restart with the next installer probe. Preserve the original limits and all failed cases.
6. [Preservation](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) · Check source continuity and cuts before ordering a save relative to power loss. Keep untimed evidence, unit identity and startup settings separate.

**[Studio 2.34 results](workstation/results-2.34.md)** · Release tests delivered 2,880/2,880 markers. Independent runs recorded late voices, a restart and two Windows refusals. Cold Intel Chromium starts and Apple silicon browser elapsed time regressed.

**[Studio 2.34 checks](workstation/guide-2.34.md)**

1. Investigate [dense Intel openings](https://github.com/fantuz/KORG-VOLCA-revival/issues/286) at the master bus, compressor output and meter independently. Record initial silent blocks and repeat cold Chromium controls in both orders.
2. Preserve the four preceding callbacks for a late voice without a restart. Replay Apple silicon step 213 and Intel step 109 across scenes, loops, edits and Stop. [Compare the data](workstation/results-2.33.md#side-by-side-mac-playback).
3. Repeat [incoming clock loss](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) alongside valid sustains on ports without cancellation. Preserve queued transitions and keep physical measurements separate.
4. Check [Windows lock recurrence](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) after open and restart with the same installer and controlled readers. Keep every refused trace and the two-second limit.
5. Extend MONOTRIBE timeline checks to the order of save completion, startup choice and power events. Keep unit identities and unknown observations independent.

**[Studio 2.33 results](workstation/results-2.33.md)** · [Field guide](workstation/guide-2.33.md) · [Paired Mac protocol](.github/workflows/studio-mac-233.yml) · [Intel replay](workstation/test_timing233.cjs) · [Overdub cases](monotribe/test_clock233.cjs) · [Preservation notes](recovery/research.md)

**Studio 2.33 release checks**

1. [Explain the additional desktop wait](https://github.com/fantuz/KORG-VOLCA-revival/issues/286). Repeat cold, sparse and dense controls in both orders. Measure time to arm, the first advancing audio block, first signal and message receipt separately.
2. [Replay step 319](workstation/check_release232.cjs) alongside the two 2.31 stalls. Compare remaining queue coverage with edit and scene response. Keep wall-clock loss independent of grid displacement.
3. Check the live overdub queue at different tempos and with positive and negative output compensation. Repeat incoming clock loss with a pending release on an output without cancellation.
4. Retain the two-second Windows refusal, including empty or unavailable resource snapshots. Continue comparing genuine conflicts with the controlled reader.
5. Flag conflicting save or startup evidence on overlapping clips while keeping the source labels and both units intact.

**Studio 2.32 priorities**

1. Compare 24 and 44 ms leads for [warmed dense Intel starts](https://github.com/fantuz/KORG-VOLCA-revival/issues/281), preserving the sparse path. Measure each voice and the cost of preparation alongside the first signal.
2. Repeat [clock comparisons](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) in interleaved pairs. Rehearse [reference stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/279) and the 1,495.2 ms Intel gap without sacrificing safe edits. Separate queue recovery from wall-clock loss. Confirm on a physical Mac when available.
3. Capture wake and queue timing before [live overdub resynchronization](https://github.com/fantuz/KORG-VOLCA-revival/issues/280). Check Stop and late edits alongside saved replay, especially after incoming clock loss on ports without cancellation.
4. Measure [Windows resource counts](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) through a refusal with an idle control. Retain the two-second limit and keep identities private.
5. Extend the [MONOTRIBE timeline](workstation/guide-2.31.md) to mark confirmed saves and startup choices. Keep a power cycle separate from evidence that a sequence was saved.

**Studio 2.31 research questions**

1. Separate [Intel cold starts](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) into context creation, graph work and the first advancing audio frames. Compare a reversible warm-up against the unchanged cold path in both launch orders. Track the median and worst start without moving the first scheduled note earlier than the clock allows.
2. Repeat [wall and audio clock checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) with dense and reference trials in both orders on the same Apple silicon image. Compare [step setup costs](https://github.com/fantuz/KORG-VOLCA-revival/issues/276) with and without the longer Balanced window, including a near-deadline edit.
3. Check what happens [at and beyond the 1.5-second scene window](https://github.com/fantuz/KORG-VOLCA-revival/issues/273). Prioritize prompt release after incoming clock loss, including ports without cancellation. Keep unconfirmed jumps silent.
4. Isolate [Windows restart locks](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) by alternating launch-only and saved-project order on separate profile copies. Compare anonymous counts of known test processes, other users and uncertain matches during denial and after release. Keep the two-second gate.
5. Extend the [MONOTRIBE recording comparison](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) to three or more time ranges. Flag contradictory references and retain unknowns and unit identities on export. Continue offline research only.

**Studio 2.30 research questions**

1. Measure how long individual voices and analyser work take during [dense steps on Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/issues/276) and [Intel](https://github.com/fantuz/KORG-VOLCA-revival/issues/57). Replay steps 94–95 and 146 with the original score and preserve the order of all notes. Check the cost of measuring these delays.
2. Compare Intel desktop 2.28 and 2.29 in both orders on the same Mac. Keep the browser as a control and break down cold startup by audio context, graph and clock wait. Continue [wall and audio clock comparisons](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) alongside the upper tail of startup times.
3. [Test recorded scene changes](https://github.com/fantuz/KORG-VOLCA-revival/issues/273) beyond the 750 ms playback window and during tempo changes, clock loss and cancellation. Verify simulated delivery independently and show when a MIDI release is still pending.
4. [Repeat Windows lock diagnostics](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) with separate launch-only and imported-project trials. Check whether the resource category changes after release. Keep the two-second limit, retain failed traces and avoid collecting personal process details.
5. [Compare MONOTRIBE evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) between successive recordings. Distinguish a change of part selection from a changed pattern on each unit. Keep uncertain light states and original references intact.

**Studio 2.29 research questions**

1. Protect [early backing voices](https://github.com/fantuz/KORG-VOLCA-revival/issues/274). Record the queue before a deadline miss even when playback keeps going. Test whether preparing silent steps earlier prevents [Intel restarts](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) without delaying last-moment edits.
2. Repeat [matched Mac timing](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) in both orders, including Intel desktop startup. Track first audio, late voices and drift independently.
3. Keep [scene endings](https://github.com/fantuz/KORG-VOLCA-revival/issues/273) intact when the UI stalls. Compare actual rendered pitches, note times, final note releases and MIDI position across internal and external clocks. Preserve the final set and the route separately.
4. Repeat [Windows lock checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) with the reader and installer varied independently. Keep the two-second deadline and separate diagnostic results from release checks.
5. Compare existing recordings of both MONOTRIBEs against their observed part masks and link handoffs. Keep unknown states explicit and make no device writes.

For physical evidence, measure recorded pitch paths and gate edges against an independent audio take, test whether volume changes reach tied notes and compare both directions of the eight-position handoff. For external clock, measure phase and pitch after sustained tempo changes and interruptions. Identify each retrofit before comparing snare or mute messages. Keep [SYNC observations](recovery/tribe_sync.md) for each unit separate in [instrument validation](https://github.com/fantuz/KORG-VOLCA-revival/issues/15).

**Proposed Studio 2.26**

- Investigate the [Intel sample-128 jump](workstation/intel-deadlines-2.25.md) by recording the first writer block and the next block in the app and browser. Preserve the uncorrected WAV and show the offset separately from a missed first note. Follow [Intel alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).
- Compare [cold Record](workstation/results-2.25.md#cold-record) with preparation across more independent starts. Test a check triggered by actual clock progress. Keep the timing threshold, opening lead and evidence of preceding silence. Track both median and 95th percentile in [first-note variation](https://github.com/fantuz/KORG-VOLCA-revival/issues/56).
- Replay the [100 ms gap at Intel step 298](workstation/results-2.25.md#paired-applications) that delayed eight voices below the current warning threshold. Stress multiple isolated wake gaps in a single rehearsal. Compare recovery after a restart with an isolated late voice. Round fractional grid offsets for display, keep precision in the saved evidence and compare with physical Mac output when available. Follow [Mac clocks](https://github.com/fantuz/KORG-VOLCA-revival/issues/170).
- Repeat portable Windows exit checks across fresh extractions. Capture the point where a file becomes readable again. Interrupt the application copy after profile verification and rehearse recovery to a second volume. Track [interrupted Setup](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) separately.
- For Bass and Keys, bind the claimed review interval to a separately retained dated receipt. Preserve changes to the interval as well as both keepers’ histories. Continue to require [same-revision physical evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

**Next firmware work** · [Monitor public corrections and missing stock hashes](https://github.com/fantuz/KORG-VOLCA-revival/issues/80). Compare the [original FM performance context](recovery/preservation_review.md) across independently preserved takes. Extend [Adaptive](firmware/keys_variant.md#adaptive-on-a-step-boundary) to longer interrupted passages and track error across a full step. Keep [physical service assessment](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) open until there is same-revision evidence for both controllers, retained configuration and music.

**Studio 1.8** · [Compare the four versions](workstation/results-1.8.md). [#66](https://github.com/fantuz/KORG-VOLCA-revival/issues/66) repeats the timing comparison without touching an open project. [#67](https://github.com/fantuz/KORG-VOLCA-revival/issues/67) tests the cost of queuing a prepared performance further ahead. [#68](https://github.com/fantuz/KORG-VOLCA-revival/issues/68) compares releases in a single browser on the same machine. Continue [#57](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) on physical systems with foreground performance and external interfaces.

**Studio 1.7** · [The completed study](workstation/results-1.7.md) includes all six native packages, hosted Chromium and local Windows browsers. The 326.8 ms Chrome callback gap prompted a separate Stage mode for 1.8.

**Studio 1.4** · [#48](https://github.com/fantuz/KORG-VOLCA-revival/issues/48) separates external note profiles from MIDI files. [#49](https://github.com/fantuz/KORG-VOLCA-revival/issues/49) covers live input, learned control and Bridge. [#50](https://github.com/fantuz/KORG-VOLCA-revival/issues/50) measures the shorter scheduling lead. [#51](https://github.com/fantuz/KORG-VOLCA-revival/issues/51) compares other applications and checks each delivery platform.

**Studio 1.6** · [#59](https://github.com/fantuz/KORG-VOLCA-revival/issues/59) adds original FM, NuBass and Drum voices. [#60](https://github.com/fantuz/KORG-VOLCA-revival/issues/60) expands external destinations. [#61](https://github.com/fantuz/KORG-VOLCA-revival/issues/61) follows the [initial lead experiment](workstation/results-1.5.md#a-longer-lead-for-the-first-note). The [1.6 timing results](workstation/results-1.6.md) and [original FM versus FM2 listening file](fm/README.md) are available for follow-up. Next priorities include a user-supplied sample kit, hardware checks of Drum single mode and [playback during long timer gaps](https://github.com/fantuz/KORG-VOLCA-revival/issues/57).

**Studio 1.5** · [#52](https://github.com/fantuz/KORG-VOLCA-revival/issues/52) covers controller maps and [#53](https://github.com/fantuz/KORG-VOLCA-revival/issues/53) covers separate outputs and checks across all songs. [#54](https://github.com/fantuz/KORG-VOLCA-revival/issues/54) compares timing in the browser and packaged builds. The same test exposed missing recording gaps in Firefox, tracked in [#55](https://github.com/fantuz/KORG-VOLCA-revival/issues/55). The [timing study](workstation/results-1.5.md) identified two follow-ups. Test [initial lead and voice preparation](https://github.com/fantuz/KORG-VOLCA-revival/issues/56) separately from [long timer gaps](https://github.com/fantuz/KORG-VOLCA-revival/issues/57). Repeat under editing load and measure MIDI loopback and external sound separately.

**Studio 1.3** · [#44](https://github.com/fantuz/KORG-VOLCA-revival/issues/44) protects the local draft. [#45](https://github.com/fantuz/KORG-VOLCA-revival/issues/45) covers stable web workflows and their limits. [#46](https://github.com/fantuz/KORG-VOLCA-revival/issues/46) keeps native packages in preview. [#47](https://github.com/fantuz/KORG-VOLCA-revival/issues/47) checks repeated regions against a third synthetic service record. Next, investigate what a partial third record could establish while keeping missing ranges explicit. Physical assessment continues under [#9](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

**Studio 1.2 Beta 1** · [#40](https://github.com/fantuz/KORG-VOLCA-revival/issues/40) keeps both versions of a phrase aligned when slowing down or crossing a meter change. [#41](https://github.com/fantuz/KORG-VOLCA-revival/issues/41) shares a set sheet at project tempos. [#42](https://github.com/fantuz/KORG-VOLCA-revival/issues/42) flags repeated data present before the provider calculated any digests. A clean result cannot establish a working restore.

**Studio 1.1 Beta 2** · [#39](https://github.com/fantuz/KORG-VOLCA-revival/issues/39) restored opening a set through the main file picker, added direct [Evening set](https://fantuz.github.io/KORG-VOLCA-revival/#evening) access and extended the [Pages history checks](workstation/history.md).

**Studio 1.1 Beta 1** · [Rehearsal](https://github.com/fantuz/KORG-VOLCA-revival/issues/32) follows tempo changes within a step and repeats the same loop positions. The [click](https://github.com/fantuz/KORG-VOLCA-revival/issues/37) stays out of takes. The [set list](https://github.com/fantuz/KORG-VOLCA-revival/issues/34) keeps copies of songs in performance order. The [pad](https://github.com/fantuz/KORG-VOLCA-revival/issues/33) can feed a live recording. [Synthetic recovery checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/38) compare provider block evidence across captures. No physical restoration has been verified.

**Open software questions** · [MIDI editor compatibility](https://github.com/fantuz/KORG-VOLCA-revival/issues/35) and [small differences across separate browser renders](https://github.com/fantuz/KORG-VOLCA-revival/issues/36). Keep the actual exported WAVs when exact sample identity matters.

**[Studio 1.0](https://github.com/fantuz/KORG-VOLCA-revival/milestone/4) · 13 December 2026.** Studio's shared timing map [#25](https://github.com/fantuz/KORG-VOLCA-revival/issues/25) now drives playback, MIDI, ranging, WAV rendering and cue positions. The [timing test](https://github.com/fantuz/KORG-VOLCA-revival/issues/26) matched six synthetic Bass attacks. [Host checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/24) cover a changing 23-part arrangement. REAPER loaded all 23 sources and matched the reference through the last release. The [paired export check](https://github.com/fantuz/KORG-VOLCA-revival/issues/27) found a zero-filled hole with synthetic data. Continue independent recovery under [#9](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

**Implemented in 1.1 from [earlier publications](workstation/history.md)** · [A/B rehearsal and an isolated click](https://github.com/fantuz/KORG-VOLCA-revival/issues/32) · [Optional pitch and volume pad](https://github.com/fantuz/KORG-VOLCA-revival/issues/33) · [Local search and printable set sheets](https://github.com/fantuz/KORG-VOLCA-revival/issues/34).

**[0.9 milestone](https://github.com/fantuz/KORG-VOLCA-revival/milestone/3) · 13 December 2026.** The [interchange run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49159434522) compares generated music. All 141 MIDI messages survived a software loop. External editors changed controllers and timing, and one dropped the Studio snapshot. Use Sequence only with external editors and save the project separately.

| Work | Tracking |
| --- | --- |
| Stem rendering and MIDI file comparison | [#16](https://github.com/fantuz/KORG-VOLCA-revival/issues/16) · [#20](https://github.com/fantuz/KORG-VOLCA-revival/issues/20) |
| Virtual cable, independent service reads and DAW sessions | [#21](https://github.com/fantuz/KORG-VOLCA-revival/issues/21) · [#22](https://github.com/fantuz/KORG-VOLCA-revival/issues/22) · [#23](https://github.com/fantuz/KORG-VOLCA-revival/issues/23) |
| Further host checks and a shared playback time map | [#24](https://github.com/fantuz/KORG-VOLCA-revival/issues/24) · [#25](https://github.com/fantuz/KORG-VOLCA-revival/issues/25) |

**0.8 tracking · 13 December 2026.** [Milestone 0.8](https://github.com/fantuz/KORG-VOLCA-revival/milestone/2) covers the preview. The [0.7 milestone](https://github.com/fantuz/KORG-VOLCA-revival/milestone/1) records the earlier browser release. Studio releases are independent of instrument firmware.

| Area | Tracking |
| --- | --- |
| Physical MIDI timing and longer DAW files | [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) · [#12](https://github.com/fantuz/KORG-VOLCA-revival/issues/12) |
| Native desktop packages and more complete librarian exchange | [#13](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) · [#14](https://github.com/fantuz/KORG-VOLCA-revival/issues/14) |
| Independent recovery, physical model checks and longer renders | [#9](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) · [#15](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) · [#16](https://github.com/fantuz/KORG-VOLCA-revival/issues/16) |
| Desktop preview, configurable live MIDI and service HEX audit | [#17](https://github.com/fantuz/KORG-VOLCA-revival/issues/17) · [#18](https://github.com/fantuz/KORG-VOLCA-revival/issues/18) · [#19](https://github.com/fantuz/KORG-VOLCA-revival/issues/19) |

**0.6 checkpoint · 13 December 2026.** The [intake form](recovery/intake.html) and [assessment](recovery/assessment.md) keep missing information explicit. No service route has been demonstrated on either instrument. The studio can evolve independently of installation. It records only its own audio. An exported scene is a musical sketch and supplies no hardware evidence.

**0.5 checkpoint · 13 December 2026.** The library preserves Bass notes on skipped pads and Keys chord and motion inputs before emulation. Recordings stay separate. The [recall study](recovery/recall.md) distinguishes incoming controllers, saved sequences and startup behavior. A score that reopens successfully cannot establish hardware recovery.

**13 December 2026 progress.** [Test firmware 03](firmware/performance.md) adds independent Bass group lengths and Keys motion to the MIDI receiver. The [recovery drill](recovery/evidence.md) checks changed flash blocks and the [performance comparison](recovery/timing.md) checks timing. [Service research](recovery/feasibility.md) identifies connection risks and limits of partial verification. Milestone 0.6 remains open pending physical evidence for both controllers and service confirmation for each revision.

**Next for MIDI.** The optional timeout stays off by default. Slow clocks can trigger false stops. Evaluate timing against private recordings when available. Keep oscillator events separate from messages observed on the modified MIDI OUT paths.

**Preserve the panel.** Keep useful defaults, ordinary recall and save, and the printed control meanings. Give each new performance behavior an audible example and a test for leaving that behavior. Model automatic features before considering another key combination.

**Keep recovery work going in parallel.** The 0.6 milestone records the evidence needed for a decision. It does not postpone [independent recovery research](recovery/independent.md). A checksum, a processor feature and a successful return to service are three different findings.

**Keep reference material separate.** Preserve the exact version, test conditions and limits behind each observation. Compare a fresh Start with a [positioned Continue](PRESERVATION.md). Keep the two Monotribes' records separate even when they sound alike.

## Feedback that helps

[Open an issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/new) with the preview name, timestamp, what you heard and what you expected. For example, compare the fifths at 10 and 12 seconds. Would a single bar make the phrase clearer? For a model discrepancy, include a minimal sequence of notes or steps and the expected event order.

Please omit firmware, device dumps, serial numbers, private recordings and credentials. Listening feedback needs no instrument or update.
