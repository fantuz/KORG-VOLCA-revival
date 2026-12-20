# Studio 2.16 timing and installation results

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Field guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.16/) · [Intel Mac worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.16/intel.html) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.16.0) · [Tested source](https://github.com/fantuz/KORG-VOLCA-revival/tree/8ebd5ef374b93038674c0f79c0aac76838672696) · [2.15 results](results-2.15.md)

## What changed for a performer

- **Play after a preview** reached the first audio sample roughly 20 ms sooner on Windows and on the first Intel host. In a separate 160-click comparison, the median went from 51.31 to 30.84 ms. Each edition had one late chord on Intel. The 2.16 maximum was slightly higher.
- **Late notes** can still occur. A temporary extension protected a busy local roll after an injected warning. It cannot fix a step that is already overdue. The first windowed Intel run restarted twice on each release.
- **Deferred edits** now show what the scheduler did on the next visit. All 140 new notes in the local 2.16 sessions sounded on the same pass. The browser observed the output of a generated song. A scheduler read on its own cannot prove that a note sounded.
- **Upgrades** still stop on files held open through the full check. A 906 ms sharing conflict cleared in the Windows preflight. Confirm that the application is closed and keep a separate backup.

The test runners use virtual audio, generated songs and synthetic or disabled MIDI. These observations do not establish speaker latency, external MIDI delivery, physical sleep recovery or general performance on a particular MacBook. See the [physical checks](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.16/intel.html#preview) for the readings to take on an Intel Mac.

## First Play after preview

The [start test](test_first_audio_ui.cjs) times the Play or Record handler through the first above-threshold audio frame, using a muted Chromium AudioWorklet. For the warm case, the test opens audio and waits until the clock has advanced at least 550 ms. Studio qualifies the same running context at the click, before async preparation. A preview qualifies at 60 ms. The automated trial does not include a preceding note tail.

| Host | Studio | Lead ms | Warm dense Play, two trials ms | First voice margin ms |
| --- | --- | ---: | ---: | ---: |
| Windows | 2.15 | 44 | 51.500 / 51.542 | 33.333 / 33.333 |
| Windows | 2.16 | 24 | 31.042 / 31.042 | 13.333 / 24.000 |
| Intel | 2.15 | 44 | 51.123 / 51.223 | 38.195 / 38.195 |
| Intel | 2.16 | 24 | 30.823 / 30.823 | 18.195 / 18.195 |
| Intel repeat | 2.15 | 44 | 51.223 / 77.160 | 44.000 / -25.660 |
| Intel repeat | 2.16 | 24 | 31.723 / 32.423 | 24.000 / 12.390 |

A negative margin means the first voice was ready late. All six 2.16 warm starts in this initial group had a positive margin. The minimum was 12.390 ms. [Live](warm-start.md) now allows 24 ms for a running preview clock, 44 ms for a new dense local opening and 12 ms for subsequent Play. Saving 20 ms reduces preparation time by the same amount. A fresh dense clock still has a 40 ms target age plus 44 ms lead. Timing mode, MIDI routing, Overdub, first Record and sparse controls matter.

Each cell below is a median in milliseconds, 2.15 → 2.16. Each host contributed two clicks per Live condition and four per Balanced condition in each edition. Order was A B B A in Live, with both A B B A and B A A B in Balanced. Cold results moved in both directions even in conditions whose budget was unchanged.

| Mode · action · context · chord | Windows | Intel Mac | Intel Mac repeat |
| --- | ---: | ---: | ---: |
| Live · Play · cold · sparse | 167.8 → 142.9 | 222.5 → 128.8 | 164.7 → 171.8 |
| Live · Play · cold · dense | 140.9 → 150.5 | 172.9 → 141.1 | 306.6 → 167.3 |
| Live · Play · warm · sparse | 32.0 → 31.6 | 31.5 → 31.1 | 34.2 → 31.3 |
| Live · Play · warm · dense | 51.5 → 31.0 | 51.2 → 30.8 | 64.2 → 32.1 |
| Live · Record · cold · dense | 143.5 → 152.5 | 257.4 → 163.8 | 246.3 → 222.2 |
| Balanced · Play · cold · sparse | 202.4 → 214.5 | 454.9 → 548.7 | 599.2 → 493.2 |
| Balanced · Play · cold · dense | 320.7 → 304.7 | 483.4 → 593.6 | 514.2 → 616.0 |
| Balanced · Play · warm · sparse | 42.7 → 42.7 | 42.5 → 42.5 | 42.5 → 42.5 |
| Balanced · Play · warm · dense | 135.5 → 135.6 | 135.2 → 135.3 | 135.2 → 135.2 |
| Balanced · Record · cold · dense | 302.1 → 316.6 | 575.9 → 661.8 | 517.7 → 588.2 |

[Windows Balanced clicks](../docs/studio-2.16/First-note-Windows.json) · [Live clicks, Intel controls and injected delays](clicks-2.16.json)

### Repeated warm Play

[Forty clicks per host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50649911464) tested every voice on the first step. The same [test harness](test_first_audio_ui.cjs) ran on local Windows. Each click opened a fresh page. Five blocks of A B B A B A A B gave 20 starts per edition on each host. The 95th percentile uses the nearest rank. Margin is the minimum across all twelve voices on all first steps in that row.

| Host | Studio | Starts | Median ms | p95 ms | Maximum ms | Minimum margin ms | Late chords | Late voices |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Windows | 2.15 | 20 | 51.542 | 51.742 | 52.300 | 33.333 | 0 | 0/240 |
| Windows | 2.16 | 20 | 31.142 | 31.342 | 31.342 | 13.333 | 0 | 0/240 |
| macOS 15 · Apple silicon | 2.15 | 20 | 50.842 | 51.442 | 52.442 | 38.667 | 0 | 0/240 |
| macOS 15 · Apple silicon | 2.16 | 20 | 30.571 | 31.442 | 31.542 | 8 | 0 | 0/240 |
| macOS 26 · Apple silicon | 2.15 | 20 | 51.000 | 52.300 | 52.942 | 28 | 0 | 0/240 |
| macOS 26 · Apple silicon | 2.16 | 20 | 30.742 | 31.442 | 31.742 | 2.667 | 0 | 0/240 |
| macOS 15 · Intel | 2.15 | 20 | 51.323 | 56.836 | 60.923 | -31.465 | 1 | 6/240 |
| macOS 15 · Intel | 2.16 | 20 | 30.823 | 31.323 | 62.945 | -34.05 | 1 | 12/240 |
| All four hosts | 2.15 | 80 | 51.311 | 52.300 | 60.923 | -31.465 | 1 | 6/960 |
| All four hosts | 2.16 | 80 | 30.842 | 31.442 | 62.945 | -34.05 | 1 | 12/960 |

The median fell by about 20 ms on each host. The worst Intel click rose from 60.923 to 62.945 ms. In the one late 2.15 chord, the first voice had 14.975 ms left but the final setup went over budget. In the late 2.16 chord even the first voice missed by 28.245 ms. These are single events on a shared host. A faster median cannot guarantee a clean chord. [All 160 observations](warm-2.16.json)

### Cold controls

[Opening delay replay](test_opening_ui.cjs) holds 34.83 ms in Live and 116.1 ms in Balanced as minimum setup times. The audio quantum determines the measured elapsed time. Both editions retained their dense first-chord protection.

| Mode | Studio | Trials | Elapsed range ms | Shifted first probes | Largest shift ms | Attacks | Late voices |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Live | 2.15 | 6 | 37.333–37.732 | 0 | 0 | 36 | 0 |
| Live | 2.16 | 6 | 37.333–37.732 | 0 | 0 | 36 | 0 |
| Balanced | 2.15 | 6 | 117.333–119.002 | 0 | 0 | 36 | 0 |
| Balanced | 2.16 | 6 | 117.333–119.002 | 0 | 0 | 36 | 0 |

## The missed second probe

One [Intel Electron take](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646974196/job/156279682114) recovered 5 of 6 attacks in dense Balanced playback. The first voice missed by 31.637 ms and the first probe shifted by 141.932 ms. Probe two had 90.421 ms left after setup. The pre-recorder monitor and the WAV both showed signal at that time, with peaks of 0.046525 and 0.046509. Neither supplied a separate second onset. The 91.950 ms WAV interval between above-threshold samples was below the unchanged 100 ms detector requirement.

The worklet reported 12 frame jumps. The WAV and worklet both counted 92,928 frames. Equal lengths cannot settle continuity. The [2.15 Live miss](https://github.com/fantuz/KORG-VOLCA-revival/issues/203) lacks upstream data. The [controlled spacing experiment](probe-spacing.md) shifted only the first note in offline renders and reproduced both counts, 19/20 and 5/6, without any frame jumps. That shows that delayed first probes alone can suffice to merge detections. The experiment does not reconstruct the original WAV or explain what delayed the host.

Both runs stay incomplete. The highest deviation among aligned takes excludes missing or ambiguous matches. Never interpret that peak without the complete and aligned counts. See [how to read the monitor](benchmark.md).

## Mid-song stalls

In the [archived Intel window](mac-browser-2.15.json), step 175 had two late voices after 206.077 and 214.784 ms of cumulative setup. [This replay](test_live_stall_ui.cjs) places those lower bounds on voices 18 and 21 of a corresponding 23-voice roll at step 56. One Kick pitch differs. The test adds a hypothetical 210 ms pause after step 49. The original trace does not establish that an earlier warning occurred. The separate [deterministic test](test_live_stall.cjs) checks the correspondence.

| Host | Studio | Prior gap ms | Roll window ms | Entry margin ms | Minimum margin ms | Late on roll | Late in take | Restarts | Attacks | Capture |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Windows | 2.15 | 217.5 | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Windows | 2.16 | 216.7 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.16 | 215.5 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.15 | 216.2 | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.15 | 220.6 | 208 | 194.692 | -20.093 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.16 | 220.6 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.16 | 225.2 | 400 | 374.646 | 159.862 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.15 | 220.6 | 208 | 197.594 | -17.19 | 2 | 2 | 0 | 20 | ok |

All four 2.15 rolls had two late voices each. All four 2.16 rolls finished on time, with at least 159.862 ms of margin left. These are muted Chromium replays on Windows and Intel. They use the editor from each release.

After a wake of at least 208 ms, 2.16 can look ahead up to 400 ms for busy local Live steps for one second. That can move an edit to the next visit. MIDI routes and armed Overdub are excluded. Longer or unexpected stalls still count, including any re-timings before the roll. [Injected trials and controls](stalls-2.16.json)

## Intel Mac desktop and browser

[One macOS 15 Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50648330698) checks both Intel disk images against their exact package hashes, runs six desktop sessions and alternates four Chromium sessions on the same host. Short counts here cover Live only. Peak uses aligned takes. First margin is the lowest first-voice margin on sustained takes. The remaining columns describe a separate one-minute Live run.

| Engine | Version | Short aligned | Short late | Short peak ms | First margin ms | Elapsed s | Attacks | Late | Restarts | Peak ms | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Desktop | 2.15.0 | 10/10 | 6 | 0.295 | 38.195 | 60.38 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.16.0 | 10/10 | 0 | 0.295 | 38.195 | 60.13 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.16.0 | 10/10 | 0 | 0.295 | 41.098 | 60.76 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.15.0 | 10/10 | 0 | 0.295 | 32.39 | 61.04 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.15.0 | 10/10 | 0 | 0.295 | 38.195 | 60.20 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.16.0 | 10/10 | 3 | 0.295 | 38.195 | 60.13 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.16.0 | 2/2 | 0 | 0.295 | 38.195 | 60.61 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.15.0 | 2/2 | 0 | 0.295 | 38.195 | 60.33 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.15.0 | 2/2 | 0 | 0.295 | 38.195 | 60.31 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.16.0 | 2/2 | 0 | 0.295 | 38.195 | 60.18 | 160 | 0 | 0 | 0.295 | ok |

Both disk images matched the release build hashes. All 30 desktop Live takes per edition aligned with a peak of 0.295 ms. Late voice setups fell from six to three. All ten minutes had 160 detected probes and zero late voices or restarts. These are cold timing tests. They do not evaluate the warm Play change or erase the slower outcomes on other hosts.

[Raw desktop and browser observations](intel-apps-2.16.json) · [Repeat on a physical Intel Mac](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.16/intel.html)

## Mac browser clocks under load

A windowed browser and a headless shell ran both editions on each host. Each percentage compares the sum of audio clock increments with elapsed time for the same four blocks. The result column describes the recording. Check restarts and late voices even when all attacks are present.

| Host | Launch | Studio | Bars 1–16 | Bars 17–32 | Blocks | Elapsed s | Audio s | Attacks | Late voices | Restarts | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| macOS 15 · Apple silicon | headless | 2.15 | 99.9% | 99.9% | 8 | 60.20 | 60.14 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | headless | 2.16 | 98.6% | 100% | 8 | 60.57 | 60.14 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | window | 2.16 | 99.5% | 100% | 8 | 60.29 | 60.14 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | window | 2.15 | 99.7% | 97.8% | 8 | 60.90 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | window | 2.15 | 99.9% | 100% | 8 | 60.16 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | window | 2.16 | 99.6% | 100% | 8 | 60.25 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.16 | 99.2% | 99.3% | 8 | 60.57 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.15 | 99.6% | 98.7% | 8 | 60.64 | 60.14 | 160 | 10 | 0 | ok |
| macOS 15 · Intel | window | 2.15 | 95% | 93.9% | 8 | 63.95 | 60.40 | 160 | 16 | 2 | ok |
| macOS 15 · Intel | window | 2.16 | 88.7% | 96.3% | 8 | 65.52 | 60.52 | 160 | 21 | 2 | ok |
| macOS 15 · Intel | headless | 2.16 | 99.3% | 99.8% | 8 | 60.41 | 60.14 | 160 | 0 | 0 | ok |
| macOS 15 · Intel | headless | 2.15 | 99.8% | 97.8% | 8 | 60.95 | 60.20 | 160 | 9 | 1 | ok |

### Fresh machines

| Host | Launch | Studio | Bars 1–16 | Bars 17–32 | Blocks | Elapsed s | Audio s | Attacks | Late voices | Restarts | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| macOS 15 · Apple silicon | headless | 2.15 | 100% | 100% | 8 | 60.14 | 60.14 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | headless | 2.16 | 99.3% | 100% | 8 | 60.33 | 60.13 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | window | 2.16 | 99.6% | 99.9% | 8 | 60.27 | 60.13 | 160 | 0 | 0 | incomplete |
| macOS 15 · Apple silicon | window | 2.15 | 97.3% | 96.6% | 8 | 62.05 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | window | 2.15 | 99.2% | 100% | 8 | 60.37 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | window | 2.16 | 100% | 98.5% | 8 | 60.60 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.16 | 100% | 100% | 8 | 60.13 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.15 | 98.8% | 98.5% | 8 | 60.93 | 60.13 | 160 | 0 | 0 | ok |
| macOS 15 · Intel | window | 2.15 | 92.4% | 97% | 8 | 63.86 | 60.43 | 160 | 6 | 2 | ok |
| macOS 15 · Intel | window | 2.16 | 96.1% | 98.6% | 8 | 61.93 | 60.28 | 160 | 10 | 1 | ok |
| macOS 15 · Intel | headless | 2.16 | 98.6% | 99.2% | 8 | 60.80 | 60.13 | 160 | 38 | 0 | ok |
| macOS 15 · Intel | headless | 2.15 | 97.9% | 99.3% | 8 | 60.99 | 60.13 | 160 | 13 | 0 | ok |

The two windowed Intel comparisons had four restarts combined on 2.15 and three on 2.16. Both 2.16 windowed runs had more late voices than their corresponding 2.15 runs. The repeat headless Intel run also had 38 late voices in 2.16. In the first windowed trial the largest 2.16 callback gap was 1,009.4 ms, well beyond the 400 ms protection. In the repeat Apple silicon macOS 15 window, all 160 probes were detected on 2.16, but the trace had an offset and remains incomplete. The first group alone would have missed the headless Intel spike and the Apple silicon offset.

[Interactive first group](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.16/#clocks) · [Original readings](mac-browser-2.16.json) · [Second group](mac-repeat-2.16.json)


## Live edits

Open **Live edits** below the grid and filter for deferred changes. Studio tracks the first eligible local queue update or a read at the same scene, part and step. A row can show the scheduled attack count, a changed or disabled step, or why playback stopped before a read. The [unit tests](test_edit_feedback.cjs) and [keyboard checks](test_edit_feedback_ui.cjs) exercise short loops, linked phases, later changes and focus. The history holds 32 entries in the current session.

Four [two-minute muted Chromium runs](test_edit_latency_ui.cjs) used 70 additions and 70 removals each. All 140 additions per edition sounded on the same pass, including 32 already-read additions in 2.16. All 140 removals per edition stayed silent. The third result column is the subset of early additions already read when clicked. The last column counts worklet frame discontinuities. Those are distinct from missed attacks.

| Studio | Same pass | Click before beat | Already read | Removals silenced | Next pass | Controls | Frame jumps |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.16 | 70/70 | 70/70 | 13/13 | 70/70 | 70 | 31 | 92 |
| 2.15 | 70/70 | 70/70 | 14/14 | 70/70 | 70 | 31 | 84 |
| 2.15 | 70/70 | 70/70 | 20/20 | 70/70 | 70 | 31 | 61 |
| 2.16 | 70/70 | 70/70 | 19/19 | 70/70 | 70 | 31 | 107 |

[Onset records](edits-2.16.json) · [How to read the history](edit-feedback.md). [Simulated wake cycles](test_midi_wake_ui.cjs) still passed with stale messages and changing devices. [Physical USB validation](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) remains open.

## Short tests on four host types

Both versions recorded 3,199 of 3,200 attacks. Live alone recovered all 1,360 on 2.16, with 27 late voices compared with 30. Across all modes the late count rose from 31 to 46. All 46 on 2.16 occurred on Intel hosts. A dense Live desktop opening ran out of its 44 ms budget and shifted the first probe by 83.710 ms, taking the aligned Live peak to 83.719 ms. This is a worse observed peak. It was a cold benchmark context and did not take the shorter warm Play path. The observed timings do not establish a general speedup.

Each round contains 96 pairs per edition. The 2.15 observations are from the corresponding [archived rounds](results-2.15.md) on different machines. The engine and mode groups overlap. Peak is the largest absolute residual after removing a common offset from each aligned take. Gap is the longest timer interval, including the recorder tail. Late voices can come from the silent load mix. Attack counts cover the probe track.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.15 | all | 383/384 | 383 | 3199/3200 | 31/72672 | 0 | 11.44 | 885.4 |
| 2.15 | electron | 228/228 | 228 | 1872/1872 | 2/41952 | 0 | 11.44 | 117.8 |
| 2.15 | chromium | 155/156 | 155 | 1327/1328 | 29/30720 | 0 | 0.295 | 885.4 |
| 2.15 | live | 151/152 | 151 | 1359/1360 | 30/29416 | 0 | 10.839 | 885.4 |
| 2.15 | balanced | 192/192 | 192 | 1600/1600 | 1/36336 | 0 | 11.44 | 469.9 |
| 2.15 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 97.2 |
| 2.16 | all | 383/384 | 383 | 3199/3200 | 46/72672 | 0 | 83.719 | 617.8 |
| 2.16 | electron | 227/228 | 227 | 1871/1872 | 35/41952 | 0 | 83.719 | 617.8 |
| 2.16 | chromium | 156/156 | 156 | 1328/1328 | 11/30720 | 0 | 10.862 | 412.5 |
| 2.16 | live | 152/152 | 152 | 1360/1360 | 27/29416 | 0 | 83.719 | 412.5 |
| 2.16 | balanced | 191/192 | 191 | 1599/1600 | 19/36336 | 0 | 20.057 | 617.8 |
| 2.16 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 114.2 |

## Short comparisons on the same machine

Each host alternated editions in A B B A order. The first Windows block briefly overlapped an unrelated muted UI check. The 854 ms gap was in the last block. A second run reversed the order. All three Windows re-timings occurred in Balanced at step 2 or 3. In the repeat a 594.6 ms gap left step 2 overdue by 473.167 ms on 2.16. The new Live guard cannot address this kind of interruption. The repeat also illustrates why the first Windows peak alone would overstate the improvement.

| Study | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Windows · Edge | 2.15 | 8/8 | 8 | 160/160 | 0/5504 | 1 | 620.145 | 854 |
| Windows · Edge | 2.16 | 8/8 | 8 | 160/160 | 0/5504 | 0 | 0.289 | 22.6 |
| Edge repeat | 2.15 | 8/8 | 8 | 160/160 | 0/5504 | 1 | 99.478 | 267 |
| Edge repeat | 2.16 | 8/8 | 8 | 160/160 | 0/5504 | 1 | 508.145 | 594.6 |
| Intel · Chromium | 2.15 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 98.3 |
| Intel · Chromium | 2.16 | 16/16 | 16 | 208/208 | 3/6888 | 0 | 0.295 | 93.4 |
| Intel repeat | 2.15 | 16/16 | 16 | 208/208 | 2/6888 | 0 | 60.499 | 247.7 |
| Intel repeat | 2.16 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 180.8 |

| Test | Data |
| --- | --- |
| Hosted | [Release](../docs/studio-2.16/Hosted-2.15-vs-2.16.json) · [Independent repeat](../docs/studio-2.16/Repeat-2.15-vs-2.16.json) |
| Intel | [First](../docs/studio-2.16/Intel-2.15-vs-2.16.json) · [Second](../docs/studio-2.16/Intel-repeat-2.15-vs-2.16.json) |
| Local Windows | [Edge](../docs/studio-2.16/Windows-2.15-vs-2.16.json) · [Edge reverse order](../docs/studio-2.16/Edge-repeat-2.15-vs-2.16.json) |

## One-minute rehearsals

The local Live and Balanced tests appear first, followed by the release and repeat jobs. Each rehearsal has 448 steps, 160 probes and eight blocks. The dense version schedules 5,504 voices. Focus counts the blocks marked focused. Check clock speed separately from attack count.

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Local Windows x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 36.9 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 42.2 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 43.1 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 38.3 | ok |
| Apple silicon | balanced | 61.08 | 60.22 | 98.6% | 8 | 160 | 0 | 0 | 0.285 | 124.4 | ok |
| Apple silicon Electron | balanced | 61.26 | 60.21 | 98.3% | 0 | 160 | 0 | 0 | 0.285 | 154.8 | ok |
| Apple silicon probes only | balanced | 62.68 | 60.45 | 96.4% | 8 | 160 | 0 | 1 | 312.146 | 391.3 | ok |
| Intel Mac | balanced | 60.76 | 60.22 | 99.1% | 8 | 160 | 0 | 0 | 0.295 | 154 | ok |
| Intel Mac Electron | balanced | 60.34 | 60.22 | 99.8% | 0 | 160 | 0 | 0 | 0.295 | 157.7 | ok |
| Intel Mac probes only | balanced | 60.52 | 60.19 | 99.4% | 8 | 160 | 0 | 0 | 0.249 | 130.1 | ok |
| Ubuntu x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 28.9 | ok |
| Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 23.6 | ok |
| Apple silicon | live | 61.32 | 60.13 | 98.1% | 8 | 160 | 0 | 0 | 0.285 | 79.9 | ok |
| Apple silicon Electron | live | 60.79 | 60.13 | 98.9% | 0 | 160 | 0 | 0 | 0.285 | 44.3 | ok |
| Apple silicon probes only | live | 143.46 | 60.12 | 41.9% | 8 | 160 | 0 | 0 | 0.285 | 84.5 | ok |
| Intel Mac | live | 60.31 | 60.13 | 99.7% | 8 | 160 | 0 | 0 | 0.295 | 100 | ok |
| Intel Mac Electron | live | 60.66 | 60.2 | 99.2% | 0 | 160 | 0 | 0 | 0.295 | 157.8 | ok |
| Intel Mac probes only | live | 60.27 | 60.12 | 99.8% | 8 | 160 | 0 | 0 | 0.295 | 78.8 | ok |

### Interrupted Apple silicon reference

The [first repeat attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646977042/job/156279691383) on macOS 15 reached the 150-second limit on a probes-only Live take. Its first four blocks advanced 30.027 seconds in 123.739 seconds. The incomplete tail added 5.019 seconds over 26.158 seconds. Every block and the tail reported a focused, visible page. This run has no complete WAV result. The [short pairs and desktop take](mac-interruption-2.16.json) and [partial clock readings](../docs/studio-2.16/Partial-macOS-15.json) are kept separately so that the retry does not double the sample size or hide the timeout.

The [replacement host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646977042/job/156285266425) passed under the same limits. A 60.12-second probes-only minute took 143.46 seconds with 160 attacks and no restarts. The dense browser and desktop takes finished in 61.32 and 60.79 seconds. On the separate macOS 26 release host, the Balanced reference also had all 160 attacks but restarted once. A complete count can conceal slow audio or a timing break.

[Block readings](rehearsals-2.16.json) · [Local Live example](../docs/studio-2.16/Rehearsal-2.16.json) · [Mac clock issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

## Windows file checks and six desktop packages

The [Windows preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646562645/job/156278395409) ran eight cases. Readers held for 78, 297 and 906 ms cleared on checks 2, 3 and 7. The old five-check policy refused the 906 ms case. Setup can now make nine checks with up to 1.2 seconds of scheduled waits if every failure is sharing violation 32. Persistent locks on the executable, editor and metadata refused replacement. A directory in place of a file returned access error 5 and stopped after five checks.

A separate post-refusal observation can show that a file became readable. It cannot undo the refusal or identify a process. The preflight included a file still busy through the two-second observation. In full installation tests, the deliberate busy check must exit 7 with the application tree, shortcut and profile unchanged.

| Package | Release | Independent repeat |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646974196/job/156283828060) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646977042/job/156288052783) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646974196/job/156283828081) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646977042/job/156288052743) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646974196/job/156283828045) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646977042/job/156288052784) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646974196/job/156283828047) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646977042/job/156288052870) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646974196/job/156283828093) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646977042/job/156288052798) |

