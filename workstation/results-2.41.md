# Studio 2.41 · Play Bass and MONOTRIBE directly

[Play VOLCA Bass Solo](https://fantuz.github.io/KORG-VOLCA-revival/bass.html) · [Play MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Playing guide](guide-2.41.md) · [Measurements](observations-2.41.json) · [Reproduce](../DEVELOPMENT.md#studio-241)

**2.41 is available on the web.** Use the standalone instruments without starting a sequencer. They accept MIDI input after you enable it. They send no MIDI. Both run in Web Audio, including the desktop wrappers. Neither is a DAW plug-in. The sounds are original software models with no physical calibration.

## Validation downloads

[Studio 2.36](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.36.0) remains the latest complete release. Both Mac runner types stayed paused. The temporary desktop packages are unsigned. Sign in to GitHub, extract the outer artifact and check the files against [SHA256SUMS-2.41.txt](SHA256SUMS-2.41.txt). Keep the current installation and project backups while testing.

| Download | Contents | Scheduled expiry in UTC |
| --- | --- | --- |
| [Offline web edition](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065071835/artifacts/18371288521) | Extract the inner ZIP and open `bass.html`, `solo.html`, `monotribe.html` or `studio.html`. | 15 January 2027 |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065071835/artifacts/18372135427) | Setup EXE and portable ZIP | 8 January 2027 |
| [Linux amd64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065071835/artifacts/18371288528) | Debian package and portable tar.gz | 8 January 2027 |

