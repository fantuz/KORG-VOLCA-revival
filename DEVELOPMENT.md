# Reproducing this checkpoint

## Studio 2.51

```sh
python -m workstation.bundle
python -m monotribe.page
python -m recovery.restore_page
python -m unittest workstation.test_package workstation.test_release recovery.test_partial_rehearsal recovery.test_rehearsal
node recovery/test_restore_ui.cjs
node --test workstation/test_rack251.cjs desktop/test_power.cjs
node workstation/test_rack251_ui.cjs docs/
node workstation/test_rack251_ui.cjs docs/ --firefox
node workstation/test_rack251_ui.cjs docs/ --edge
node monotribe/test_panel_ui.cjs
node workstation/test_long_ui.cjs studio.html --mode=balanced --observe --short-pair --playback-buffer
node workstation/test_long_ui.cjs studio.html --mode=balanced --observe --short-pair
```

Use installed Playwright browsers. For the [arrangement test](workstation/test_rack251_ui.cjs) supply the extracted portable directory with a trailing slash and `--offline` or the published base URL. All inputs are simulated. [Measurements](workstation/results-2.51.md) cover the portable editor and synthetic checks.

## Studio 2.50

```sh
python -m monotribe.page
python -m workstation.bundle
python -m recovery.restore_page
python -m unittest workstation.test_package workstation.test_release desktop.test_locks239 monotribe.test_page
node --test workstation/test_rack250.cjs workstation/test_controllers249.cjs desktop/test_power.cjs
node workstation/test_rack250_ui.cjs docs/
node workstation/test_rack250_ui.cjs docs/ --firefox
node workstation/test_rack250_ui.cjs docs/ --edge
```

Use installed Playwright browsers and the browser edition’s directory with a trailing slash. The extracted ZIP uses `--offline`. The test uses fake MIDI ports, disposable browser storage and a muted destination. Verify [timing and preservation separately](workstation/results-2.50.md).

## Studio 2.49

```sh
python -m monotribe.page
python -m workstation.bundle
python -m recovery.restore_page
node --test workstation/test_controllers249.cjs workstation/test_solo248.cjs
node workstation/test_controllers249_ui.cjs docs/
node workstation/test_controllers249_ui.cjs docs/ --firefox
node workstation/test_controllers249_ui.cjs docs/ --edge
python -m unittest workstation.test_package workstation.test_release desktop.test_install_check recovery.test_fingerprints
python -m desktop.release
python -m workstation.package
```

Use installed Playwright browsers. The UI test supplies two fake input ports and mutes audio after the analyser. For the extracted ZIP, pass the directory containing studio.html with a trailing slash and add `--offline`. See [checks and limitations](workstation/results-2.49.md).

## Studio 2.48

Run from the repository root with the [browser prerequisites](workstation/README.md). The input fixtures are synthetic.

```sh
python -m monotribe.page
python -m workstation.bundle
python -m recovery.restore_page
python -m unittest desktop.test_locks238 desktop.test_install_check workstation.test_package workstation.test_release
node --test workstation/test_solo248.cjs desktop/test_power.cjs
node workstation/test_solo248_ui.cjs docs/
node workstation/test_solo248_ui.cjs docs/ --firefox
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --observe --playback-buffer
```

See [test definitions](workstation/results-2.48.md) for the trim comparison, audio settings and recovery limits.

## Studio 2.47

Regenerate Studio and Solo as below. The browser test loads synthetic takes, checks a replacement input and a narrow display, then compares a continuous render with split stereo blocks at two rates and two start positions. Its only audio destinations are muted or offline.

```sh
node --test workstation/test_solo247.cjs
node workstation/test_solo247_ui.cjs docs/
node workstation/test_solo247_ui.cjs docs/ --firefox
python -m unittest desktop.test_locks238 workstation.test_release workstation.test_package
```

Use `--edge` on Windows or `--offline` with the extracted web directory. See the [measurement definitions](workstation/results-2.47.md).

This is an offline research project. Use a local checkout. The musical models need no credentials, hardware, audio playback, programmer or vendor files. Keep secrets, real unit records, logic traces, firmware and service images out of commits and issues.

## Studio 2.46