All six desktop packages passed both installation rounds. In the two Windows Setup tests, nine consecutive sharing violations stopped the deliberate locked-file attempt. The executable first tested available 31 and 32 ms after release, including the probe startup time. Both portable tests also passed. All nine separately saved checkpoints per Setup run matched the completed logs. No unexplained refusal occurred during these upgrades. The older [Windows cases](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) still lack evidence identifying a process.

Each accepted package went through clean installation, update from 2.15, interruption of the test driver after the first close, rollback, profile verification, retry, restart and removal. The tests compare snapshots and inspect Studio’s draft, checkpoints and Project MIDI. An interrupted test driver differs from a power loss during a write. Desktop packages lack publisher signatures and Apple notarization. Keep operating system protections enabled.

[Installation receipts](installations-2.16.json) · [Setup probes and rechecks](windows-probes-2.16.json) · [Installation guide](distribution.md) · [Windows diagnostics](../desktop/install_check.md)

## Preservation and compatibility

The [Bass and Keys session review](../recovery/collections_review.md) accepts 2–16 folders and preserves every pair. A reused export, two independent reports and a missing history have different consequences. The [synthetic cases](../recovery/test_collections_review.py) use no hardware. The [board-specific evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) is still insufficient to claim independent readback or restoration with SYNC unavailable.

Both 1.0 release candidates and every stable edition from 2.7 through 2.16 participated in the [twelve-editor test](rc-continuity.md). Studio 2.16 opened all eleven earlier Project MIDI files. The original release checkpoint passed 535 Python tests, 399 Node tests in the main list and 94 additional Node tests locally. [Reproduce the checks](../DEVELOPMENT.md#studio-216-checks).

[Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646974196) · [Independent repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646977042) · [Mac browsers](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646979470) · [Mac browser repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50649351190) · [Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646982496) · [Intel repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646985281) · [Warm series](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50649911464) · [Desktop and browser](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50648330698) · [Web](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50647133603) · [Recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646973161)