The [first build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53064532223) passed its install tests. A [separate replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53064514577/job/164317182715) showed clipped Open and Export buttons in MONOTRIBE Live at 320 px. [The correction](https://github.com/fantuz/KORG-VOLCA-revival/pull/317) puts the instrument links above the buttons on phones. The [new replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065064529) covers 14 widths. The downloads above all use [the corrected revision](https://github.com/fantuz/KORG-VOLCA-revival/tree/d5b92edf6c74f15b3e378d567b8405c0d527b068).

## Playing the instruments

On Bass, choose **Copper stack**. Hold **A**, turn off VCO 3, then move VCO 2 through the pitch center. A slightly detuned pair beats slowly. Choose **Acid slide** and overlap two notes to hear the glide. The three oscillators share a monophonic keyboard. Save a patch to keep the sound without storing a device name. [MIDI mapping and controls](guide-2.41.md#volca-bass-solo) · [Open tuning questions](https://github.com/fantuz/KORG-VOLCA-revival/issues/318)

The extracted offline instruments passed in Chromium. The two deployed Solo pages passed in Chromium and Firefox at five viewport sizes. Both recognized the keyboard and ribbon, filtered incoming channels, followed pitch bend and sustain, released local notes on disconnect, rejected messages from superseded inputs and reopened the saved patch. The tests used simulated ports. Firefox coverage does not establish Web MIDI device support. Start with current desktop Chrome or Edge over HTTPS for a real keyboard.

A Bass probe lost the first of 16 gestures when both MIDI events reached the handler at audio frame zero. Solo now waits for the rendering clock to advance before enabling input. Four fresh Chromium starts captured all 64 attacks and releases. The original missed gesture remains in the evidence.

The [hosted browser checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065075626) and local Chromium, Edge and Firefox captured all 160 attacks and releases over ten additional 16-note tests. The largest observed time from a simulated Note On to the first sample above 0.0001 was 18.67 ms on Bass in hosted Firefox (896 frames at 48 kHz). Release detection includes the sound's decay and 15 ms of quiet. The probe uses the audio clock. It excludes device, driver, speaker and acoustic latency.

## MONOTRIBE sound

**Warmth** adds slow detuning up to ±1.8 cents, asymmetric input saturation and more filter damping under drive. It removes the added DC component before the amplifier. A 2.40 voice file starts at zero Warmth. All six earlier factory presets matched the [previous engine](https://github.com/fantuz/KORG-VOLCA-revival/blob/b8590534ee2f16d3ab5b43986f68ae7fc2a67a0e/monotribe/voice.js) sample for sample for a held note, legato change and release at 44.1, 48 and 96 kHz. That covers 1,692,900 Float32 samples. New files use format 2, so keep an original if you also use 2.40.

| Warmth | Second harmonic relative to 440 Hz | RMS | Mean sample |
| --- | --- | --- | --- |
| 0 | At or below the −120 dB measurement floor | 0.1989 | 0.000000 |
| 47 | −28.23 dB | 0.2073 | −0.000043 |
| 100 | −22.07 dB | 0.2134 | −0.000031 |

[Isolated triangle test](../monotribe/measure241.cjs) at 48 kHz, Drive 35. Higher Warmth increases even harmonics and also changes the level. Match the levels before judging by ear.

[Compare two dry WAV files](guide-2.41.md#compare-two-recordings) on the MONOTRIBE page. The 48 kHz software reference measured a 400 ms attack rise, 102.2 ms to cover 90% of an octave slide and a 675 Hz noise peak. This is a signal measurement. A different recording level, trim or harmonic can move the result. Matching synthetic WAVs exercised all three comparisons. Matched hardware recordings from units A and B are [still needed](https://github.com/fantuz/KORG-VOLCA-revival/issues/310).

## Three sets and nine songs

[Run six shows](test_show241_load.cjs) on one Windows host. Each has 172.5 seconds of music, 144 bars, 90 scene changes, two pauses and 7,404 scheduled voices. The two shared trials start the second browser approximately 2.5 seconds later. Times below follow launch order.

| Windows playback | Wall seconds | Audio seconds | Cumulative shift |
| --- | --- | --- | --- |
| Chromium alone in the harness | 217.397 | 172.800 | 0 ms |
| Chromium then Firefox | 173.308 / 173.297 | 172.800 / 172.808 | 0 / 0 ms |
| Firefox then Chromium | 173.533 / 173.930 | 172.949 / 172.816 | 131 / 0 ms |
| Firefox alone | 173.488 | 172.888 | 83 ms |
| Public site in Chromium | 191.808 | 172.819 | 0 ms |
| Public site in Chromium again | 180.160 | 172.808 | 0 ms |

All eight shows delivered every marker once in order with no late voices. The Firefox shifts began at markers 23 and 139 after callback gaps up to 300 and 293 ms. The six local runs had zero marker offsets against their adjusted timelines. The first public run differed by up to 128 frames and the repeat had no marker offset.

Wall time includes pauses. Other activity coincided with the first Chromium run. The public repeat still took 7.35 seconds longer than its audio clock after the other local tests had ended. The paired runs alone cannot explain the difference. The [elapsed-time investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) stays open. These muted probes cannot establish audible dropouts.

## Edge startup

Two hosted Windows jobs ran four alternating pairs with the Edge window visible and another four pairs headless. Across [the first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53064538610/job/164317271011) and [the second](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065075626/job/164319054675), all 32 starts kept their timelines. One visible short opening placed its second marker 128 frames early at 44.1 kHz, about 2.90 ms. All prepared openings had zero measured marker offset. Keep **Prepare opening** on given the [earlier results on a different PC](results-2.40.md#edge-startup). This test does not resolve the [standard transport restart](https://github.com/fantuz/KORG-VOLCA-revival/issues/57).

## MIDI and preservation

[MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) keeps the old receiver warning after the deadline. Four simulated routes covered clock source and follower, each with and without cancellation. Each produced one attack before disconnect and one after deliberate rearming. Check a disconnected receiver for held notes. [Physical release remains unverified](https://github.com/fantuz/KORG-VOLCA-revival/issues/289).

The Evening set reopened with matching song data in all 18 cases across 2.32, 2.39 and 2.41 in both orders. [Private dated reviews](guide-2.41.md#compare-private-preservation-reviews) keep the observations separate for all 58 positions across seven units. The fixtures check unknown and conflicting entries and refuse swapped aliases. The [research notes](../recovery/research.md) distinguish incoming control data from saved Bass sequences, and startup choices from saved patterns on the two MONOTRIBEs. No hardware read, write or restore took place.

## Windows recovery

The [Windows test](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53064535349/job/164317261209) opened a reader after the first 1,048,576 bytes of the application copy. Both Setup and portable detected sharing violation 32, kept the independent 2.36 snapshot and verified the staged music without promoting the partial application. A retry to a new destination on another volume reproduced the snapshot digest and reopened the project, draft, checkpoint and three samples. The two earlier Setup refusals [still lack an identified owner](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

## Package verification

Both [Windows](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065071835/job/164319043321) and [Linux](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065071835/job/164319043635) passed 683 Node and 109 Python cases. The local Python selection covered 149 cases including recovery. Each hosted build captured all 408 attacks over 54 Chromium and Electron timing results and all 160 minute-long rehearsal probes without a restart or late voice. The two desktop shows each delivered 144 bars with at most one frame of marker error.

[Windows Setup](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065071835/job/164322315096), [Windows portable](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065071835/job/164322315164) and [both Linux packages](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53065071835/job/164322315127) passed installation, interrupted upgrade from 2.36, rollback, retry, reopening and removal. The tests used disposable profiles and three samples. GitHub skipped release staging by design.

The published pages matched the checked-in Studio, both Solo pages, MONOTRIBE Live and the virtual restore tool. The Windows ZIP and both Linux packages contained the same four music pages. The offline ZIP uses local links. All 216 member checksums matched, and the local rebuild reproduced the downloaded ZIP byte for byte. The Setup EXE was checked against its installation receipt. [Run the checks locally](../DEVELOPMENT.md#studio-241).
