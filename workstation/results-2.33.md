# Studio 2.33 measurements

[Release](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.33.0) · [Field guide](guide-2.33.md) · [Offline check](check_release233.cjs) · [Roadmap](roadmap-2.40.md) · [2.32 comparison](results-2.32.md)

The [release build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902265450) delivered all 2,880 scheduled markers. The [separate Mac comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51905629162) exposed delayed starts and late voices that a single release run would have missed. These are muted software tests. They cannot measure a cable, physical synthesizer, speaker or acoustic latency.

## Intel startup

[Both Intel jobs](paired-2.33.json) used the released 2.32 app and the 2.33 package from [3a9f777](https://github.com/fantuz/KORG-VOLCA-revival/commit/3a9f7777cd0334ab19a3cdda53156f13cee710b5). Each fresh profile played the same score. Every host compared four prepared dense pairs, two prepared sparse pairs and two cold dense pairs in each runtime, alternating version order. The second host reversed the order of the first. Each row below pools both hosts. Small samples make the nearest-rank 95th percentile equal to the maximum. Times are in milliseconds.

| Intel runtime | Opening | Version | Trials | Prep median | Play median | Play p95 | Receipt median | Lowest voice margin |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | Prepared dense | 2.32 | 8 | 348.20 | 70.308 | 93.977 | 79.55 | 32.390 |
| Desktop | Prepared dense | 2.33 | 8 | 335.95 | 80.717 | 328.972 | 82.85 | 0.463 |
| Desktop | Prepared sparse | 2.32 | 4 | 313.90 | 63.152 | 81.967 | 70.25 | 12.390 |
| Desktop | Prepared sparse | 2.33 | 4 | 323.60 | 48.290 | 50.642 | 52.90 | 15.293 |
| Desktop | Cold dense | 2.32 | 4 | — | 338.255 | 410.615 | 345.85 | 20.780 |
| Desktop | Cold dense | 2.33 | 4 | — | 316.322 | 341.367 | 345.75 | 32.390 |
| Chromium | Prepared dense | 2.32 | 8 | 185.05 | 52.823 | 56.723 | 58.65 | 9.170 |
| Chromium | Prepared dense | 2.33 | 8 | 203.70 | 52.023 | 53.623 | 58.35 | 26.585 |
| Chromium | Prepared sparse | 2.32 | 4 | 196.40 | 32.581 | 56.931 | 62.35 | 6.585 |
| Chromium | Prepared sparse | 2.33 | 4 | 190.50 | 32.481 | 32.731 | 64.50 | 18.195 |
| Chromium | Cold dense | 2.32 | 4 | — | 271.523 | 349.323 | 274.05 | 32.390 |
| Chromium | Cold dense | 2.33 | 4 | — | 336.823 | 439.923 | 337.35 | 14.975 |

**Prepared dense starts were slower on both Intel desktop hosts.** The first job moved from 53.70 to 67.16 ms by median. The repeat moved from 76.56 to 133.11 ms. Cold dense and prepared sparse desktop medians improved. Cold Chromium got slower. Preparation itself can take hundreds of milliseconds. For a performance with a dense entry, rehearse the cue on the actual output and keep 2.32 available for comparison.

All 64 first signals were measurable and all 592 opening voices were scheduled on time. Eleven Chromium starts returned the worklet message before a clock advance was observed. All desktop starts had both observations. Six of eight 2.33 prepared dense desktop starts and three of eight in Chromium qualified for the shorter 36 ms lead. Eligibility depended on clock behavior. Comparing eligible and ineligible trials cannot isolate the effect of the lead alone.

For prepared dense desktop starts, median time to arm was 2.55 ms in 2.32 and 2.15 ms in 2.33. The mixer threshold stayed within 0.06 ms of its due time. The median interval from mixer to meter grew from 22.70 to 38.31 ms. In 31 of 32 desktop starts across all conditions, the meter first crossed the threshold exactly on a render-block boundary. None of the 32 Chromium starts did. This narrows the location of the extra wait. It leaves the cause open.

The [measurement code](../desktop/mac231.cjs) samples the first threshold crossing on the master bus and at the meter after compression. Play to signal adds the wall time to arm to the number of rendered frames from arm to the second crossing, divided by the sample rate. Receipt is wall time from Play to arrival of the worklet message. The first observed clock advance is an upper bound. A missing reading means the message won the race with the timer.

The [repeat job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51905629162/job/160478992687) contained a 328.972 ms prepared dense desktop start with the original 44 ms fallback. Arming cost 12.6 ms. The first mixer signal arrived 0.059 ms after its scheduled position, followed by a 272.313 ms interval before the meter first crossed the threshold. The message arrived 334.5 ms after Play. The last of twelve voices had only 0.463 ms to spare. On this host all 16 desktop output crossings were on a 128-frame boundary. Dense Chromium crossings followed the mixer by 5.964 ms.

The field called `limiterMs` spans both the compressor and the analyser path. It does not isolate compressor processing time. A follow-up should measure directly at the compressor output and count silent or missing blocks independently. Keep the existing meter tap as a control. See [#286](https://github.com/fantuz/KORG-VOLCA-revival/issues/286).

### Local Windows control

[Windows observations](local-2.33.json) · [Reproduction driver](browser_pair233.cjs)

Muted Chromium 151 delivered all 640 markers per version in four minute trials each, with no late voices or restarts. Both versions captured all eight first signals. The prepared dense median moved from 51.842 to 47.792 ms. Median preparation took 163.00 and 171.05 ms respectively. The 36 ms path applied on two of four starts. The minimum voice margin moved from 33.333 to 25.333 ms. The two sparse controls were within 0.2 ms of each other by median. Cold dense medians were 211.642 and 205.292 ms. The click result excludes preparation, so warming up is most useful when you can do it before a cue.

## Release and repeat builds

[Release measurements, repeated build and package hashes](timing-2.33.json)

| Host | Short trials | Short markers | Minute markers | Largest gap in a minute | Most wall time lost in a minute |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902265450/job/160468240717) | 48 | 512 | 480 | 215.3 ms | 2,306 ms |
| [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902265450/job/160468240670) | 36 | 272 | 480 | 421.4 ms | 3,945 ms |
| [Windows](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902265450/job/160468240903) | 54 | 408 | 160 | 35.7 ms | Under 1 ms |
| [Linux](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902265450/job/160468240568) | 54 | 408 | 160 | 38.3 ms | Under 2 ms |

All 192 short trials and eight Balanced minutes kept every marker, with no late voices or restarts. The maximum marker residual was 0.295 ms. The [independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51903233776) repeated all 2,880 markers, including the Live minutes, with no late voices or restarts. Its Intel desktop dense minute took 4,308 ms longer on the wall clock than on the audio clock.

An aligned grid can still run slow. In the release run, Apple silicon Chromium lost 1,186 ms in block 5 with a longest callback of 108 ms. Block 8 lost 1,301 ms with a 421 ms gap. Timing the single longest callback cannot explain all the difference. [Clock investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

## Side-by-side Mac playback

[Job data](paired-2.33.json) · [Study design](../desktop/mac233.cjs) · [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51905629162/job/160478992665) · [Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51905629162/job/160478992706)

Each row combines two dense and two reference Balanced trials on the same machine. The wall minus audio range shows clock progress separately from note timing. The marker count includes late markers.

| Machine | Runtime | Version | Markers | Late voices | Restarts | Wall minus audio (ms) |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Intel | Desktop | 2.32 | 640/640 | 0 | 0 | 128 to 2,922 |
| Intel | Desktop | 2.33 | 640/640 | 0 | 0 | 430 to 1,207 |
| Intel | Chromium | 2.32 | 640/640 | 0 | 1 | 425 to 1,450 |
| Intel | Chromium | 2.33 | 640/640 | 0 | 0 | 86 to 430 |
| Apple silicon | Desktop | 2.32 | 640/640 | 0 | 0 | 39 to 508 |
| Apple silicon | Desktop | 2.33 | 640/640 | 7 | 0 | 0 to 565 |
| Apple silicon | Chromium | 2.32 | 640/640 | 0 | 0 | 7 to 153 |
| Apple silicon | Chromium | 2.33 | 640/640 | 0 | 0 | 0 to 1,095 |

Intel Chromium 2.32 had a 767.4 ms wake gap before step 109. The restart moved the grid by 160.379 ms. Neither 2.33 runtime restarted on either architecture. The hosts saw different pauses in different runs. These trials alone cannot prove how 2.33 would have handled that exact delay.

Apple silicon desktop had a late step 287.5 ms into a scene on its first 2.33 dense pass. After a 226.9 ms callback gap at step 213, six musical voices and one marker arrived 14.167 to 19.500 ms late. The peak marker residual was 19.627 ms. Playback stayed on the original grid. The [offline replay](check_release233.cjs) verifies the recorded arrivals. There is no preceding wake history for that step, so the remaining queue just before the pause is unknown. [#57](https://github.com/fantuz/KORG-VOLCA-revival/issues/57)

The [archived step 319 replay](test_timing233.cjs) exercises an earlier Intel delay. An extra queued step moves the restart to 320 and reduces displacement by 125 ms, from 761.365 to 636.365 ms. A pending launch or a scene boundary blocks this extra commitment. The test supplies observed queue windows and margins. It cannot make a 1,459.3 ms scheduling gap disappear.

## MONOTRIBE overdubs and recovery

[Raw readings](clock-2.33.json) · [Overdub guide](../monotribe/overdub.md) · [Recording evidence](../recovery/research.md)

The local and [published](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) rehearsals each covered 64 internally clocked turns, 64 following input and 32 after Continue. Both completed with no wrong turns, missed samples or clock echoes. The outgoing clock interval deviation at the 95th percentile was 0.336 ms locally and 0.373 ms on Pages. All ports were simulated.

In the [12 fixed-gap trials](compare_clock232.cjs), both 25 ms controls rejoined at each of 45, 52 and 85 ms. The 50 ms path avoided all four shorter rejoins. Both longer pauses still caused a rejoin. The [deterministic tests](../monotribe/test_clock233.cjs) also cover 40 steady tempo, trim and queue combinations, three compensated gaps, and cases where rejoining is required.

The [receiver exercise](../monotribe/scene_receiver_ui.cjs) made seven extended runs and four additional pending-release runs. At incoming pulse 215, local sound stopped around 251 ms after the last pulse. A port without cancellation received the pending release after 1,206–1,207 ms or 2,005–2,006 ms during the four pauses. No attack or release remained outstanding at completion. A held gate during a freeze is still a live risk. [#289](https://github.com/fantuz/KORG-VOLCA-revival/issues/289)

The editor preserved old timelines, reloaded a clip marked **Still saving** and flagged conflicting evidence on A without carrying the warning to B. This was tested locally and on Pages at four widths. [The research note](../recovery/research.md) explains the limits of panel evidence. No physical instrument was queried or restored.

## Installation and locks

[Receipts and interrupted attempts](installations-2.33.json) · [Windows control](windows-2.33.json) · [Lock replay](../desktop/test_locks229.py) · [Recovery guidance](../desktop/install_check.md)

All six native packages passed installation, interruption, rollback to 2.32, retry and removal. The profile snapshot and restored digest matched in each case. [Windows Setup and Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51905640898) were also checked on separate hosts using the same release files. The [Windows control](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902274504) kept the two-second refusal, reported a matching reader during denials, and first read the file successfully at 3,000 ms. Cross-drive recovery passed.

| Release Setup test | Outcome | Last denied read | First free read |
| --- | --- | ---: | ---: |
| [Early diagnostic](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902961123/job/160470527593) | Passed all 12 exits | — | Immediate |
| [Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902265450/job/160478815379) | Passed all 12 exits | — | Immediate |
| [Independent restart](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51905640898/job/160479023363) | Failed at restart | 6,266 ms | 6,516 ms |
| [Separate repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51906223853/job/160480901816) | Failed at open | 7,516 ms | 7,766 ms |
| [Restart retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51905640898/job/160482891570) | Passed all 12 exits | — | Immediate |
| [Open retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51906223853/job/160482910256) | Passed all 12 exits | — | Immediate |

Both failed attempts saw 21 sharing violations on the executable. The editor and metadata were readable immediately. The pre-launch and after-release counts were empty. Two queries bracketed by denied reads in each failure reported one console entry outside the three verified test processes. No matching app process was counted. These observations do not establish who held the file. Both failed checks remain failures. The two-second limit is unchanged. [#171](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)

Windows packages lack publisher signatures. The Mac apps are ad hoc signed without notarization. Keep system protections enabled. Save projects, sets and takes before an upgrade.

## Repeat the checks

* Run `node workstation/check_release233.cjs` to verify the saved measurements, package hashes and trace expectations. Run `python -m unittest desktop.test_locks229` to replay the two unexpected refusals.
* Run `node --test workstation/test_timing233.cjs workstation/test_mac232.cjs workstation/test_reference231.cjs monotribe/test_clock233.cjs` to repeat the scheduling controls.
* For new browser runs with Playwright 1.62.1, use `node desktop/mac233.cjs starts studio.html` and `node monotribe/test_rehearsal_ui.cjs --long`. Use `node monotribe/scene_receiver_ui.cjs docs/monotribe.html --pending` for the known pending-release case.
* [Web compatibility](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902286597) covered Chromium, Firefox and WebKit. [Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51902236893) covered extraction, modification, verification and simulated replay. These exercises do not require physical MIDI or firmware installation.