Use the [2.43 setup](#studio-243). The editor, Solo instruments and desktop checks share the generated pages. Rebuild them before running the probes.

```sh
python -m monotribe.page
python -m workstation.bundle
python -m recovery.restore_page
node --test workstation/test_solo245.cjs workstation/test_solo246.cjs workstation/test_show240.cjs
node workstation/test_solo246_ui.cjs docs/
node workstation/test_solo246_ui.cjs docs/ --firefox
node workstation/test_solo245_ui.cjs docs/
node workstation/test_set239_ui.cjs studio.html
node monotribe/test_solo_timing_ui.cjs docs/keys-solo.html chromium --wake --observe
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --observe
python -m unittest desktop.test_locks238 desktop.test_locks239 desktop.test_install_check workstation.test_package
```

On Windows add `--edge` to the dual test for installed Edge. Use `--offline` with the extracted directory containing studio.html to block networking. Check both `first` and `final` in every wake observation. Keep failed detections and the module load measurements separate. See [2.46 observations](workstation/results-2.46.md).

## Studio 2.45

Follow the [2.43 setup](#studio-243). Rebuild the standalone instruments and editor together. The frame comparison uses the same tick-to-time mapping as Play. The browser test also opens an actual saved file, plays the worklet and checks rendered PCM separately from the synthetic port fixture.

```sh
python -m monotribe.page
python -m workstation.bundle
python -m recovery.restore_page
node --test workstation/test_solo245.cjs
node workstation/test_solo245_ui.cjs docs/
node workstation/test_solo245_ui.cjs docs/ --firefox
node workstation/test_set239_ui.cjs studio.html
node workstation/test_reserve245_ui.cjs studio.html
python -m unittest desktop.test_locks238 desktop.test_install_check
```

The reserve test deliberately blocks the main thread twice for 45 ms, then for 675 ms. For the two continuous Balanced pairs, retain all four receipts and the order. A test with no extra read cannot measure its benefit. See [2.45 observations](workstation/results-2.45.md).

## Studio 2.44

Use the [2.43 setup](#studio-243) and rebuild the pages after changing either instrument. Check captured sources through the native worklet, editable grid and Project MIDI. The [test notes](workstation/results-2.44.md) describe the two Mac conditions and the [playing guide](workstation/guide-2.44.md) explains the limits.

```sh
python -m monotribe.page
python -m workstation.bundle
python -m recovery.restore_page
python -m desktop.release
python -m workstation.package
python -m unittest desktop.test_locks238 desktop.test_recover_windows workstation.test_package
node --test workstation/test_solo243.cjs workstation/test_solo244.cjs
node workstation/test_solo244_ui.cjs docs/
node workstation/test_solo244_ui.cjs docs/ --firefox
node workstation/test_set239_ui.cjs studio.html
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --observe --no-extra-read
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --observe
```

## Studio 2.43

Use Python 3.12, Node 24 and the Playwright browsers from the workflows. The [results](workstation/results-2.43.md) describe the synthetic inputs and output limits. Generate the companions before bundling Studio.

```sh
python -m monotribe.page
python -m workstation.bundle
python -m recovery.restore_page
python -m desktop.release
python -m workstation.package
node --test workstation/test_solo243.cjs workstation/test_keys242.cjs
node workstation/test_solo243_ui.cjs docs/
node workstation/test_solo243_ui.cjs docs/ --firefox
node monotribe/test_solo_timing_ui.cjs docs/keys-solo.html chromium --wake
node workstation/test_set239_ui.cjs studio.html
node workstation/test_shifts242_ui.cjs firefox --varied
python -m unittest desktop.test_install_check desktop.test_recover_windows desktop.test_locks238 desktop.test_locks239
```

Use the same wake command for bass.html and solo.html with chromium, msedge or firefox. The Electron build smoke test runs the shared Keys observer, separate from clean installation. Inspect unavailable observations explicitly. The varied show check retains bars 23 and 139, adding 370 and 415 ms pauses at 61 and 106. Use the [single release workflow](desktop/RELEASE.md) for all native packages.

## Studio 2.42

The [measurements](workstation/results-2.42.md) list limits and the [playing guide](workstation/guide-2.42.md) explains the controls. Build from the root with Python 3.12 and Node 24. Use Playwright with its Chromium and Firefox browsers for the UI checks. No physical MIDI port is needed.

```sh
python -m monotribe.page
python -m workstation.bundle
python -m workstation.package
python -m unittest desktop.test_handoff desktop.test_install_check desktop.test_recover_windows monotribe.test_page workstation.test_package
node --test workstation/test_keys242.cjs workstation/test_show241.cjs
node keys/measure242.cjs
node monotribe/test_solo_ui.cjs docs/keys-solo.html
node monotribe/test_solo_ui.cjs docs/keys-solo.html --firefox
node workstation/test_shifts242_ui.cjs firefox
```

For the combined build including both Mac architectures see the [release procedure](desktop/RELEASE.md). The versioned instructions below describe earlier checkpoints.

## Studio 2.41

At the 2.41 evidence revision, run `node workstation/check_release241.cjs`. It compares the [observations](workstation/observations-2.41.json) against the site, bar plan, MIDI captures, previous MONOTRIBE sound fingerprints, tone measurements, package digests and installation receipts. To include the [five downloads](workstation/results-2.41.md#validation-downloads), extract only the outer Actions artifacts and pass the containing folder to the checker.

```sh
node workstation/check_release241.cjs build/Studio-2.41-checks
python -m monotribe.page
python -m workstation.bundle
python -m workstation.package
python -m unittest monotribe.test_page workstation.test_package desktop.test_recover_windows recovery.test_source_review recovery.test_fingerprints
node --test workstation/test_show241.cjs workstation/test_show240.cjs workstation/test_show239.cjs
node monotribe/measure241.cjs
```

The following checks use Playwright 1.62.1 with Chromium and Firefox. The Edge comparison needs desktop Edge. The browsers use synthetic ports. The two Solo tests also accept `docs/solo.html`. The timing test takes `chromium`, `firefox` or `msedge` as its final argument.

```sh
node monotribe/test_solo_ui.cjs docs/bass.html
node monotribe/test_solo_ui.cjs docs/bass.html --firefox
node monotribe/test_solo_timing_ui.cjs docs/bass.html chromium
node monotribe/test_solo_timing_ui.cjs docs/solo.html firefox
node monotribe/test_panel_ui.cjs
node monotribe/test_reconnect235_ui.cjs
node workstation/test_set239_ui.cjs studio.html
node workstation/test_projects240_ui.cjs
node workstation/test_edge240_ui.cjs
node workstation/test_edge240_ui.cjs --headed
node workstation/test_show241_load.cjs studio.html
```

The last command runs six shows in four groups. To keep all marker rows, supply a new JSONL file as its second argument. The local project comparison needs the two historical commits named in the test. To reproduce the legacy audio comparison, use the [2.40 voice](https://github.com/fantuz/KORG-VOLCA-revival/blob/b8590534ee2f16d3ab5b43986f68ae7fc2a67a0e/monotribe/voice.js) and the note, legato and release events in the checker. The reference hashes cover raw little-endian Float32 samples for each preset and rate. Audio clock measurements exclude hardware.

## Studio 2.40

At the evidence revision, run `node workstation/check_release240.cjs` from the root. This recomputes the score positions, synth measurements and simulated MIDI cases, then checks the [stored results](workstation/observations-2.40.json), editors, installation receipts and checksum list. To verify the [five temporary downloads](workstation/results-2.40.md#validation-downloads) too, extract the outer Actions archives and place the five files in one folder. Pass it to `node workstation/check_release240.cjs build/Studio-2.40-checks`. The checks need no real devices.

For the [Solo and rehearsal guide](workstation/guide-2.40.md), rebuild both pages from the repository root. The browser tools use Playwright 1.62.1 with its browser engines. The Edge test uses an installed Microsoft Edge. The comparison reads the two pinned historical commits and the built-in Evening set, so it needs a full clone. Browser tests use temporary profiles, muted audio or local taps and simulated MIDI.

```sh
python -m monotribe.page
python -m workstation.bundle
python -m workstation.package
python -m unittest monotribe.test_page desktop.test_recover_windows desktop.test_locks239 recovery.test_source_review recovery.test_fingerprints
node --test workstation/test_show240.cjs workstation/test_show239.cjs
node monotribe/measure_voice240.cjs
node monotribe/measure_expression240.cjs
node monotribe/test_solo_ui.cjs docs/solo.html
node monotribe/test_solo_ui.cjs docs/solo.html --firefox
node monotribe/test_solo_timing_ui.cjs docs/solo.html chromium
node monotribe/test_solo_timing_ui.cjs docs/solo.html firefox
node monotribe/test_solo_timing_ui.cjs docs/solo.html msedge
node monotribe/test_reconnect235_ui.cjs
node workstation/test_projects240_ui.cjs
node workstation/test_set239_ui.cjs studio.html
node workstation/test_edge240_ui.cjs
node workstation/test_edge240_ui.cjs --headed
node workstation/test_benchmark.cjs studio.html --browser=msedge --runs=2 --require-audio
node workstation/test_benchmark.cjs studio.html --browser=firefox --runs=2 --require-audio
node workstation/test_show239_ui.cjs studio.html
node workstation/test_show239_ui.cjs studio.html --browser=firefox
```

The long test now runs three sets with 144 bar markers. Inspect shift, late voices and pause offsets even when every marker arrived. The separate Windows recovery workflow uses two disposable volumes and a controlled second reader. Keep both Mac runner types paused. Use the Windows and Linux validation matrix only.

## Studio 2.39

At the evidence revision run `node workstation/check_release239.cjs` to verify the [stored observations](workstation/observations-2.39.json) against the checked-in editors. See the [results and limits](workstation/results-2.39.md).

To verify the five validation files, put them in one folder after extracting just the outer Actions artifacts. Pass the folder as the final argument, for example `node workstation/check_release239.cjs build/Studio-2.39-checks`. The script matches the [checksums](workstation/SHA256SUMS-2.39.txt) to the build and installation records and reads each package without executing it.

Use the same local tools as 2.38. Run from the repository root with Playwright Chromium installed. Run the long study separately on an idle host.

```sh
python -m workstation.bundle
python -m monotribe.page
python -m workstation.package
python -m unittest desktop.test_locks239 recovery.test_source_review recovery.test_fingerprints
python -m recovery.source_review demo
node --test workstation/test_show239.cjs
node monotribe/restart239.cjs
node monotribe/test_reconnect235_ui.cjs
node workstation/transport239.cjs studio.html
node workstation/test_set239_ui.cjs studio.html
node workstation/test_set239_ui.cjs studio.html --browser=firefox
node workstation/test_show239_ui.cjs studio.html
node workstation/test_open239_ui.cjs studio.html
```

Repeat the set-list and full show checks with the extracted file or Pages URL. For the long study, append `--browser=firefox` or `--browser=msedge` to compare local engines in isolation. The final command uses a local file. It starts eight fresh Edge processes in sequence and alternates immediate playback with 1.5 seconds of settling time. Use `--chromium` for a separate Chromium comparison.

The browser study and Windows ZIP and Linux tar smoke checks share a two-pass fixture. Keep timing observations and failed counts. The three-channel scene test uses archived wake times and a simulated audio clock. It runs without Apple hardware. Keep both Mac jobs and release drafts disabled during the hold.

## Studio 2.38

Run `node workstation/check_release238.cjs` at the evidence revision to verify the [recorded observations](workstation/observations-2.38.json). The [results](workstation/results-2.38.md) describe the controls and limitations.

Apple jobs were paused at this checkpoint. These commands use the current local checkout and muted Chromium with Playwright installed. No MIDI equipment, firmware or Mac runner is involved.

```sh
python -m recovery.restore_page
python -m monotribe.page
python -m workstation.bundle
python -m workstation.package
python -m unittest desktop.test_locks238 recovery.test_source_review recovery.test_fingerprints
python -m recovery.source_review demo
node --test workstation/test_preservation238.cjs monotribe/test_loss238.cjs
node workstation/test_practice238_ui.cjs studio.html
node workstation/render_stalls238.cjs studio.html
node monotribe/scene_receiver_ui.cjs docs/monotribe.html --loss238
node workstation/compare_clock232.cjs --repeat
```

For the paired local study, extract the **unaltered** 2.37 editor from commit `df706121eaa1a666c7e23b1304ae724731469d55`. In a fresh checkout run `node workstation/browser_pair237.cjs path/to/previous.html studio.html --studio238`. Both files are pinned by digest. The fixed 44 ms cases reverse drum order and version order. Two extra pairs retain the normal prepared lead. Use the final two dense pairs to inspect surrounding audio-clock readings. The historical output prefix `mac-238-local-pair` refers to the shared probe code. Record the actual platform separately.

The Windows test fixture uses an independent reader through launch, reopen, reopen and launch on disposable profiles. Only error 32 after a failed gate qualifies for closer observation. Record both ends of a release interval and retain the failed result.

## Studio 2.37

Read the [results](workstation/results-2.37.md) and run `node workstation/check_release237.cjs` at this checkpoint. It checks the retained measurements, both HTML digests, prior package digests, refusals and completed installation receipts. The versioned report covers Windows and Linux. A later editor changes its digest, so use the 2.37 evidence commit to replay this check.

Build both offline editors with `python -m workstation.bundle` and `python -m monotribe.page`. Run `node --test workstation/test_studio237.cjs monotribe/test_release237.cjs`, then `node workstation/test_ranges231_ui.cjs` and `node workstation/compare_clock232.cjs --sweep` with the workflow version of Chromium. The simulated receiver runs separately from the blocked page. Its measurements include timer resolution. Reproduce the Windows Chromium pair with `node workstation/browser_pair237.cjs path/to/2.36/studio.html studio.html` from a fresh build directory. Both editors must match the pinned hashes. This test uses unmodified files and an in-memory order hook with a 44 ms start lead.

[Builds and release policy](desktop/RELEASE.md) keep Windows and Linux checks independent of Mac availability. Use `python -m unittest recovery.test_source_review` for the offline evidence checks.

## Studio 2.36

Use the [release checklist](desktop/RELEASE.md). Run `node --test workstation/test_scene236.cjs monotribe/test_disconnect236.cjs`, `node workstation/test_ranges231_ui.cjs studio.html`, `node monotribe/test_reconnect235_ui.cjs` and `node workstation/compare_clock232.cjs --edits` with the rebuilt pages. For paired measurements run `node workstation/browser_pair236.cjs path/to/2.35/studio.html studio.html` on a quiet host. The [Mac study](.github/workflows/studio-mac-236.yml) uses both packaged editions. Keep inconclusive trials and lock refusals. The [source review](recovery/research.md) separates synthetic cases from optional checks on the private catalog.

## Studio 2.30

Build the editors with `python -m workstation.bundle`, `python -m monotribe.page` and `python -m recovery.restore_page`. Use `python -m desktop.release --update` after changing versions. The [release process](desktop/RELEASE.md) covers staging, linked notes and integrity checks.

| Goal | Local check from the repository root |
| --- | --- |
| Scheduling and evidence | `node --test workstation/test_mac230.cjs workstation/test_matched.cjs workstation/test_stalls.cjs workstation/test_tribe_sync.cjs monotribe/test_scene_take.cjs` |
| Compare clips | `node workstation/test_recordings230_ui.cjs studio.html` checks the two saved worksheets, unchanged projects, rejected files and four viewport widths. |
| Measure the observer | `node workstation/measure_dense230.cjs` compares clock reads and collection on a fixed schedule. Read the [timing notes](workstation/mac-timing-2.30.md). |
| Separate MIDI receiver | `node monotribe/scene_receiver_ui.cjs docs/monotribe.html --long` tests two 1.2 second pauses, Stop and incoming clock loss. |
| Windows replay | `python -m unittest desktop.test_locks229 desktop.test_install_check desktop.test_handoff` and `node --test desktop/test_upgrade_exit.cjs` use offline data. Actual installer tests run on disposable hosted machines. |

The UI checks require Playwright Chromium. The [Intel startup workflow](.github/workflows/studio-intel-230.yml) checks the published Intel disk image digests and editor hashes before running each edition. A fresh process and a fresh user profile isolate each Live start. A process launch includes automation overhead. Treat it separately from recorder measurements. The second mode in each trial is Balanced and always follows Live.

## Studio 2.29

Regenerate the checked-in editors with `python -m workstation.bundle`, `python -m monotribe.page` and `python -m recovery.restore_page`. Run `node --test workstation/test_mac229.cjs workstation/test_tribe_sync.cjs monotribe/test_scene_take.cjs`, then `node workstation/test_comparisons_ui.cjs studio.html` and `node monotribe/test_scene_stalls_ui.cjs` with Playwright and Chromium. Use the [timing procedure](workstation/mac-timing-2.29.md) and the [Intel workflow](.github/workflows/studio-intel-229.yml) for matched comparisons. The Intel workflow verifies the digest of each editor before measurement.

Run `python -m unittest desktop.test_guard_transitions desktop.test_install_check desktop.test_handoff desktop.test_recover_windows workstation.test_package workstation.test_release` before [release](desktop/RELEASE.md). Windows tests include three controls for the prior version. Keep [failed exit observations](desktop/install_check.md#measuring-access-after-an-exit) separate from successful receipts.

## Studio 2.28

Rebuild the three pages as in 2.27. Run `node --test workstation/test_mac228.cjs monotribe/test_scene_take.cjs recovery/test_monotribe_scenes.cjs` and `node monotribe/test_scene_take_ui.cjs`. The [scene take guide](workstation/guide-2.28.md) has a short manual check. Run `python -m unittest desktop.test_guard_transitions desktop.test_install_check desktop.test_handoff workstation.test_package` before the [release and independent recheck](desktop/RELEASE.md). Hosted checks use the actual 2.27 installers. Never submit personal projects or hardware images as fixtures.

Run `node workstation/check_intel228.cjs workstation/intel-2.28.json` to reproduce the [two measured restarts](workstation/intel-2.28.md). While Mac hosts are queued, [Studio installer recheck](.github/workflows/studio-install-recheck.yml) accepts the stable release run ID and `windows_diagnostic=true` to exercise the exact Windows Setup package separately. It requires a successful Windows build on that revision and a single unexpired artifact. Leave the option off for the normal two-host recheck. The diagnostic cannot stage or publish a release.

## Studio 2.27

Run `python -m workstation.bundle`, `python -m recovery.restore_page` and `python -m monotribe.page` after changing their shared project validators. Check `node --test workstation/test_mac227.cjs recovery/test_monotribe_original.cjs monotribe/test_jitter.cjs monotribe/test_scenes.cjs`. Use Playwright Chromium with `node workstation/test_tribe_original_ui.cjs`, `node monotribe/test_jitter_ui.cjs` and `node monotribe/test_scenes_ui.cjs --long`. See the [release procedure](desktop/RELEASE.md) for the read-only workflow and maintainer checks.

## Studio 2.26 and MONOTRIBE Live

After rebuilding the pages, run `node --test workstation/test_tribe_motion.cjs recovery/test_monotribe_motion.cjs`, then `node workstation/test_tribe_motion_ui.cjs` and `node monotribe/test_input_calibration_ui.cjs` with Playwright Chromium. The [rehearsal protocol](monotribe/rehearsal.md) includes short and extended runs. Use [the motion verifier](recovery/monotribe_motion.md) on disposable copies. No physical MIDI port is required.

## Firmware checks and replay

The [live Monotribe tests](monotribe/simulator.md#verify-your-own-loop) use disposable browser profiles and synthetic MIDI ports. After changing `workstation/project.js`, `workstation/samples.js` or `workstation/synth.js`, run `python -m workstation.bundle`, `python -m recovery.restore_page` and `python -m monotribe.page`. [Studio exchange](monotribe/studio.md) embeds the shared validators in their DOM-free mode. The browser test plays three exports in Studio and checks their contents after saving. [Verify Flux events](recovery/monotribe_flux.md) and [review timing logs](recovery/monotribe_offset.md) separately.

Run `node --test workstation/test_native.cjs recovery/test_monotribe_drums.cjs` to compare native playback with original gestures and saved pads. `node workstation/test_native_ui.cjs` checks live scheduling, half-speed cueing, full WAV and stem rendering. The [overdub stress test](monotribe/overdub.md) runs with synthetic clocks and a real local rendering worker. [Calibration checks](monotribe/calibration.md) cover duplicate names, replacement devices, invalid reports and unavailable storage.

The [dual Monotribe experiment](monotribe/simulator.md#verify-your-own-loop) uses the pinned assembler and emulator in `bass/requirements.txt`. Run `python -m monotribe.page` to rebuild the standalone simulator after changes. The replay job checks its generated bytes, pad and ribbon programs, two interpreters, audio, MIDI and browser controls. [Verify a chain](monotribe/performance.md#verify-a-set) or [compare saved sets and paired SYNC worksheets](recovery/monotribe_performance.md). Tests use fake MIDI inputs.

The [four independent jobs](.github/workflows/recovery.yml) use public fixtures. [Research notes](recovery/research.md) list the optional private verification commands. Generate the Pages example from synthetic inputs only. The offline recovery guide needs Node and marked. The browser test uses Playwright with Chromium.

```console
python -m recovery.drill
python -m recovery.restore_page
python -m recovery.rehearsal demo
python -m recovery.fm_slots demo
python -m unittest recovery.test_rehearsal recovery.test_fm_slots recovery.test_coverage_map recovery.test_preservation
python -m recovery.coverage_map demo
python -m workstation.bundle
node workstation/test_preserve_ui.cjs
node workstation/test_archive_ui.cjs
node recovery/test_restore_ui.cjs
python -m firmware.keys_variant --case all
python -m recovery.tracecompare demo
python -m firmware.replay demo
python -m firmware.replay publish-demo
python -m firmware.keys_page
python -m recovery.fm_page
python -m unittest recovery.test_fm_page recovery.test_fm_reader.FMReaderTests
node recovery/test_fm_ui.cjs
python -m firmware.keys_variant
python -m recovery.fingerprints report
python -m unittest firmware.test_keys_variant firmware.test_keys_page recovery.test_kick_reader.KickReaderTests recovery.test_fingerprints
node firmware/test_keys_ui.cjs
python -m unittest firmware.test_replay recovery.test_midilog recovery.test_tracecompare recovery.test_drill recovery.test_review recovery.test_second_reader.SecondReaderTests
node firmware/test_replay_ui.cjs
node recovery/guide.cjs
node --test recovery/test_scenarios.cjs recovery/test_preview.cjs
```

The [virtual restore](recovery/rehearsal.md) uses Python 3.10+ and Node.js 22+ with built-in Web Crypto. CI uses Node 24. Run `python -m recovery.restore_page` to refresh the shared reference script and standalone restore page, then `python -m workstation.bundle` to refresh both Studio copies. Repeat after changing the catalog, rig codec, preservation model or Studio validators. The Librarian tests use generated records only. Set `PYTHON` to a Python executable if `python` is unavailable. The [browser test](recovery/test_restore_ui.cjs) uses only generated data, including a project with embedded audio. Keep any personal backup and its separate receipt private.

The [Keys comparison page](firmware/keys_variant.md) and the [Kick tests](recovery/kick_reader.md) use generated inputs in public CI. To include the private-page UI check, run `python -m firmware.replay run firmware/test_continue.csv --compare-glide --page build/keys.private.html` with a new filename in an existing directory and set `TEST_KEYS_REPLAY` to that path before the replay UI test. Use only the invented test fixture. To verify the actual Kick release locally, run `python -m recovery.kick_reader` and `python -m unittest recovery.test_kick_reader` with the private catalog entry and NumPy available. For [both original FM stages](recovery/fm_reader.md), use `python -m recovery.fm_reader` and `python -m unittest recovery.test_fm_reader`. The byte-for-byte test needs the local 1.07 package. Confirm that the archive test ran before reporting a match.

## Checkpoint results · 14 December 2026

| Check | Result |
| --- | --- |
| Earlier public first run without private archives | 160 Python tests passed, one stock-dependent test skipped. Another 46 passed with the emulator packages. |
| Local suite with the reference packages | 437 Python tests passed, no skips, including archive interchange, private coverage, original FM slots, seven Keys passages, private replay and strict recovery review. |
| [Studio 1.8](workstation/results-1.8.md) | 200 Node tests, 48 paired software timing trials across four versions and 12 offline exports of all 23 stems. Stage covered all six delayed callbacks. |
| [Studio 1.7 Web](workstation/synth.md) | 197 Node tests at release and 198 with the timing report check, 11 historical checks, 34 deployments and 20 distinct bundles. A ten-clip kit survived Project MIDI and a 32-song set. See the [timing runs](workstation/results-1.7.md) and [sample editor](workstation/samples.md). |
| [Studio 1.6 Web](workstation/voices.md) | 178 Node tests, 11 historical checks and 29 previous deployments across 16 bundles. Four voices rendered distinct stereo WAVs. The 23-bar five-Volca preflight counted 787 projected attacks. No hardware needed. |
| [Studio 1.5 Web](workstation/preflight.md) | 161 Node tests, 11 historical checks and 24 prior deployments. Three routes on two simulated ports shared clock timestamps. The three-song check covered 23 bars and 549 attacks. Mobile checks covered local maps, pickup, conflicts, disconnection and timing report export. |
| [1.5 timing](workstation/benchmark.md) | The isolated Windows retest captured all 48 attacks with zero late steps across Edge, Chrome, Chromium and Firefox. One earlier Chrome Balanced run during concurrent tests had one late step and a 174.758 ms worst residual. Windows Playwright WebKit lacked Web Audio. [Comparison and limits](workstation/results-1.5.md). |
| [Studio 1.4 Web](workstation/live.md) | 132 Node tests, 11 historical checks and 23 prior deployments. Mocked ports exercised 16 channels, seven profiles, sustain, knob learning, Bridge control, failed opens, interruption and unplugging. A 91-message sweep produced one undo entry and the expected final stored value. |
| [Live timing](workstation/latency.md) | Six muted Edge runs. All 36 attacks present. Live reduced the measured internal offset, with greater level variation. The UI test simulates a timer stall and checks Stop during warm-up. |
| [Studio 1.3 Web](workstation/distribution.md) | 112 Node tests and 11 historical checks. The Pages audit covered 22 prior deployments, 12 distinct bundles and 454 controls. Chrome, Edge, Chromium and Firefox each rendered a non-silent stereo WAV of 295,470 frames. The Windows WebKit runtime passed file checks with the missing-audio notice. |
| [Draft protection](workstation/test_draft_ui.cjs) | Isolated Edge checks cover conflicting tabs, deletion, restoration, missed notifications, quota, malformed and future drafts, export, keyboard controls and close warnings. |
| [Independent records](recovery/evidence.md#corroborate-repeated-regions) | 69 targeted synthetic tests including eight new cases. No physical evidence or successful restore. |
| [Web](workstation/RELEASE.md) and [desktop](desktop/RELEASE.md) templates | Separate drafts, linked tables and checksums verified using four simulated builders. |
| Previous [Studio release notes](desktop/RELEASE.md) | Four template tests and a local four-runner staging simulation. Verified 56 direct download links across seven releases against the original assets, including all seven SHA-256 lists. |
| [Studio 1.2 Beta 1](workstation/rehearsal.md) | 112 Node checks plus 11 historical checks. Browser checks cover live speed changes and beat navigation, pitch and delay timing, CSV downloads and 20 prior Pages builds. Excel 16.0 for Windows read the synthetic nine-column set sheet with explicit comma and decimal settings. |
| [Repeated regions](recovery/evidence.md#review-repeated-regions) | 4,088 synthetic aligned duplicate pairs across Bass and Keys main and panel files. A finding needs service review. Physical restoration remains unverified. |
| [Studio 1.1 Beta 2](workstation/history.md) | 104 Node checks plus 11 historical checks. Compared nine previous Pages bundles. Verified main Open with the published example, cancellation, invalid songs, a renamed set over 4 MiB, direct example access and MIDI bar count. |
| [Studio 1.1 Beta 1](workstation/README.md#live-tools) | 102 Node checks. A muted browser compared reference and current audio, checked click isolation, verified set file and print layouts and recorded the XY pad through both routes. |
| [Bass and Keys block order](recovery/evidence.md#check-blocks-before-file-assembly) | Synthetic exports agreed with each other. Address-labelled digests exposed swapped blocks on both main and panel controllers. |
| [Studio 1.0 RC2](workstation/history.md) | 91 Node checks. The muted browser suite covered step cueing, tap tempo, MIDI source and fitted timing, range conversion, live recording and multitrack export. |
| [Loaded DAW sessions](workstation/hosts.md) | REAPER 7.86 matched 251,370 frames exactly. LMMS at 1× was within one PCM unit. Ardour read 46 channels. [Workflow results](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49166484731). |
| [Studio 0.9](workstation/README.md) | 77 Node checks across sequencing, audio, MIDI, import, loopback, stems and LMMS. Browser checks include six and 23-track sessions, cancellation and the drum rhythm editor. |
| [External applications](workstation/midi.md#measured-interchange-results) | Eleven MIDI rewrites with differences, one MuseScore Project MIDI timeout, three LMMS test bursts and 141 exact JACK returns. [Workflow results](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49159434522). |
| [Independent service reads](recovery/hexcompare.md) | Seven additional synthetic checks distinguish original conflicts, single observations and coverage gaps from later changes. |
| [Service HEX audit](recovery/hexcheck.md) | Seven synthetic checks including gaps, overlapping records, out-of-range addresses and baseline comparison. |
| [Service offers](recovery/offers.md) | Separate comparisons per provider with independent main and panel evidence. No physical recovery verified. |
| [Independent assessment](recovery/assessment.md) | Eight review tests including separate controller results, pinned evidence, musical gaps and distinct cold starts. Hardware remains unverified. |
| [Live studio](workstation/README.md) | Twelve sequencing tests, six Web Audio voices, project round trips, mobile editor, overdub, scene changes and two stereo WAV takes. |
| [Monotribe synth](monotribe/README.md#five-step-synth) | Seven synth tests including ties and midpoint strikes. A 5/7/8 example returns after 280 positions. |
| [Pattern library](librarian/README.md) | Bass and Keys recall matched all three groupings and all Keys tempo and smoothing combinations. The [offline studio](librarian/studio.html) replays scores after reopening the index. |
| [Monotribe](monotribe/README.md) | All 512 combinations of drum lengths 1–8. The two examples produce 35 and 40 hat strikes in 56 steps. |
| [Test firmware 03](firmware/performance.md) | Independent VCO gates, Flux, motion, dense chord tests and optional timeout. [Listening lab](firmware/session.html) uses 64 positions from all four models. |
| [Test firmware 02](firmware/midi.md) | MIDI transport on both emulated processors. All 16,384 positions checked for each model at normal speed on three active pads. |
| [Test firmware 01](firmware/README.md) | Original Thumb code for a virtual Cortex-M3. Bass and Keys programs build in memory and run through Stop. |
| [Backup verification](recovery/evidence.md) | Synthetic faults detected in all 68 ordinary blocks on each model. Whole-unit recovery remains unverified. |
| [Performance comparison](recovery/timing.md) | Synthetic clock drift and delayed releases measured independently. No physical recordings. |
| Standalone recovery guide | 91 model and symptom combinations passed. Regeneration produced identical HTML. |
| Bass | Classic changes 212 bytes and Groove changes 264. Both match their build records. Normal rollback was rejected in simulation. |
| Keys | 3,025 triad and shift combinations tested. The standalone Thumb selector matched 1,650 voicing cases and a two-pass phrase. |
| Beats and Kick | Trial sub-step pulses, shortened loops, mid-pass edits, live Roll priority and recording bypass. No device images. |
| Hardware | No physical reads, writes, restores or verified independent recovery routes. |

## Prepare Studio release notes

The [web template](workstation/RELEASE.md) and [desktop template](desktop/RELEASE.md) supply the headlines and highlights. Write guide links relative to the repository root from either template, for example `../workstation/rehearsal.md`. The renderer pins them to the appropriate tag.

1. Set the stable version in `workstation/package.py` and the matching stable version in `desktop/package.json` and `desktop/pack.py`. Update the visible labels, offline filename, preview link and native launch assertion. Run `python -m workstation.bundle`.
2. Run `python -m desktop.release --update`. Review both templates and the [download guide](workstation/distribution.md). Keep the table markers. Run `python -m unittest workstation.test_release workstation.test_package`. Each inventory rejects assets from the other edition.
3. Check the [browser suite](.github/workflows/studio-web.yml) on the intended revision. The optional Pages check requires the public site to have updated. Run [packaging](.github/workflows/studio.yml) on main with the draft option. Four builders must agree on the portable ZIP. Staging renders sizes and direct links in `build/WEB-RELEASE.md` and `build/RELEASE.md`. The web draft uses `build/web-review` with one ZIP and its checksum. The desktop draft uses `build/review` with six native packages and a separate list.
4. Review both drafts against the target commit, exact asset names, sizes and hashes. For Studio 2.7 and later publish all seven verified downloads under one stable tag after the browser, installation and recovery checks. Verify the public links and compare the hosted page with the extracted HTML. To reproduce a ZIP, use the release tag because the archive includes documentation.

## First run

Run from the root with Python 3.10 or newer. The scenario test uses Node.js. The prebuilt [recovery guide](recovery/index.html) also opens locally without Node.

```console
python -m bass.groove
python -m keys.phrase
python -m beats.conditions
python -m kick.rolls
python -m rhythm.pulses
python -m librarian demo
python -m monotribe.sequence
python -m monotribe.synth
python -m recovery.assessment demo
python -m recovery.snapshots demo
python -m recovery.evidence demo
python -m recovery.timing demo
python -m unittest -v bass.test_groove keys.test_transpose keys.test_phrase rhythm.test_transport rhythm.test_midi rhythm.test_pulses beats.test_conditions kick.test_rolls ensemble.test_preview recovery.test_snapshots recovery.test_verify recovery.test_evidence recovery.test_timing
python -m unittest -v librarian.test_catalog librarian.test_volca.PatternTests monotribe.test_sequence
python -m unittest -v monotribe.test_synth recovery.test_assessment workstation.test_library
python -m unittest -v monotribe.test_linked recovery.test_offers workstation.test_package
python -m recovery.offers demo
python -m monotribe.linked
node workstation/test_project.cjs
node workstation/test_sound.cjs
node workstation/test_midi.cjs
node workstation/test_ports.cjs
python -m recovery.hexcheck demo
python -m unittest recovery.test_hexcheck recovery.test_hexcompare workstation.test_daw
python -m recovery.hexcompare demo
node workstation/test_loopback.cjs
node workstation/test_stems.cjs
python -m unittest workstation.test_host
node workstation/test_lmms.cjs
node --test workstation/test_beatgrid.cjs
node --test workstation/test_rehearsal.cjs workstation/test_setlist.cjs workstation/test_pad.cjs
node workstation/test_import.cjs
node recovery/test_scenarios.cjs
```

Expect two Bass rhythms, a C–F–Am chord loop, 23 Beats hits and 20 Kick events. The backup demo includes two matching synthetic comparisons and four deliberately rejected bit errors. The optional stock-image test skips without private packages. All 91 combinations of model and symptom should pass. The [backup plan](recovery/independent.md) explains which conclusions are supported.

For an audible comparison, open [the four-pass demo](ensemble/README.md). To regenerate that synthesized example, use `python -m ensemble.preview`. To test the Keys ARM selector alone, install `bass/requirements.txt` and run `python -m unittest -v keys.core.test_core`. This isolated test also works without any vendor file.

## Run the three firmware experiments

Use the same two pinned packages for the gate, transport and performance programs. These tests require no private files. The public first-run count above excludes the optional assembly tests.

```console
python -m pip install -r bass/requirements.txt
python -m firmware.lab
python -m firmware.midi
python -m firmware.performance
python -m unittest -v keys.core.test_core firmware.test_lab firmware.test_midi firmware.test_performance
python -m unittest -v librarian.test_volca.ReplayTests librarian.test_studio
```

Open [the offline transport viewer](firmware/transport.html) and the [listening lab](firmware/session.html) locally. After intentional changes to the programs, review the new musical traces. Run `python -m firmware.viewer` to regenerate the byte examples and `python -m firmware.session` to regenerate the listening score. The tests check both pages and all three generations of build fingerprints.

Run `python -m librarian.studio` to rebuild the public listening page using only the [synthetic records](librarian/example.py). The generator packs, reopens and renders them. Keep personal work under `backups/`. Private listening pages contain the user's draft, including titles, filenames and incomplete notes. Use the [librarian commands](librarian/README.md) to create those separately.

## Rebuild the browser workstation

Use Python 3.10+ and Node.js 24 for development. The portable [studio](studio.html) runs without either. Edit the files in [workstation](workstation/README.md). Regenerate the single HTML file before committing. The builder includes only the named scripts and stylesheet. The library integration tests run Node.js from Python.

```console
python -m workstation.bundle
python -m unittest -v workstation.test_library
python -m workstation.package
```

The optional end-to-end tests use Playwright with Edge installed locally. Set `STUDIO_BROWSER` to change the Playwright Chromium channel and `PYTHON` to select the Python interpreter. Tests use isolated profiles, synthetic music and muted output. The [exchange test](workstation/test_exchange.cjs) checks archive CRCs, every WAV header, session references, MIDI timing, cancellation and private fields. The timing test compares the internal recorder to a fresh offline render.

```console
node workstation/test_browser.cjs
node workstation/test_browser.cjs studio.html
node workstation/test_performance.cjs
node workstation/test_exchange.cjs
node workstation/test_timing.cjs
node workstation/test_timing.cjs studio.html --cold
node workstation/test_timing.cjs studio.html --map
node workstation/test_arrange.cjs studio.html
node workstation/test_source.cjs studio.html
node workstation/test_rehearsal_ui.cjs studio.html
node workstation/test_setlist_ui.cjs studio.html
node workstation/test_pad_ui.cjs studio.html
node workstation/test_draft_ui.cjs studio.html
node --test workstation/test_devices.cjs workstation/test_perform.cjs workstation/test_latency.cjs
node workstation/test_live_ui.cjs studio.html
node workstation/test_latency_ui.cjs studio.html
node workstation/test_timing.cjs studio.html --map --cold
node workstation/test_timing.cjs studio.html --map --cold --live
node workstation/test_stable_web.cjs studio.html --browser=all
node workstation/test_pages.cjs
node --test workstation/test_history.cjs
```

For system tests, run the [interchange workflow](.github/workflows/interchange.yml) manually. It uses a disposable Ubuntu runner with a private dummy server and generated songs only. Inspect the individual comparison files even on a green run. A completed conversion can have lost musical data, and the known MuseScore 3.2.3 snapshot timeout is logged as a warning. The separate [packaging workflow](.github/workflows/studio.yml) launches the desktop program on all four operating system and CPU combinations before staging a release for review.

The import tests use `PYTHON` if set to a Python executable. The performance test injects virtual ports, checks note capture, clock, disconnect, project MIDI and six WAVs, and never requests the machine's real devices. The [packager](workstation/distribution.md) writes a deterministic browser ZIP and checksums under ignored `build/`.

The [mixed-meter host comparison](workstation/hosts.md) generates 23 aligned tracks from a public demo. Use the [timing guide](workstation/timing.md) for the internal performance check. The [paired export example](recovery/hexcheck.md#compare-a-binary-with-its-hex-source) shows how to test a synthetic gap in a conversion.

The 1.1 tests use generated scores only. The rehearsal test compares an audible pinned version with a muted edit and checks that an empty 7/8 recording stays silent while the monitor plays four clicks. The XY test measures the recorded peak before and after opting into the mix. The set test checks print media in the browser without using a printer. Run the tests with separate browser profiles and no physical port permissions.

GitHub Pages publishes only `main /docs`. Run the bundler to refresh both `studio.html` and `docs/index.html` from the same explicit source list. Keep only the generated page and `.nojekyll` there. After deployment, compare the public response bytes with the tracked page and check playback. Keep projects, case records, MIDI files and takes private. Store drafts under `backups/` or `recovery/records/`.

## Full local reproduction

Use a separate Python 3.12 virtual environment. The original test platform is Windows x64. In PowerShell from the repository root run the following setup.

```powershell
python -m venv .venv
$python = ".\.venv\Scripts\python.exe"
& $python -m pip install -r recovery/requirements.txt
```

Use the [catalog](recovery/catalog.json) to identify the manufacturer's release pages. Keep any authorized local archive unchanged at its catalog path under `recovery/`. Check the terms for the relevant software before using it. For example, [KORG's Bass agreement, section 2](https://www.korg.com/us/support/download/software/0/140/4365/) limits backup copies of the licensed program and restricts modification and distribution. These experiments do not establish permission. Multiple-copy preservation advice applies to your own music and records. For the Bass tests set `VOLCA_BASS_WAV` to the unmodified WAV extracted from the 1.02 ZIP. The example assumes it is in the ignored records directory.

```powershell
$env:VOLCA_BASS_WAV = (Resolve-Path .\recovery\records\volcabass_sys_0102.wav).Path
& $python -m recovery.verify
& $python -m unittest discover -v
& $python -m bass.build $env:VOLCA_BASS_WAV
& $python -m bass.build $env:VOLCA_BASS_WAV --profile groove
& $python -m recovery.bass_rehearsal
& $python -m recovery.bass_rehearsal --profile groove
& $python -m recovery.check_signals --compare-aac
```

The full suite assumes the complete archive. For Bass alone use [the Bass build instructions](bass/docs/engineering.md). For other groups see [the archive and test notes](recovery/README.md). Missing tests and skipped fixtures are gaps in coverage. An exact stock or lab hash only establishes file identity. Never play update files as audio.

The Bass builder operates in memory by default. The Classic profile allows four ranges. Groove adds two small ranges in recall mode and cannot be saved by the builder. Both profiles use the same internal lab tag. Compare the candidate hash against the [build record](bass/docs/engineering.md). Any divergence needs review before relying on the earlier emulator results. An updated assembly routine must also pass the gesture, MIDI, release and original behavior tests.

## Regenerate the standalone guide

For documentation changes, edit the Markdown and scenario sources first. The guide was generated with Node.js 24 and marked 17.0.5. Install the renderer locally if needed, then regenerate and check the guide.

```console
npm install --no-save --package-lock=false --ignore-scripts marked@17.0.5
node recovery/guide.cjs
node recovery/test_scenarios.cjs
git diff --check
git status --short
```

Review the generated HTML alongside source changes. Confirm that `recovery/private/`, `recovery/records/`, `.local/` and `build/` stay ignored. The only tracked WAVs are synthesized musical examples generated by the [Classic](bass/preview.py) and [ensemble](ensemble/preview.py) renderers. Never commit an updater, a readback or a populated inventory.

## Listening Preview 01

Open [the player](preview/player.html) locally after cloning, or use the [public listening ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/listening-preview-01). The [release notes](CHANGELOG.md) explain the A/B comparison. The listening ZIP uses the two musical WAV files and two SVG cards, checked against fixed SHA-256 values. The separate field notes embed the model guides, controls, roadmap, engineering notes, recovery research and license.

To reproduce the assets from the tagged source, use the Node and Marked versions above with Python 3.12. No manufacturer files are required.

```console
node preview/test_player.cjs
python preview/package_release.py
```

The simulated player test checks selection, playback boundaries and track switching. The packager validates the links, audio format, approved media hashes and ZIP contents. It writes the ZIP, field notes and an external `SHA256SUMS.txt` in `build/releases/listening-preview-01/`. It refuses to overwrite a different asset. The ZIP also contains an internal checksum list for its extracted files. Archive compression can vary by platform. Use the external checksums to verify the published downloads.

## Where to resume

1. **Bass and Keys recovery.** Review each instrument's [case](recovery/assessment.md) independently. Determine whether an authorized service provider supports a non-destructive export of both controller types and a restore with no working SYNC receiver. Resolve how each revision preserves patterns, calibration and settings. Record evidence per unit privately. No hardware experiments are planned at this checkpoint.
2. **Bass.** Compare the virtual gate deadlines against the actual stock sequencer's release logic and timing. Check staggered pad transitions. A lower touch arriving first may still select a pattern.
3. **Keys.** Compare the virtual Flux resolution, gate timing and motion interpolation with observable stock behavior when available. Keep the panel unchanged.
4. **Beats and Kick.** Check the trial Roll and Stutter intervals, decay and live overrides against future reference recordings. Keep the [other models](README.md) and their recovery assumptions separate.
5. **Monotribe.** Compare the new [synth reference](monotribe/synth.py) against future recordings. Keep linked playback separate from the current A/B test.

## Studio 1.5 checks

Run the complete Node test list in the [build workflow](.github/workflows/studio.yml). With Playwright available, run the following from the repository root. The UI checks use Edge by default. Set `STUDIO_BROWSER=chromium` to use Playwright Chromium.

```console
node workstation/test_maps_ui.cjs studio.html
node workstation/test_multi_ui.cjs studio.html
node workstation/test_benchmark_ui.cjs studio.html
node workstation/test_benchmark.cjs studio.html --browser=chromium --runs=4 --observe
```

The [web workflow](.github/workflows/studio-web.yml) exercises the release file and optionally Pages. Desktop packaging runs four pairs in each launched application. Compare with the four browser pairs on that job’s runner. Retain incomplete measurements and separate operating systems, first launches and scheduling modes. These tests use synthetic MIDI or no devices.

### Reproduce the timing comparison

[Studio 1.5 timing results](workstation/results-1.5.md) include the staged desktop builds, Playwright Chromium on the same runners, and local desktop and browser trials on Windows. Rebuild the summary and run the two experiments from the root.

```console
node workstation/timing_summary.cjs
node workstation/timing_sweep.cjs
node workstation/timing_lead.cjs
```

The last experiment requires Playwright Chromium and a complete HTML bundle. The [manual experiment](.github/workflows/studio-timing.yml) also runs it on Linux. The test changes only the temporary page’s initial lead. Release files stay unchanged.

## Studio 2.25 checks

Use Node 24, Python 3.12, Playwright 1.62.1 and the browsers in the [web workflow](.github/workflows/studio-web.yml). The [release revision](https://github.com/fantuz/KORG-VOLCA-revival/tree/d62d3fa7ae5ea8fbef966ba5d52e73e12cf8c96b) contains the packaged files. The [results](workstation/results-2.25.md) and tests of archived observations live on main. Check the editor against SHA-256 `f340004b8aba2fe37d7b2544ebabae0e4f73b088dc1d07e3d26ef981f5a09466` before interpreting a run.

```sh
python -m unittest recovery.test_label_history recovery.test_range_sources desktop.test_recover_windows
node --test workstation/test_polls225.cjs workstation/test_clock225.cjs workstation/test_intel225.cjs
node workstation/test_first_audio_ui.cjs --live --cold-record --smoke --polls --studio225 studio.html
node workstation/test_clock225_ui.cjs studio.html
node workstation/intel225.cjs workstation/intel-2.25.json
node --test workstation/test_actions225.cjs workstation/test_restarts225.cjs workstation/test_studies225.cjs workstation/test_windows225.cjs workstation/test_intel_results225.cjs
node workstation/test_guide225_ui.cjs
node workstation/test_clocks225_ui.cjs
node workstation/test_worksheet225_ui.cjs
node workstation/test_windows225_ui.cjs
```

For the [cold study](.github/workflows/studio-order-225.yml), omit `--smoke` and launch a separate browser for each `STUDIO_POLL_BLOCK` from 0 to 3. Save the emitted seed. Use `STUDIO_POLL_SEED` with that block to reproduce the order. Software audio timing will vary. The shorter polling schedule can request at most three 4 ms checks near 40 ms. Both arms keep the same cue, 44 ms lead and WAV checks. To time preparation separately replace `--polls` with `--prepared` in the full run. Compare only clicks with independent evidence of the first signal.

For the offline comparison, keep [Studio 2.24](https://github.com/fantuz/KORG-VOLCA-revival/blob/1a509be870387a498df696bf9df1ea7bd09ca92c/studio.html) in `build/editor224/studio.html` with the earlier pinned editors. Run `node workstation/test_rc_continuity.cjs` to test all 21. For the [Windows exercise](.github/workflows/studio-guard.yml), use separate disposable hosted machines. The recovery test uses the pinned 2.24 ZIP and Setup. Never use personal profiles for the interruption fixture.

To publish one stable release, follow [the desktop process](desktop/RELEASE.md). Verify the release image digests before running [the Intel app comparison](.github/workflows/studio-intel-apps-225.yml) and [Apple silicon repetition](.github/workflows/studio-arm-recheck-225.yml). Keep the application revision unchanged until both jobs have started.

## Studio 2.24 checks

Use Node 24, Python 3.12 and the browsers from [the web workflow](.github/workflows/studio-web.yml). The [source revision](https://github.com/fantuz/KORG-VOLCA-revival/commit/1a509be870387a498df696bf9df1ea7bd09ca92c) contains the editor that was used in the release jobs. The [measurement report](workstation/results-2.24.md) on main includes the results and the validation scripts.

```sh
python -m workstation.bundle
python -m desktop.release
python -m workstation.package
python -m unittest desktop.test_install_check desktop.test_recover_windows recovery.test_label_history recovery.test_range_sources workstation.test_package workstation.test_release workstation.test_daw workstation.test_host
node --test workstation/test_gate224.cjs workstation/test_clock224.cjs workstation/test_intel224.cjs workstation/test_actions224.cjs workstation/test_restarts224.cjs workstation/test_studies224.cjs workstation/test_windows224.cjs
node workstation/intel224.cjs --check workstation/intel-probes-2.24.json
node workstation/test_reset224_ui.cjs studio.html --study
node workstation/test_partial_clock_ui.cjs studio.html
node workstation/test_prepare223_ui.cjs studio.html
node workstation/test_clock_restarts224.cjs studio.html --smoke
node workstation/test_guide224_ui.cjs
node workstation/test_worksheet224_ui.cjs
node workstation/test_clocks224_ui.cjs
node workstation/test_windows224_ui.cjs
```

The published packages and all five installation receipts come from [run 50803045320](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803045320) at the pinned source revision. Reassemble the complete run with the same checks as the staging job. Set the source revision for local verification from the recorded run and require split Windows receipts. Confirm all six native digests and the portable ZIP before creating a draft. In the timing files this build is called Repeat. The first build (Hosted) is kept for comparison only.

For the historical editor check, keep the [2.23 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/56122ce4cc184b6243ac3deeead85bf496c8dfee/studio.html) in `build/editor223/studio.html` beside the earlier releases listed in [the continuity script](workstation/test_rc_continuity.cjs). The script checks the SHA-256 of every input before using it. Run `node workstation/test_rc_continuity.cjs` to compare all twenty versions.

Run the [paired cold checks](.github/workflows/studio-order-224.yml) in four fresh Chromium launches. Each rotation uses 80 clicks. Keep Play and Record separate, count unverified onsets and compare the saved PCM onset to an independent observation. The separate preparation experiment uses 40 clicks. The reset study alternates preparation within each group of eight trials. The freeze, writer rejection and device reset are simulated in a muted browser. The [clock experiment](.github/workflows/studio-clock-restarts-224.yml) requires the SHA-256 of the tested editor. The [Intel comparison](.github/workflows/studio-intel-224.yml) runs the old and new editors in both orders. [Intel package comparisons](.github/workflows/studio-intel-apps-224.yml) use the verified image from the draft build and a pinned public release.

Run the [Windows fixture](.github/workflows/studio-guard.yml) on a disposable runner. The [installation checks](.github/workflows/studio.yml) use isolated hosts for two editions of Windows, both Mac architectures and Linux. Never point the fixture at a personal installation. To repeat the [review exercise](recovery/range_sources.md#reconcile-two-review-registers), use fictional histories. Keep personal records out of the repository.

## Studio 2.23 checks

[Source for all seven packages](https://github.com/fantuz/KORG-VOLCA-revival/tree/56122ce4cc184b6243ac3deeead85bf496c8dfee) · [Measurement report](workstation/results-2.23.md) · [Guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/)

Use the [2.22 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/e70aebc9335ea6d1015b7ddf348b4df280b47c85/studio.html) as `previous.html` and the 2.23 editor as `studio.html`. The hosted tests use Node 24, Python 3.12 and Playwright 1.62.1. Keep timing tests serial on each host. Leave MIDI disconnected. Separate synthetic injections from actual measurements.

```sh
python -m unittest recovery.test_label_history recovery.test_range_sources desktop.test_recover_windows
node --test workstation/test_clock223.cjs workstation/test_intel223.cjs workstation/test_cue222.cjs
node workstation/test_prepare223_ui.cjs studio.html
node workstation/test_intel223_ui.cjs previous.html studio.html
node workstation/test_partial_clock_ui.cjs studio.html
node workstation/test_clock_restarts223.cjs studio.html --smoke
node workstation/test_first_audio_ui.cjs --live --cold-record --prepared studio.html
node workstation/test_long_ui.cjs studio.html --full --mode=live --observe
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --observe
```

Set `STUDIO_COLD_ROTATION` to 0, 1, 2 and 3 in turn. Use a fresh browser launch for each invocation. Keep the archive of every attempt. [The cue test](.github/workflows/studio-record-223.yml) instruments the 2.22 editor, while [the paired test](.github/workflows/studio-order-223.yml) compares shipped versions. The timer observer records each nominal deadline. Event creation and dispatch timestamps use the browser clock.

```sh
node workstation/test_first_audio_ui.cjs --live --cold-record --cue-series previous.html
node workstation/test_first_audio_ui.cjs --live --cold-record --studio223 previous.html studio.html
```

The [Mac study](.github/workflows/studio-clock-restarts-223.yml) accepts the lowercase SHA-256 of the editor. The full study must run on Mac. The [Intel comparisons](.github/workflows/studio-intel-223.yml) alternate editor versions. The [Intel desktop job](.github/workflows/studio-intel-apps-223.yml) accepts the source build ID and the published Intel DMG digest from that build. The [Windows preflight](.github/workflows/studio-guard.yml) uses isolated copies and a verified previous portable build. Never fault a real installation.

Recheck archived evidence from the documentation commit using the following commands.

```sh
node --test workstation/test_actions223.cjs workstation/test_restarts223.cjs workstation/test_replay223.cjs workstation/test_windows223.cjs workstation/test_studies223.cjs
node workstation/test_guide223_ui.cjs
node workstation/test_clocks223_ui.cjs
node workstation/test_worksheet223_ui.cjs
node workstation/test_windows223_ui.cjs
```

## Studio 2.22 checks

[Distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/e70aebc9335ea6d1015b7ddf348b4df280b47c85) · [Results](workstation/results-2.22.md) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.22/intel.html)

Use the verified [2.21 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/fec7e98bceacb4e54eb19140a667368ff25e207d/studio.html) as `previous.html` and [2.22](https://github.com/fantuz/KORG-VOLCA-revival/blob/e70aebc9335ea6d1015b7ddf348b4df280b47c85/studio.html) as `studio.html`. Hosted checks use Python 3.12, Node 24 and Playwright 1.62.1. Use a fresh page per click. Keep performance tests serial per host and save every attempt, including incomplete traces.

```sh
python -m unittest desktop.test_guard_transitions desktop.test_install_check recovery.test_label_history recovery.test_range_sources
node --test desktop/test_power.cjs workstation/test_clock222.cjs workstation/test_intel222.cjs workstation/test_cue222.cjs
node workstation/test_record221_ui.cjs studio.html
node workstation/test_onset220_ui.cjs studio.html
node workstation/test_intel222_ui.cjs previous.html studio.html
node workstation/test_clock_restarts222.cjs studio.html
node workstation/test_live_stall_ui.cjs previous.html studio.html studio.html previous.html
node workstation/test_live_stall_ui.cjs --scenario=pair previous.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=none previous.html studio.html
node workstation/test_long_ui.cjs studio.html --full --mode=live --observe
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --observe
node --test workstation/test_studies222.cjs workstation/test_restarts222.cjs workstation/test_actions222.cjs workstation/test_windows222.cjs
node workstation/test_guide222_ui.cjs
node workstation/test_worksheet222_ui.cjs
```

Use the [Record controls](.github/workflows/studio-record-222.yml) and [Play and Record comparison](.github/workflows/studio-order-222.yml) to rotate order across four browser launches. Set `STUDIO_COLD_ROTATION` to 0, 1, 2 and 3 in turn for each command. The first command varies setup order in the earlier editor. The second compares both shipping editors.

```sh
node workstation/test_first_audio_ui.cjs --live --cold-record --factors previous.html
node workstation/test_first_audio_ui.cjs --live --cold-record --studio222 previous.html studio.html
```

The [Mac restart study](.github/workflows/studio-clock-restarts-222.yml) runs direct, controlled and automatic restarts twice per host. Use `CONTROL_ORDER=reverse` for the alternate order. The [Intel browser comparison](.github/workflows/studio-intel-222.yml) alternates editors. The [application comparison](.github/workflows/studio-intel-apps-222.yml) takes a build ID and the verified Intel disk image digest from that commit. Reproduce steps 172 and 373 from [2.19](https://github.com/fantuz/KORG-VOLCA-revival/blob/5a2b6638b4b972ba5c08e1225e4dc77139ebce0e/studio.html) with `test_phase_ui.cjs`, `--studio222` and optionally `--step172`. The [Windows preflight](.github/workflows/studio-guard.yml) runs only on disposable fixtures. Use separate installations to assess release packages.

## Studio 2.21 checks

[Distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/fec7e98bceacb4e54eb19140a667368ff25e207d) · [Results](workstation/results-2.21.md) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.21/intel.html)

Use the unmodified [2.20 HTML](https://github.com/fantuz/KORG-VOLCA-revival/blob/83ab0a82868c19a25a8f946267492178418a1dbc/studio.html) as `previous.html` and [2.21](https://github.com/fantuz/KORG-VOLCA-revival/blob/fec7e98bceacb4e54eb19140a667368ff25e207d/studio.html) as `studio.html`. Hosted tests use Python 3.12, Node 24 and Playwright 1.62.1. Install Chromium including the headless shell. Use a fresh page per click, keep performance tests serial on a given host and retain every partial report.

```sh
python -m unittest desktop.test_guard_transitions desktop.test_install_check recovery.test_label_history recovery.test_range_sources
node --test workstation/test_clock221.cjs workstation/test_intel221.cjs workstation/test_first_audio.cjs workstation/test_long.cjs
node workstation/test_record221_ui.cjs studio.html
node workstation/test_onset220_ui.cjs studio.html
node workstation/test_partial_clock_ui.cjs studio.html
node workstation/test_intel221_ui.cjs previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --cold-record previous.html studio.html
node workstation/test_clock_restarts221.cjs previous.html studio.html
node workstation/test_live_stall_ui.cjs previous.html studio.html studio.html previous.html
node workstation/test_live_stall_ui.cjs --scenario=pair previous.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=none previous.html studio.html
node workstation/test_long_ui.cjs studio.html --full --mode=live --observe
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --observe
node --test workstation/test_studies221.cjs workstation/test_traces221.cjs
node workstation/test_guide221_ui.cjs
node workstation/test_worksheet221_ui.cjs
```

The [cold comparison](.github/workflows/studio-warm-221.yml) interleaves both editions and buttons with 20 attempts per combination. The [Apple silicon order check](.github/workflows/studio-order-221.yml) repeats that command four times. Set `STUDIO_COLD_ROTATION` to 0, 1, 2 and 3 in separate launches. The cycle `0010203112132233` repeats five times per browser. The numbers stand for 2.20 Play, 2.21 Play, 2.20 Record and 2.21 Record respectively before rotating the labels. The four launches cover every ordered pair, including a repeat, with each condition in every slot. Retain the first attempt in each browser without assigning a predecessor.

The [restart comparison](.github/workflows/studio-clock-restarts-221.yml) reuses the browser across eight canceled and reopened trials per host. Set `CONTROL_ORDER=reverse` to alternate edition and delay order. Use `--smoke` for shorter functional checks only. For a [paired application check](.github/workflows/studio-intel-apps-221.yml), supply the release build run and the SHA-256 of its Intel DMG on that same commit. The [browser comparison](.github/workflows/studio-intel-221.yml) alternates both editors on one Intel host.

The earlier step 172 and step 373 comparisons still start from **2.19**. Pass the 2.19 path as the first argument to `test_phase_ui.cjs`, followed by the current editor and `--studio221`. The optional `--step172` flag selects the later observation. Keep [physical checkout](workstation/results-2.21.md#remaining-checks) separate from simulated time and virtual MIDI.

## Studio 2.20 checks

The [distribution revision](https://github.com/fantuz/KORG-VOLCA-revival/tree/83ab0a82868c19a25a8f946267492178418a1dbc) is the source for the published editor and packages. The first clock, start and matched Chromium comparisons used the [timing build](https://github.com/fantuz/KORG-VOLCA-revival/tree/c7d8a9b0b37c945fc3eb26559ec299f683674a5b). The check in `test_studies220.cjs` verifies that restoring just two label assignments reproduces the earlier HTML hash. The correction suppresses the timing label during playback and MIDI Follow, when the detector is off. Use [Studio 2.19](https://github.com/fantuz/KORG-VOLCA-revival/blob/5a2b6638b4b972ba5c08e1225e4dc77139ebce0e/studio.html) as `previous.html`. The [report](workstation/results-2.20.md), guide and evidence checks are on main. The hosted setup uses Python 3.12, Node 24 and Playwright 1.62.1. Install Chromium including the headless shell. Use a display for windowed trials. Keep timing studies serial on a given host. All MIDI and recovery examples use generated material.

```sh
python -m unittest desktop.test_install_check desktop.test_guard_transitions recovery.test_range_sources
node --test workstation/test_phase.cjs workstation/test_recovery220.cjs workstation/test_long.cjs workstation/test_sound.cjs
node workstation/test_phase_ui.cjs previous.html studio.html
node workstation/test_phase_ui.cjs previous.html studio.html --step172
node workstation/test_onset220_ui.cjs studio.html
node workstation/test_scene_transition220_ui.cjs previous.html studio.html
node workstation/test_sparse_probe218_ui.cjs previous.html studio.html
node workstation/test_opening_restart_ui.cjs previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --study220 --cold-series previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --study220 --warm-series previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --study220 --warm-series --sounding previous.html studio.html
node workstation/test_clock_restarts220.cjs previous.html studio.html
node workstation/test_clock_restarts220.cjs previous.html studio.html --pause-study
node workstation/test_mac_browser.cjs previous.html studio.html 2.19 2.20
node workstation/test_intel_stalls_ui.cjs previous.html studio.html
node workstation/test_live_stall_ui.cjs previous.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=pair previous.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=none previous.html studio.html
node --test workstation/test_studies220.cjs workstation/test_traces220.cjs
node workstation/test_guide220_ui.cjs
node workstation/test_intel220_ui.cjs
```

The [Mac comparison](.github/workflows/studio-clock-restarts-220.yml) alternates full scores and markers with and without a preceding cancel. Set `CONTROL_ORDER=reverse` for the other order. `--smoke` shortens the second score to one cycle for a functional check. Keep the original 150-second limit for the full exercise. A clock crossing is measured at a block boundary or interruption, so it only bounds when the change occurred.

The [pause study](.github/workflows/studio-pause-220.yml) keeps both editor hashes pinned and runs only the dense 2.20 score. After cancellation, it alternates immediate restarts with a requested 1.5-second wait. Compare the actual interval from closing the first audio context to opening the second. Keep unfinished clocks in the trial order. The delay applies only to this experiment.

The [Windows preflight](.github/workflows/studio-guard.yml) uses disposable reader processes and text packages. The [real package workflow](.github/workflows/studio.yml) separately exercises upgrades. [Range disputes](recovery/range_sources.md#trace-a-disagreement-to-its-source) can be reviewed with fictional records offline.

## Studio 2.19 checks

Use the [2.19 distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/5a2b6638b4b972ba5c08e1225e4dc77139ebce0e) and fetch [2.18 HTML](https://github.com/fantuz/KORG-VOLCA-revival/blob/1bf06c46b38419f86f231f5ad6ca3faa6f04caf9/studio.html) as `previous.html` in the root. The [evidence and field guide](workstation/results-2.19.md) live on main. Use Python 3.12, Node 24, Playwright 1.62.1 and Chromium. Run browser timings one at a time. The project examples are synthetic and the MIDI callbacks are simulated.

```sh
python -m unittest desktop.test_guard_transitions desktop.test_install_check recovery.test_range_sources
node --test workstation/test_sound.cjs workstation/test_benchmark_units.cjs workstation/test_rehearsal.cjs
node workstation/test_sparse_probe218_ui.cjs previous.html studio.html
node workstation/test_opening_restart_ui.cjs previous.html studio.html
node workstation/test_scene_deadline219_ui.cjs studio.html
node workstation/test_first_audio_ui.cjs --live --study219 --cold-series previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --study219 --warm-series previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --study219 --warm-series --sounding previous.html studio.html
node workstation/test_clock_restarts219.cjs previous.html studio.html
node workstation/test_mac_browser.cjs previous.html studio.html 2.18 2.19
node workstation/test_intel_stalls_ui.cjs previous.html studio.html
node workstation/test_live_stall_ui.cjs previous.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=pair previous.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=none previous.html studio.html
node --test workstation/test_live_stall.cjs workstation/test_studies218.cjs workstation/test_studies219.cjs workstation/test_traces219.cjs
node workstation/test_guide219_ui.cjs
node workstation/test_intel219_ui.cjs
```

For an opposite-order run set `CONTROL_ORDER=reverse` in the environment before repeating the [cancellation test](.github/workflows/studio-clock-restarts-219.yml). Its optional `--smoke` checks one cycle. Keep all eight cycles for timing comparisons. Preserve partial clock records and unverified starts, including attempts that fail the 15-of-20 onset requirement. The disabled cold condition changes preparation only in the harness. The Mac browser comparison requires a display for its windowed trials.

Use [installer preflight](desktop/install_check.md) on a disposable Windows runner for the nine file and stage combinations. The tiny packages exercise file sharing. The separate release workflow checks actual packaged upgrades. Neither test requires connecting a synthesizer. The [range review](recovery/range_sources.md) uses local declarations only.

## Studio 2.18 checks

For matched tests, use the [distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/1bf06c46b38419f86f231f5ad6ca3faa6f04caf9) and save the [previous editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/bf9ed9ced70123feee92b22c8f17496db50d06bf/studio.html) as `previous.html`. Run the data checks, sparse replay and field guide tests from this documentation revision. Use Python 3.12, Node 24, Playwright 1.62.1 and Chromium. Keep timing runs separate, with other applications quiet. These checks use software audio and generated material.

```sh
python -m unittest desktop.test_install_check recovery.test_range_sources
node --test workstation/test_opening.cjs workstation/test_stalls.cjs workstation/test_edit_feedback.cjs workstation/test_rehearsal.cjs
node workstation/test_first_audio_ui.cjs --live --cold-series previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --warm-series previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --warm-series --sounding previous.html studio.html
node workstation/test_intel_stalls_ui.cjs previous.html studio.html
node workstation/test_live_stall_ui.cjs previous.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=pair previous.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=none previous.html studio.html
node workstation/test_edit_feedback_ui.cjs studio.html
node workstation/test_scene_deadline218_ui.cjs studio.html
node workstation/test_sparse_probe218_ui.cjs previous.html studio.html
node --test workstation/test_live_stall.cjs workstation/test_studies217.cjs workstation/test_studies218.cjs
node workstation/test_guide218_ui.cjs
node workstation/test_intel218_ui.cjs
```

The [cold and warm starts](.github/workflows/studio-warm-218.yml), [Intel probes](.github/workflows/studio-intel-218.yml), [paired apps](.github/workflows/studio-intel-apps-218.yml), [Mac browser clocks](.github/workflows/studio-macs-218.yml) and [workload controls](.github/workflows/studio-clock-controls-218.yml) specify the same-host comparisons. The app job requires the exact build artifacts while they are retained on GitHub. The short offline replays use injected delays and can run without Mac hardware. In the sparse test the unmodified restart intentionally reproduces a missing attack. A pass means the control cases agree with the archived trace.

The [restart study](.github/workflows/studio-clock-restarts-218.yml) adds a second controlled comparison. Run `node workstation/test_clock_controls218.cjs --restart` with `CONTROL_ORDER=forward` and again with `CONTROL_ORDER=reverse`. Each run cancels a rehearsal in a fresh browser before restarting immediately or after a two-second wait. Add `--smoke` for a short functional check. This option cannot substitute for a full clock trace.

Use a disposable runner for the [Windows reader and installer tests](.github/workflows/studio-guard.yml). Retain each journal, including failures where access becomes possible after the cutoff. See [results and exceptions](workstation/results-2.18.md) for the measurements.

## Studio 2.17 checks

For a matched run use the [2.17 build source](https://github.com/fantuz/KORG-VOLCA-revival/tree/bf9ed9ced70123feee92b22c8f17496db50d06bf) and copy the [2.16 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/8ebd5ef374b93038674c0f79c0aac76838672696/studio.html) to `build/editor216/studio.html`. Run the retained-data and field guide checks on the documentation revision. Use Python 3.12, Node 24 and Playwright 1.62.1 with Chromium. Time each test separately on a quiet machine. All use internal audio or synthetic inputs.

```sh
python -m unittest desktop.test_install_check recovery.test_range_sources
node --test workstation/test_opening.cjs workstation/test_stalls.cjs workstation/test_edit_feedback.cjs workstation/test_rehearsal.cjs
node workstation/test_first_audio_ui.cjs --live --warm-series build/editor216/studio.html studio.html
node workstation/test_first_audio_ui.cjs --live --warm-series --sounding build/editor216/studio.html studio.html
node workstation/test_live_stall_ui.cjs build/editor216/studio.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=pair build/editor216/studio.html studio.html
node workstation/test_live_stall_ui.cjs --scenario=none build/editor216/studio.html studio.html
node workstation/test_probe_spacing_ui.cjs studio.html
node workstation/test_edit_feedback_ui.cjs studio.html
node --test workstation/test_live_stall.cjs workstation/test_studies216.cjs workstation/test_studies217.cjs
node workstation/test_guide217_ui.cjs
node workstation/test_intel217_ui.cjs
```

To check whether score density or a prior cancellation changes Mac clock speed, run `node workstation/test_clock_controls217.cjs` on a quiet host and again with `CONTROL_ORDER=reverse`. Run `--smoke` for a four-bar functional check only. The [dedicated workflow](.github/workflows/studio-clock-controls-217.yml) preserves interrupted reports without changing the release job's timeout.

The [warm starts](.github/workflows/studio-warm-217.yml), [Mac clocks](.github/workflows/studio-macs-217.yml), [Intel probes](.github/workflows/studio-intel-217.yml) and [paired Intel apps](.github/workflows/studio-intel-apps-217.yml) pin the inputs for each comparison. Use a disposable runner for the [Windows lock cases](.github/workflows/studio-guard.yml). Preserve the failed observer journal even if a fresh host passes. [Results and raw files](workstation/results-2.17.md) distinguish these attempts.

## Studio 2.16 checks

The [distribution checkpoint](https://github.com/fantuz/KORG-VOLCA-revival/tree/8ebd5ef374b93038674c0f79c0aac76838672696) pins the editor, package sources and build tests. The [Mac browser](.github/workflows/studio-macs-216.yml) and [Intel](.github/workflows/studio-intel-216.yml) comparisons check both editor digests before timing. The [paired Intel workflow](.github/workflows/studio-intel-apps-216.yml) also pins the disk images. Runner artifacts expire. The [measurement tables](workstation/results-2.16.md) link to the retained data.

Use Python 3.12, Node 24 and the Playwright Chromium build used by the workflows. Run timing experiments consecutively on an idle machine. For the comparison below, copy the previous editor from the [2.15 distribution commit](https://github.com/fantuz/KORG-VOLCA-revival/tree/8d417fde79d3e6ea9b6bb4ff114cb9294e593c34) to `build/editor215/studio.html`. The checks run with muted audio. No controller or MIDI interface is required.

```sh
python -m unittest desktop.test_install_check workstation.test_package workstation.test_release recovery.test_acquisitions recovery.test_collections_review
node --test workstation/test_opening.cjs workstation/test_stalls.cjs workstation/test_benchmark_units.cjs workstation/test_edit_feedback.cjs
node workstation/test_first_audio_ui.cjs --live build/editor215/studio.html studio.html studio.html build/editor215/studio.html
node workstation/test_live_stall_ui.cjs build/editor215/studio.html studio.html
node workstation/test_edit_feedback_ui.cjs studio.html
node workstation/test_first_audio_ui.cjs --live --warm-series build/editor215/studio.html studio.html
node workstation/test_probe_spacing_ui.cjs studio.html
node --test workstation/test_studies216.cjs
node workstation/test_guide216_ui.cjs
node workstation/test_intel216_ui.cjs
```

The [Windows fixture](.github/workflows/studio-guard.yml) tests short, persistent and denied accesses in a disposable environment. It runs separately from full upgrades. See [Setup diagnostics](desktop/install_check.md) before interpreting a refusal.

## Studio 2.15 checks

The [distribution checkpoint](https://github.com/fantuz/KORG-VOLCA-revival/tree/8d417fde79d3e6ea9b6bb4ff114cb9294e593c34) contains the editor and all package sources. A later [Intel comparison job](.github/workflows/studio-intel-apps-215.yml) uses the 2.14 Intel DMG and the pinned, independently built 2.15 disk image. Hosted artifacts expire. The saved [observations and checks](workstation/results-2.15.md) remain available after expiry.

Use Python 3.12, Node 24 and Playwright Chromium from the repository root. The evidence tests read the archived reports. The browser checks run with muted audio and simulated or disabled MIDI. The Windows guard experiment runs on a disposable hosted machine via [the preflight workflow](.github/workflows/studio-guard.yml).

```sh
python -m unittest desktop.test_install_check workstation.test_package workstation.test_release recovery.test_acquisitions recovery.test_byte_comparison
node --test workstation/test_opening.cjs workstation/test_startup.cjs workstation/test_latency.cjs workstation/test_edit_feedback.cjs workstation/test_multi.cjs desktop/test_power.cjs
node --test workstation/test_studies215.cjs
node workstation/test_edit_feedback_ui.cjs studio.html
node workstation/test_midi_wake_ui.cjs studio.html
node workstation/test_guide215_ui.cjs
node workstation/test_intel215_ui.cjs
```

To reproduce the first-note experiment, place the [2.14 editor](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.14.0) under `build/editor214/` and use the unmodified 2.15 editor in the checkout. Keep normal clicks separate from the two deliberately delayed probes. The timing data uses only synthetic songs.

```sh
node workstation/test_first_audio_ui.cjs --live build/editor214/studio.html studio.html studio.html build/editor214/studio.html
node workstation/test_opening_ui.cjs build/editor214/studio.html studio.html studio.html build/editor214/studio.html
node workstation/test_benchmark.cjs studio.html --browser=chromium --sustained --runs=2 --observe
node workstation/test_long_ui.cjs studio.html --full --mode=live --observe
node workstation/test_edit_latency_ui.cjs studio.html --two-minutes
```

The [Intel browser job](.github/workflows/studio-intel-215.yml) runs both dense and sustained pairs. The [Mac comparison](.github/workflows/studio-macs-215.yml) alternates launches. For a physical output use the [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.15/intel.html) and keep your files private. A restart, a timing trace alignment warning and a slow audio clock are separate observations. Keep all three when reporting a result.

## Studio 2.14 checks

Use `node --test workstation/test_studies214.cjs` in the checkout containing the [published measurements](workstation/results-2.14.md). It checks the saved results offline. The distribution commit precedes the evidence commit. Two test changes followed the build. The Mac browser validator now loads the score before reviewing late probes. A [paired Intel desktop test](.github/workflows/studio-intel-apps-214.yml) checks the released disk images on the same Mac. To repeat the Live minute on your own Mac, use the [Intel comparison worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.14/intel.html).

```sh
python -m workstation.bundle
python -m unittest recovery.test_byte_comparison desktop.test_install_check workstation.test_package workstation.test_release
node --test workstation/test_partial_clock.cjs workstation/test_edit_feedback.cjs workstation/test_multi.cjs desktop/test_power.cjs
node workstation/test_partial_clock_ui.cjs studio.html
node workstation/test_edit_feedback_ui.cjs studio.html
node workstation/test_guide214_ui.cjs
node workstation/test_intel214_ui.cjs
node workstation/test_midi_wake_ui.cjs studio.html
node workstation/test_long_ui.cjs studio.html --full --mode=live --observe
node workstation/test_edit_latency_ui.cjs studio.html --two-minutes
```

The UI tests need Playwright Chromium. They run with muted audio and simulated MIDI. The partial-clock test shortens a timeout only in its own test window. To check real timeout handling, [open the observed Mac partial file](docs/studio-2.14/Partial-macOS-15.json) in **One-minute rehearsal** and expand **Block times**. Keep it separate from validated rehearsal recordings.

To compare editions, use identical unmodified editor files from [2.13](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.13.0) and [2.14](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.14.0). Repeat the two-minute test in 2.14, 2.13, 2.13, 2.14 order. For the short sustained check use `node workstation/test_benchmark.cjs studio.html --browser=msedge --runs=2 --sustained --observe` in the opposite order, then reverse it on Edge and Chromium. The [Mac browser workflow](.github/workflows/studio-macs-214.yml) runs the window and headless comparisons on the same machine. The [Intel study](.github/workflows/studio-intel-214.yml) also compares the first note after pressing Play or Record.

The [Windows preflight](.github/workflows/studio-guard.yml) checks busy files on disposable synthetic fixtures. Verify the [installer and portable jobs](desktop/install_check.md) independently. The [service comparison](recovery/byte_comparison.md) uses fictional declarations. Keep all personal service and firmware files outside the repository.

## Studio 2.13 checks

Run `node --test workstation/test_studies213.cjs` on the checkout containing the [published observations](workstation/results-2.13.md). It checks the study files, installer receipts, Mac disk image hashes and edit counts offline. The tested app commit precedes the evidence commit.

These additional checks use the generated standalone editor. The browser tests need Playwright and Chromium. The MIDI devices are simulated. Run each two-minute session in a foreground browser on an otherwise idle host.

```sh
python -m workstation.bundle
node --test workstation/test_output_clock.cjs workstation/test_queued_phrases.cjs workstation/test_multi.cjs
node workstation/test_output_ui.cjs studio.html
node workstation/test_queued_phrases_ui.cjs studio.html
node workstation/test_edit_latency_ui.cjs studio.html --two-minutes
node workstation/test_reconnect_ui.cjs studio.html
python -m unittest desktop.test_install_check recovery.test_coverage_compare
```

For the earlier queue, use `node workstation/test_queued_phrases_ui.cjs path/to/2.12/studio.html --baseline`. Alternate the two-minute tests in 2.13, 2.12, 2.12, 2.13 order. Compare the recorded onsets with the click times and the repeats. Keep discontinuities and failed attempts visible.

For the fictional service reports, follow the [coverage comparison example](recovery/coverage_compare.md). Keep real records private.

The [short output experiment](.github/workflows/studio-output-213.yml) uses the previous release. The [Intel study](.github/workflows/studio-intel-213.yml) alternates both editors. The [Mac app study](.github/workflows/studio-macs-213.yml) requires the build run ID and verified SHA-256 of each new disk image while the build artifacts remain available. Review all eight blocks of each minute, including the Playback controls. [Windows setup](desktop/install_check.md) requires the final receipt as well as the intermediate checkpoints.

## Studio 2.12 checks

Use `node --test workstation/test_studies212.cjs` to audit the saved [Studio 2.12 results](workstation/results-2.12.md). The [Intel workflow](.github/workflows/studio-intel-212.yml) verifies both standalone editors before the alternating comparisons. The [packaged Mac comparison](.github/workflows/studio-macs-212.yml) runs both releases on each architecture. The two versions share a host within each job.

The [additional setup workflow](.github/workflows/studio-setup-212.yml) uses the original Studio Windows artifacts on Server 2022. It checks both archive digests before running the same installation code on separate machines. The pinned build artifacts expire after seven days. The installer digests and the successful run records remain in the results.

Build the page with `python -m workstation.bundle`. Run the new regressions with simulated MIDI and muted audio. The two-minute test needs an idle host. It reports the time each click reached the audio clock, including any late clicks.

```sh
node --test workstation/test_late_additions.cjs workstation/test_latency.cjs desktop/test_power.cjs
node workstation/test_edit_latency_ui.cjs studio.html --queue
node workstation/test_edit_latency_ui.cjs studio.html --two-minutes
node workstation/test_reconnect_ui.cjs studio.html
python -m unittest desktop.test_install_check recovery.test_coverage_review
```

The [Windows checks](desktop/install_check.md) keep setup and portable logs separate. Keep each receipt with its job ID. See [Mac clock behavior](workstation/clock-stability.md).

## Studio 2.11 checks

To audit [published results](workstation/results-2.11.md) offline use `node --test workstation/test_studies211.cjs workstation/test_performance211.cjs`. To repeat the [idle and restored start study](workstation/resume-2.11.md), run `node workstation/test_resume_ui.cjs studio.html --runs=3` in a quiet environment. Use `node workstation/test_edit_latency_ui.cjs studio.html --two-minutes` for live edits. These tests generate local audio in muted Chromium and require Playwright. The [Intel workflow](.github/workflows/studio-intel-211.yml) checks both editor hashes before alternating the release order.

Rebuild with `python -m workstation.bundle` and `python -m workstation.package`. Run the hosted smoke tests on disposable profiles. Keep portable folders separate from everyday files.

```sh
node --test workstation/test_audio_health.cjs workstation/test_sound.cjs workstation/test_long.cjs
node workstation/test_audio_health_ui.cjs studio.html
node workstation/test_edit_latency_ui.cjs studio.html --queue
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --observe
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --reference --observe
python -m unittest recovery.test_record_reconciliation desktop.test_install_check
```

Keep the test page visible. Compare the silent clock probes alone with the loaded minute on the same machine. In a Mac packaging run, set `STUDIO_LONG_MODE` to `live` or `balanced` to add an Electron minute. See [clock interpretation](workstation/long-rehearsal.md), [interruption handling](workstation/audio-recovery.md) and [upgrade traces](desktop/install_check.md). Keep real board records private.

## Studio 2.10 checks

Rebuild with `python -m workstation.bundle`. Use `node --test workstation/test_startup.cjs workstation/test_long.cjs` and `python -m unittest desktop.test_install_check workstation.test_release workstation.test_package recovery.test_board_records`. With local Playwright and Chromium, run these separately on a quiet host.

```sh
node workstation/test_first_audio_ui.cjs studio.html
node workstation/test_starts_ui.cjs studio.html
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --json=build/rehearsal.json
```

Use a new output filename for each rehearsal. Compare a [cold start](workstation/startup.md) on the same host in both release orders. Keep [one-minute measurements](workstation/long-rehearsal.md) separate from short timing pairs. For [interruption, rollback and retry](desktop/install_check.md) the workflow uses disposable profiles on dedicated runners. A [board record check](recovery/board_records.md) needs no connection to hardware.

Run `node --test workstation/test_studies210.cjs` to audit the published 2.10 timing and installation data without a browser. To measure advance edits in an isolated session, see the [step removal trial](workstation/edit-latency.md). Follow the [comparison procedure](workstation/rc-continuity.md) to check older releases.

If the platform checks pass and the draft step alone fails, see [staging from verified builds](desktop/staging.md).

## Studio 2.9 checks

Build with `python -m workstation.bundle`. Run `node --test workstation/test_first_audio.cjs workstation/test_stalls.cjs workstation/test_starts.cjs` and `python -m unittest desktop.test_install_check workstation.test_release workstation.test_package recovery.test_service_history`. Check [real controls](workstation/first-audio.md) and [repeated stalls](workstation/stalls-2.9.md) with both editors on the same computer. Record injected tests separately. Only the [hosted workflow](desktop/install_check.md) runs native installations and in-place upgrades.

## Studio 2.8 checks

Run `node --test workstation/test_opening.cjs workstation/test_starts.cjs workstation/test_batch_edits.cjs workstation/test_preservation28.cjs` and the matching four `_ui.cjs` scripts after rebuilding. Keep the [injected delay](workstation/intel.md#controlled-audio-experiment) separate from ordinary benchmark data. The older [RC continuity test](workstation/rc-continuity.md) needs three extracted editors, including the pinned Studio 2.7 editor.

Run `python -m unittest desktop.test_install_check workstation.test_package workstation.test_release recovery.test_cold_starts` for local synthetic checks. Use the [release workflow](desktop/RELEASE.md) for actual installations on fresh GitHub hosts. The release job requires [installation receipts](desktop/install_check.md) from the same commit.

## Studio 2.7 checks

Use [the single release template](workstation/RELEASE.md) and [staging notes](desktop/RELEASE.md) for new releases. Studio 2.7 replaces the separate desktop and browser release jobs with one stable tag. The same four runners build and launch native packages. Use the [historical browser audit](workstation/history-2.7.md) for earlier versions.

~~~sh
python -m recovery.restore_page
python -m desktop.release --update
python -m workstation.bundle
node --test workstation/test_route_plan.cjs workstation/test_thin.cjs workstation/test_roll_matches.cjs workstation/test_detail_cycles.cjs
node workstation/test_route_plan_ui.cjs studio.html
node workstation/test_thin_ui.cjs studio.html
node workstation/test_roll_matches_ui.cjs studio.html
node workstation/test_detail_cycles_ui.cjs studio.html
python -m workstation.package
python -m unittest workstation.test_package workstation.test_release
~~~

The browser scripts use synthetic projects, muted Chromium and fake or disabled MIDI. For a hosted check substitute the Pages URL. The staging test uses a temporary four-platform fixture, rejects deliberately undersized packages, then verifies one inventory with a test-only size threshold. Production still checks each native package against the full size floor. Examine the timing data and warnings separately before publishing.

## Studio 2.6 checks

Run these from the repository root. Each browser check uses Playwright Chromium. Substitute the published HTTPS address for studio.html to test Pages.

~~~sh
python -m recovery.restore_page
python -m workstation.bundle
node --test workstation/test_routing_checks.cjs workstation/test_take_merge.cjs workstation/test_rolls.cjs workstation/test_archive_compare.cjs workstation/test_tribe_sync.cjs
node workstation/test_routing_checks_ui.cjs studio.html
node workstation/test_take_merge_ui.cjs studio.html
node workstation/test_rolls_ui.cjs studio.html
node workstation/test_comparisons_ui.cjs studio.html
python -m desktop.release
python -m workstation.package
python -m unittest workstation.test_package workstation.test_release
~~~

Use [the roll fixture](docs/Studio-2.5-rolls.json) for an earlier trace with no per-voice load measurements. New probes record these separately from audible marker timing. For recovery, use synthetic [archive pairs](recovery/archive_compare.md) and the [two-unit example](recovery/tribe_sync.md). Check that closing a comparison while a file is being read prevents a delayed passphrase prompt. Hardware outputs stay off.

## Studio 2.5 checks

Build the app with `python -m workstation.bundle`. Use Node 24, Python with cryptography and Playwright Chromium. All new browser checks support the local file or the live Pages URL. They use synthetic data and muted audio.

```sh
node --test workstation/test_presets.cjs workstation/test_takes.cjs workstation/test_matched.cjs workstation/test_archive_history.cjs recovery/test_tribe_compare.cjs
python -m unittest recovery.test_history recovery.test_open_backup workstation.test_package workstation.test_release
node workstation/test_presets_ui.cjs studio.html
node workstation/test_matched_ui.cjs studio.html
node workstation/test_history_ui.cjs studio.html
node workstation/test_tribe_compare_ui.cjs studio.html
```

For timing comparisons use [the matched study](workstation/timing_compare.md) and check [when the scheduler can prepare a dense step early](workstation/latency.md). The modeled setup costs are synthetic. To check copies independently, follow [the archive history guide](recovery/archive_history.md). Physical restoration and MIDI loopback require separate evidence.

## Studio 2.4 checks

After rebuilding Studio with `python -m workstation.bundle`, run the following from the repository root with Node, Playwright Chromium and Python with cryptography. Browser tests mute audio and use simulated or unavailable MIDI.

```sh
node --test workstation/test_audition.cjs workstation/test_timing_order.cjs workstation/test_inspection.cjs recovery/test_rhythm_compare.cjs
python -m unittest recovery.test_open_backup workstation.test_package workstation.test_release
node workstation/test_audition_ui.cjs studio.html
node workstation/test_timing_order_ui.cjs studio.html
node workstation/test_inspection_ui.cjs studio.html
node workstation/test_rhythm_compare_ui.cjs studio.html
```

Each browser test accepts the live Pages URL in place of the HTML file. [Inspect an archive](recovery/inspection.md) for cross-reader verification and [load the repeated timing study](workstation/timing_compare.md) for workload and playback order. Real MIDI, physical timing, hardware restoration and installer checks remain separate.

## Studio 2.3 checks

Rebuild the bundle before testing. The MIDI study is a generated Type 1 file with two controller tracks, a conductor track, 480 pulses per quarter note and no notes. The [two Intel timing fixtures](workstation/timing_compare.md) are public benchmark pairs with added edition and host labels. Both tests work offline.

```text
python -m workstation.bundle
python -m unittest recovery.test_open_backup workstation.test_package workstation.test_release
node --test workstation/test_daw_automation.cjs workstation/test_timing_compare.cjs workstation/test_archive_tools.cjs recovery/test_record_compare.cjs workstation/test_examples23.cjs
node workstation/test_migration_ui.cjs studio.html
node workstation/test_daw_automation_ui.cjs studio.html
node workstation/test_record_compare_ui.cjs studio.html
node workstation/test_timing_compare_ui.cjs studio.html
```

Use generated files only. Tests keep MIDI routes simulated. See [backup comparison](recovery/migration.md) and the [release checklist](workstation/distribution.md).

## Studio 2.2 checks

With Node 24, Playwright Chromium and the optional Python cryptography package, rebuild the Studio page and the standalone restore page before testing. Use invented records and no physical ports.

```text
python -m workstation.bundle
python -m recovery.restore_page
python -m unittest recovery.test_open_backup workstation.test_package workstation.test_release
node --test workstation/test_automation.cjs workstation/test_archive_tools.cjs recovery/test_instrument_records.cjs
node workstation/test_automation_ui.cjs studio.html
node workstation/test_protected_ui.cjs studio.html
node workstation/test_instrument_records_ui.cjs studio.html
node workstation/test_benchmark.cjs studio.html --browser=chromium --runs=4 --sustained --observe
```

See the [Intel comparison](workstation/intel.md) for controlled fault injection. Keep diagnostic delays separate from normal workload figures. Verify the [independent reader](recovery/protected.md) from the portable archive.

## Studio 2.1 checks

Use the Studio 2.0 build steps below first. With the same Python, Node and Playwright dependencies, run the following additional tests from the repository root.

```sh
node --test recovery/test_instrument_records.cjs workstation/test_fm_timeline.cjs
node workstation/test_checkpoints_ui.cjs studio.html
node workstation/test_instrument_records_ui.cjs studio.html
node workstation/test_fm_takes_ui.cjs studio.html
node workstation/test_benchmark.cjs studio.html --browser=chromium --runs=1 --sustained --observe
```

The [restart test](recovery/crash.md) uses a throwaway profile and terminates only its test renderer. The [sustained probe](workstation/load.md) uses generated audio without an instrument.

## Studio 2.0 checks

Build the rehearsal and Studio together. Run these from the repository root with the existing Python, Node and Playwright setup.

```sh
python -m recovery.restore_page
python -m workstation.bundle
node --test recovery/test_transaction.cjs recovery/test_preview.cjs recovery/test_fm_takes.cjs workstation/test_latency.cjs workstation/test_benchmark_units.cjs
node recovery/test_restore_ui.cjs
node workstation/test_archive_ui.cjs studio.html
node workstation/test_fm_takes_ui.cjs studio.html
python -m desktop.release
python -m unittest workstation.test_package workstation.test_release
```

[Reproduce the timer gap](workstation/stall-recovery.md) separately from hosted timing observations. [Review the recovery limits](recovery/rollback_evidence.md) before interpreting the ten rollback trials.

## Studio 1.8 checks

The [release workflow](.github/workflows/studio.yml) checks each packaged launch and Chromium on the same runner. Each app runs four reference and two dense pairs with Live and two dense pairs with Stage. Run the [cross-version checks](workstation/compare_versions.cjs) separately from other audio or performance work. Fetch the complete history first. Use a fresh output folder to protect earlier trials.

```console
node workstation/compare_versions.cjs --browser=chromium --runs=4 --out=build/versions18
node workstation/compare_versions.cjs --browser=msedge --runs=2 --out=build/versions18
node workstation/timing_summary.cjs build/versions18/chromium.jsonl
node workstation/render_compare.cjs --browser=chromium --runs=3 --stems --json=build/renders18.json 1.5=build/versions18/1.5.html 1.6=build/versions18/1.6.html 1.7=build/versions18/1.7.html 1.8=build/versions18/1.8.html
node workstation/test_latency_ui.cjs studio.html
node workstation/test_benchmark_ui.cjs studio.html
```

Run `python -m workstation.timing_report` to rebuild [the interactive chart](docs/timing.html) from the local and hosted JSON lines. Run `node workstation/test_timing_report.cjs` to check the chart and its mobile controls.

The real-time driver checks the release and Pages bundles for identical bytes and records their SHA-256. It reverses release order and flips which mode runs first on alternate passes. It skips callbacks only during the final group of dense Stage comparisons and records the observed gaps. Use [the simulation](workstation/stage.md) to sweep gap placement. The [offline test](workstation/render_compare.md) measures separate WAV exports.

## Studio 1.7 checks

Use the [native workflow](.github/workflows/studio.yml) for the full Node test list. The [web workflow](.github/workflows/studio-web.yml) covers the editor. Run these after bundling, with Playwright installed.

```console
node workstation/test_studio17_ui.cjs studio.html
node workstation/test_exchange.cjs studio.html
node workstation/timing_summary.cjs workstation/results-1.7.jsonl dense
node workstation/test_samples_ui.cjs studio.html
node workstation/test_synth_ui.cjs studio.html
node workstation/test_benchmark.cjs studio.html --browser=chromium --runs=2 --dense --observe
```

[Prism Circuit](workstation/synth.md) uses generated audio. Tests check the standalone kit against Project MIDI, require eight audible stereo bars and exercise the ten-slot maximum with a 32-song set. [Pages history](workstation/history.md) covers 34 deployments and 20 distinct bundles through the online Star link. The additional DAW check renders all 23 stems twice for the first bar at 120 BPM. Setting just the sampled snare gain to zero left five of six audible stems and all 26 MIDI notes. Keep reference and dense [timing reports](workstation/benchmark.md) separate.

## Studio 1.6 checks

In addition to the [build matrix](.github/workflows/studio.yml), run these tests with Playwright available. The [voice test](workstation/test_voices_ui.cjs) uses a disposable profile and synthetic MIDI. It opens Glass Arcade through the set list, exercises undo, redo, local audition, instrument defaults, the first and second Live starts, four isolated stereo renders and mobile layout. The full editor recording uses the same changing-tempo test as the [benchmark](workstation/benchmark.md).

```console
node --test workstation/test_voices.cjs workstation/test_devices.cjs workstation/test_preflight.cjs
node workstation/test_voices_ui.cjs studio.html
node workstation/test_timing.cjs studio.html --live --cold --map
node workstation/test_benchmark_ui.cjs studio.html
```

The hosted desktop checks render Glass Arcade after a Project MIDI round trip. See [release comparison](https://github.com/fantuz/KORG-VOLCA-revival/issues/61) for the fresh audio clock tests. These checks do not establish hardware timing.

### Public 1.6 examples and timing

The [1.6 timing results](workstation/results-1.6.md) include 56 pairs and the recorded voice setup margins. Run `node workstation/timing_summary.cjs workstation/results-1.6.jsonl` to rebuild the table.

The [FM reference](fm/README.md) and [Glass Arcade](workstation/voices.md) use original synthetic data. The demo WAV came from a muted Chromium offline render of all eight bars of the Project MIDI at 44.1 kHz with a two-second tail. Run `node --test fm/test_reference.cjs workstation/test_examples.cjs` to check the public MIDI bytes, the embedded project, all chord attacks, release encodings and the audio in each bar. These six extra checks cover the published examples separately from the 178 tests in the tagged release.
