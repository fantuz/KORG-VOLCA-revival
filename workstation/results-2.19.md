# Studio 2.19 measurements

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Field guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.19/) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.19/intel.html) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.19.0) · [Reproduce the tests](../DEVELOPMENT.md#studio-219-checks)

The controlled opening that used to lose a note now plays all six attacks. Scene choices show the affected bar, including when a previous choice is already scheduled. A canceled Mac rehearsal now releases its recorder before the next context opens, but one full restart still timed out. Windows upgrades refused persistent locks without replacing the installed files.

These are software observations on Windows and GitHub-hosted machines. An attack counts when Studio detects a marker in the recording. A late voice missed its construction deadline. A complete recording can still have late voices, an incorrect alignment or a slow clock. The millisecond values measure the editor and its audio graph. Speaker delay, hardware MIDI timing, real sleep cycles and other audio devices remain unmeasured.

## Opening notes

A [controlled replay](sparse-probe-2.19.json) delayed a sparse Live opening in two ways, before voice construction and during it. When automatic retiming stopped queued sources at exactly the instant the first voice was due to start, **both cases went from 5/6 to 6/6 detected attacks**. The underlying late setup and restart still occurred.

[The transport test](opening-restart-2.19.json) reproduced the race in the editor. With a rest next, 2.19 kept the existing voice from 261.224 to 273.224 ms. It can sound shorter. A second strike produced only the new note. Pause and Stop silenced the kept source. Chords, MIDI, scene changes and Overdub stayed outside this exception. See [the exact conditions](sparse-opening.md) and **MIDI → Timing** for the decision and both timestamps.

## Scene launches

When switching scenes, watch the bar shown beside the request. **Queued** means another choice can replace it. **Scheduled** means Studio has already prepared the downbeat. **Reached** marks the playhead crossing it. A pause between scheduling and playback preserves a committed launch and a subsequent request on resume.

[Six synthetic replacements](scenes-2.19.json) used the same 40 BPM loop. Each cell shows the launch order reported by the simulated scheduler. The extra setup cost moved the downbeat read from 32 to 383 ms early. A fixed time cutoff would have given the wrong answer at 360 ms.

| Last chord | C chosen 420 ms early | 360 ms early | 10 ms early |
| --- | --- | --- | --- |
| Normal | C at bar 2 | C at bar 2 | B at bar 2, C at bar 3 |
| 25 ms extra setup | C at bar 2 | B at bar 2, C at bar 3 | B at bar 2, C at bar 3 |

The [browser checks](test_scene_deadline219_ui.cjs) also cover a short meter, chaining, simulated MIDI callbacks, Pause and Stop. This is feedback on a musical decision, with no additional controller gesture. [How to use it](edit-feedback.md#replacing-a-scene-near-the-downbeat).

## Mac clock after cancellation

The canceled rehearsal now disconnects its recorder, discards the pending recording and closes its private context before the new one opens. The test starts another run immediately. There is no extra cooldown, and the timeout remains 150 seconds.

[Eight trials](clock-restarts-2.19.json) on two Apple silicon macOS 15 runners used opposite orders, a probes-only reference and a dense mix. In all four 2.19 trials the old tap was detached and its context closed before the next context opened. Both editions already had a positive gap after closure in these runs. **The cleanup did not guarantee a stable clock.** One 2.19 full score advanced only 36.72 seconds in 149.89 seconds. The corresponding reverse-order run reached all 160 markers in 60.63 seconds. The two 2.18 full scores finished. These few trials cannot isolate a version effect.

Close measures cancel to closure. Gap measures closure to the second context request. Tick measures that request to first observed progress. Percentages are audio advance divided by elapsed time in each eight-bar window. Totals include any partial tail. A dash means the observation was unavailable.

| Order | Studio | Score | Close ms | Gap ms | Tick ms | Bars 1–8 | 9–16 | 17–24 | 25–32 | Elapsed s | Audio s | Attacks | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| forward | 2.18 | reference | 0.6 | 71.8 | 13.2 | 100.0% | 100.0% | 100.0% | 99.8% | 60.14 | 60.11 | 160 | ok |
| forward | 2.19 | reference | 0.9 | 57.5 | 70.4 | 100.0% | 98.7% | 100.0% | 100.0% | 60.31 | 60.11 | 160 | ok |
| forward | 2.19 | dense | 0.6 | 56.2 | 15.4 | 29.1% | 21.3% | — | — | 149.89 | 36.72 | — | timeout |
| forward | 2.18 | dense | 0.6 | 50.6 | 121.4 | 98.5% | 98.6% | 100.0% | 100.0% | 60.56 | 60.13 | 160 | ok |
| reverse | 2.18 | dense | 1.0 | 83.1 | 20.0 | 100.0% | 100.0% | 100.0% | 100.0% | 60.14 | 60.14 | 160 | ok |
| reverse | 2.19 | dense | 0.9 | 54.4 | 45.7 | 99.5% | 99.1% | 99.9% | 98.3% | 60.63 | 60.13 | 160 | ok |
| reverse | 2.19 | reference | 0.9 | 67.2 | 16.4 | 92.7% | 100.0% | 100.0% | 100.0% | 61.31 | 60.13 | 160 | ok |
| reverse | 2.18 | reference | 0.8 | 36.2 | 35.4 | 93.8% | 100.0% | 100.0% | 100.0% | 61.13 | 60.13 | 160 | ok |

## Mac browser windows

[Browser trials](mac-browser-2.19.json) compare a visible Chromium window with its headless shell, using the same 32-bar Live score within each host. Tests alternate which version runs first. Treat the results as paired observations from hosted runners.

| Host | Launch | Studio | Bars 1–8 | 9–16 | 17–24 | 25–32 | Elapsed s | Attacks | Late voices | Restarts | Gap ms | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 15 | shell | 2.18 | 100.0% | 99.5% | 100.0% | 100.0% | 60.21 | 160 | 0 | 0 | 104.8 | ok |
| Apple silicon 15 | shell | 2.19 | 97.3% | 100.0% | 99.6% | 99.4% | 60.70 | 160 | 0 | 0 | 56.3 | ok |
| Apple silicon 15 | window | 2.19 | 99.6% | 99.9% | 99.9% | 100.0% | 60.21 | 160 | 0 | 0 | 51 | incomplete |
| Apple silicon 15 | window | 2.18 | 99.5% | 98.3% | 100.0% | 100.0% | 60.48 | 160 | 0 | 0 | 63.4 | ok |
| Apple silicon 26 | window | 2.18 | 100.0% | 100.0% | 96.6% | 100.0% | 60.66 | 160 | 6 | 0 | 130 | ok |
| Apple silicon 26 | window | 2.19 | 100.0% | 100.0% | 100.0% | 98.7% | 60.33 | 160 | 0 | 0 | 62.2 | ok |
| Apple silicon 26 | shell | 2.19 | 98.9% | 100.0% | 100.0% | 100.0% | 60.31 | 160 | 0 | 0 | 106.9 | ok |
| Apple silicon 26 | shell | 2.18 | 98.3% | 100.0% | 96.2% | 99.9% | 60.99 | 160 | 0 | 0 | 72.8 | ok |
| Intel 15 | window | 2.18 | 97.8% | 99.4% | 99.9% | 100.0% | 60.56 | 160 | 3 | 0 | 476.5 | ok |
| Intel 15 | window | 2.19 | 99.3% | 100.0% | 100.0% | 100.0% | 60.24 | 160 | 0 | 0 | 111.5 | ok |
| Intel 15 | shell | 2.19 | 99.9% | 99.5% | 100.0% | 99.8% | 60.24 | 160 | 6 | 0 | 95 | ok |
| Intel 15 | shell | 2.18 | 100.0% | 100.0% | 100.0% | 99.5% | 60.21 | 160 | 0 | 0 | 116.8 | ok |

All twelve runs reached the end with 160 detections each. **Eleven aligned**. The 2.19 Apple silicon macOS 15 window recorded a signal in all eight blocks, but the timing trace did not match. The recorder also logged 364 frame jumps despite equal recorder and WAV lengths. Those observations do not identify the cause. On Intel the 2.19 window had zero late voices and the shell had six. The two 2.18 Intel counts were three and zero. This sample does not justify recommending one launch mode across Macs.

### Second Mac browser sample

The [earlier dispatch](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679533974) started after the [first completed comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50681232646). Both used identical editors and browser test code. The [second set of observations](mac-browser-repeat-2.19.json) stays separate so the alignment failure above remains visible. All twelve repeat recordings aligned. The macOS 15 Apple silicon window in 2.19 now aligned, but restarted once with a 118.084 ms peak. Both Intel 2.19 runs met the voice deadlines on this pass.

| Host | Launch | Studio | Bars 1–8 | 9–16 | 17–24 | 25–32 | Elapsed s | Attacks | Late voices | Restarts | Gap ms | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 15 | shell | 2.18 | 100.0% | 99.9% | 100.0% | 100.0% | 60.15 | 160 | 0 | 0 | 94.3 | ok |
| Apple silicon 15 | shell | 2.19 | 100.0% | 100.0% | 100.0% | 99.8% | 60.17 | 160 | 0 | 0 | 46.3 | ok |
| Apple silicon 15 | window | 2.19 | 100.0% | 100.0% | 100.0% | 99.9% | 60.27 | 160 | 0 | 1 | 181.5 | ok |
| Apple silicon 15 | window | 2.18 | 100.0% | 98.8% | 100.0% | 96.7% | 60.82 | 160 | 0 | 0 | 69.6 | ok |
| Apple silicon 26 | window | 2.18 | 100.0% | 99.9% | 100.0% | 99.7% | 60.19 | 160 | 0 | 0 | 90.7 | ok |
| Apple silicon 26 | window | 2.19 | 99.0% | 94.3% | 100.0% | 97.2% | 61.64 | 160 | 0 | 0 | 138.8 | ok |
| Apple silicon 26 | shell | 2.19 | 100.0% | 99.0% | 95.9% | 100.0% | 60.92 | 160 | 0 | 0 | 80.7 | ok |
| Apple silicon 26 | shell | 2.18 | 96.1% | 97.7% | 94.0% | 92.8% | 63.22 | 160 | 0 | 0 | 82.9 | ok |
| Intel 15 | window | 2.18 | 87.2% | 98.5% | 95.2% | 97.1% | 63.78 | 160 | 6 | 0 | 406.8 | ok |
| Intel 15 | window | 2.19 | 99.0% | 99.3% | 98.3% | 99.1% | 60.79 | 160 | 0 | 0 | 170 | ok |
| Intel 15 | shell | 2.19 | 99.8% | 97.9% | 98.7% | 99.5% | 60.75 | 160 | 0 | 0 | 94.1 | ok |
| Intel 15 | shell | 2.18 | 100.0% | 99.8% | 99.3% | 99.8% | 60.30 | 160 | 0 | 0 | 131.8 | ok |

## Cold and warm starts

The [first-sound test](test_first_audio_ui.cjs) times Play to the first above-threshold frame in the recording. Each trial uses a fresh page and twelve opening voices. Cold means a newly opened audio context. Silent means the clock has already been running. Preview requires a confirmed local note that settled before Play. **Disabled** skips voice preparation in a 2.19 cold control only. The click order rotates. Each condition has 20 attempts per host.

Only measurements with at least 128 silent frames and a first sound at or after arming count towards latency. The margin is the least time left to build any voice. A negative value means at least one was late. Late counts in the tables use the same observed subset. The p95 is the nearest rank. No user preference changed.

[Windows](windows-starts-2.19.json) had 140/140 witnessed clicks and zero late voices. The small cold median difference did not show a consistent benefit from preparation. The disabled median was lower than either shipped configuration.

| Host | Launch | Studio | Observed | Median ms | p95 ms | Max ms | Min margin ms | Late chords | Late voices |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Windows | cold | 2.18 | 20/20 | 146.84 | 172.842 | 201.742 | 33.333 | 0 | 0 |
| Windows | cold | 2.19 | 20/20 | 145.84 | 156.042 | 157.242 | 33.333 | 0 | 0 |
| Windows | cold | 2.19 disabled | 20/20 | 140.79 | 153.042 | 154.742 | 33.333 | 0 | 0 |
| Windows | silent | 2.18 | 20/20 | 31.14 | 31.342 | 31.442 | 13.333 | 0 | 0 |
| Windows | silent | 2.19 | 20/20 | 31.24 | 31.342 | 31.642 | 13.333 | 0 | 0 |
| Windows | preview | 2.18 | 20/20 | 31.19 | 32.042 | 32.142 | 13.333 | 0 | 0 |
| Windows | preview | 2.19 | 20/20 | 31.34 | 31.742 | 31.742 | 13.333 | 0 | 0 |

### Mac clicks

All 420 attempts qualified in the three accepted series. Cold median fell from 196.24 to 178.98 ms pooled across the three Macs. Disabling preparation brought it to 186.23 ms. On Intel the 2.19 median fell, but the slowest click increased from 298.223 to 324.523 ms. A silent running context and a confirmed preview both gave medians near 31 ms. One silent 2.18 chord on Apple silicon missed all twelve deadlines. The earlier Intel series below includes three late warm 2.19 chords.

[Three Mac series](starts-2.19.json). All is pooled across the Mac hosts only.

| Host | Launch | Studio | Observed | Median ms | p95 ms | Max ms | Min margin ms | Late chords | Late voices |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 15 | cold | 2.18 | 20/20 | 233.29 | 392.042 | 428.442 | 33.333 | 0 | 0 |
| Apple silicon 15 | cold | 2.19 | 20/20 | 214.74 | 278.742 | 293.742 | 33.333 | 0 | 0 |
| Apple silicon 15 | cold | 2.19 disabled | 20/20 | 219.09 | 277.242 | 412.442 | 33.333 | 0 | 0 |
| Apple silicon 15 | silent | 2.18 | 20/20 | 30.99 | 31.442 | 73.683 | -216 | 1 | 12 |
| Apple silicon 15 | silent | 2.19 | 20/20 | 30.64 | 31.242 | 31.842 | 18.667 | 0 | 0 |
| Apple silicon 15 | preview | 2.18 | 20/20 | 30.64 | 31.442 | 31.942 | 18.667 | 0 | 0 |
| Apple silicon 15 | preview | 2.19 | 20/20 | 30.64 | 31.342 | 31.442 | 18.667 | 0 | 0 |
| Apple silicon 26 | cold | 2.18 | 20/20 | 196.24 | 426.242 | 618.542 | 38.667 | 0 | 0 |
| Apple silicon 26 | cold | 2.19 | 20/20 | 174.69 | 207.042 | 213.442 | 38.667 | 0 | 0 |
| Apple silicon 26 | cold | 2.19 disabled | 20/20 | 183.19 | 405.442 | 414.442 | 28 | 0 | 0 |
| Apple silicon 26 | silent | 2.18 | 20/20 | 30.54 | 30.842 | 31.842 | 18.667 | 0 | 0 |
| Apple silicon 26 | silent | 2.19 | 20/20 | 30.57 | 30.842 | 30.842 | 18.667 | 0 | 0 |
| Apple silicon 26 | preview | 2.18 | 20/20 | 30.54 | 30.642 | 30.7 | 18.667 | 0 | 0 |
| Apple silicon 26 | preview | 2.19 | 20/20 | 30.64 | 31.142 | 31.242 | 18.667 | 0 | 0 |
| Intel 15 | cold | 2.18 | 20/20 | 172.97 | 241.723 | 298.223 | 32.39 | 0 | 0 |
| Intel 15 | cold | 2.19 | 20/20 | 161.47 | 277.723 | 324.523 | 32.39 | 0 | 0 |
| Intel 15 | cold | 2.19 disabled | 20/20 | 169.57 | 223.223 | 311.323 | 26.585 | 0 | 0 |
| Intel 15 | silent | 2.18 | 20/20 | 31.07 | 31.523 | 31.723 | 18.195 | 0 | 0 |
| Intel 15 | silent | 2.19 | 20/20 | 30.97 | 31.623 | 32.023 | 15.293 | 0 | 0 |
| Intel 15 | preview | 2.18 | 20/20 | 30.92 | 31.323 | 31.423 | 18.195 | 0 | 0 |
| Intel 15 | preview | 2.19 | 20/20 | 30.92 | 31.423 | 31.423 | 18.195 | 0 | 0 |
| All | cold | 2.18 | 60/60 | 196.24 | 392.042 | 618.542 | 32.39 | 0 | 0 |
| All | cold | 2.19 | 60/60 | 178.98 | 277.723 | 324.523 | 32.39 | 0 | 0 |
| All | cold | 2.19 disabled | 60/60 | 186.23 | 380.042 | 414.442 | 26.585 | 0 | 0 |
| All | silent | 2.18 | 60/60 | 30.88 | 31.523 | 73.683 | -216 | 1 | 12 |
| All | silent | 2.19 | 60/60 | 30.73 | 31.323 | 32.023 | 15.293 | 0 | 0 |
| All | preview | 2.18 | 60/60 | 30.67 | 31.323 | 31.942 | 18.195 | 0 | 0 |
| All | preview | 2.19 | 60/60 | 30.78 | 31.342 | 31.442 | 18.195 | 0 | 0 |

### Rejected Intel series

The [original Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679531184/job/156381710357) recorded all 140 clicks. Fifteen cold captures began without a silent lead-in. Only 12/20 disabled clicks qualified, below the minimum of 15. The [original data](unconfirmed-starts-2.19.json) retain these cases. They tell us the first attack cannot be timed reliably in that recording. They do not prove the attack was lost.

| Host | Launch | Studio | Observed | Median ms | p95 ms | Max ms | Min margin ms | Late chords | Late voices |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Intel 15 first | cold | 2.18 | 17/20 | 248.72 | 558.423 | 558.423 | 14.975 | 0 | 0 |
| Intel 15 first | cold | 2.19 | 16/20 | 197.42 | 497.923 | 497.923 | 20.78 | 0 | 0 |
| Intel 15 first | cold | 2.19 disabled | 12/20 | 236.27 | 370.723 | 370.723 | 9.17 | 0 | 0 |
| Intel 15 first | silent | 2.18 | 20/20 | 31.37 | 32.123 | 34.025 | 12.39 | 0 | 0 |
| Intel 15 first | silent | 2.19 | 20/20 | 31.47 | 39.781 | 66.442 | -25.342 | 2 | 16 |
| Intel 15 first | preview | 2.18 | 20/20 | 31.37 | 32.123 | 33.823 | 6.585 | 0 | 0 |
| Intel 15 first | preview | 2.19 | 20/20 | 31.52 | 32.823 | 39.145 | -2.122 | 1 | 1 |

## Intel paired trials

[Matched browser trials and click records](intel-probes-2.19.json) alternate 2.18 and 2.19 on one Intel host. Both versions aligned all 208 attacks. Fewer voices missed their deadlines in this sample, with a smaller worst gap on the runner too. A change in observed scheduling load can affect this comparison.

| Study | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Intel Chromium | 2.18 | 16/16 | 16 | 208/208 | 28/6888 | 1 | 60.567 | 559.4 |
| Intel Chromium | 2.19 | 16/16 | 16 | 208/208 | 4/6888 | 0 | 18.141 | 280.9 |

For each button the cells show **count / median ms / maximum ms**. Live cold dense Play started sooner in this small sample. Cold Live Record and sparse Play started later. Eight injected-delay controls captured 6/6 each without a shift or late voice.

| Mode · action · context · chord | 2.18 | 2.19 |
| --- | --- | --- |
| live · Play · cold · sparse | 2 / 193.5 / 226.7 | 2 / 221.9 / 278.0 |
| live · Play · cold · dense | 2 / 184.2 / 193.2 | 2 / 162.4 / 167.6 |
| live · Play · warm · sparse | 2 / 31.2 / 31.3 | 2 / 31.2 / 31.2 |
| live · Play · warm · dense | 2 / 30.8 / 30.8 | 2 / 30.8 / 30.8 |
| live · Record · cold · dense | 2 / 145.7 / 183.1 | 2 / 219.3 / 308.7 |
| balanced · Play · cold · sparse | 4 / 587.1 / 645.3 | 4 / 560.8 / 703.5 |
| balanced · Play · cold · dense | 4 / 612.1 / 642.1 | 4 / 520.5 / 664.3 |
| balanced · Play · warm · sparse | 4 / 42.2 / 42.3 | 4 / 42.2 / 42.3 |
| balanced · Play · warm · dense | 4 / 134.9 / 135.1 | 4 / 134.9 / 134.9 |
| balanced · Record · cold · dense | 4 / 476.6 / 580.9 | 4 / 593.0 / 626.3 |

### Installed Intel applications

[The exact disk images](intel-apps-2.19.json) ran in alternating order on another Intel Mac. Each desktop row covers ten short Live takes and one full Live minute. Each Chromium row covers two short Live takes and one full Live minute. First margin is the minimum among the sustained short takes. A peak is the largest absolute residual on aligned observations. The browser and desktop short mixes differ.

The six installed minutes and four Chromium minutes captured 160/160 with no late voices or restarts. The short desktop Live takes aligned 30/30 per version, but there were six late voices in 2.19 and three in 2.18. The two editions had the same 0.295 ms peak residual. The cleaner short results on the build machines did not carry over to every paired run.

| Engine | Version | Short aligned | Short late | Short peak ms | First margin ms | Elapsed s | Attacks | Late | Restarts | Peak ms | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop | 2.18.0 | 10/10 | 0 | 0.295 | 41.098 | 60.36 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.19.0 | 10/10 | 6 | 0.295 | 38.195 | 60.15 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.19.0 | 10/10 | 0 | 0.295 | 41.098 | 60.24 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.18.0 | 10/10 | 3 | 0.295 | 44 | 60.14 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.18.0 | 10/10 | 0 | 0.295 | 41.098 | 60.15 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.19.0 | 10/10 | 0 | 0.295 | 44 | 60.15 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.19.0 | 2/2 | 0 | 0.295 | 44 | 60.21 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.18.0 | 2/2 | 0 | 0.295 | 44 | 60.43 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.18.0 | 2/2 | 0 | 0.295 | 44 | 60.36 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.19.0 | 2/2 | 0 | 0.295 | 44 | 60.80 | 160 | 0 | 0 | 0.295 | ok |

## Scheduling stalls

[32 deterministic replays](intel-stalls-2.19.json) repeat four older cases with and without a simulated warning and wake gap. Both editions made the same decisions. With a warning of 24 ms in Live or 80 ms in Balanced, step 7, steps 14–15 and step 107 met their deadlines even with the archived delay. **Step 110 still had three late voices** with a 90.3 ms wake gap. This release does not extend the scheduling window for an unannounced stall.

The [separate real-time injection](stalls-2.19.json) delays work in the browser and recreates two slow voice setups in a 23-voice roll. A warning is an earlier wake disturbance, single, paired or absent. The test injects that disturbance by design. Negative margins indicate a missed deadline.

All sixteen recordings captured 20/20. With an earlier warning, the scheduler widened its window to 400 ms and no voices ran late. Without warning, both editions used 208 ms and missed two voice deadlines per host. The worst margin was −18.333 ms on Windows and −22.995 ms on Intel.

<details>
<summary>All injected roll runs</summary>

| Host | Studio | Scenario | Warnings ms | Window ms | Entry ms | Min margin ms | Late on roll | Late in take | Restarts | Attacks | Capture |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Windows | 2.18 | single | 217.3 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.19 | single | 217.1 | 400 | 395 | 179 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.19 | single | 217.4 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.18 | single | 216.6 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.18 | single | 220.9 | 400 | 394.964 | 180.179 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.19 | single | 220.6 | 400 | 383.354 | 168.569 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.19 | single | 221.9 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.18 | single | 221.4 | 400 | 374.646 | 159.862 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.18 | pair | 105.3 + 101.7 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.19 | pair | 104.9 + 101.8 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.18 | pair | 105.7 + 101.8 | 400 | 374.646 | 156.959 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.19 | pair | 111.5 + 102.8 | 400 | 377.549 | 162.764 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.18 | none | — | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Windows | 2.19 | none | — | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.18 | none | — | 208 | 191.789 | -22.995 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.19 | none | — | 208 | 191.789 | -22.995 | 2 | 2 | 0 | 20 | ok |

</details>

## Hosted short takes

[First comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.19/Hosted-2.18-vs-2.19.json) · [Independent comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.19/Repeat-2.18-vs-2.19.json)

Each file pairs 96 archived 2.18 records with 96 new records. Each record has two timing modes. The table combines the two accepted rounds, 384 takes per edition. Platform, engine, workload and mode order match, but the old and new runners can have different loads. Engine and mode rows overlap. Peak is the maximum residual in aligned takes. Gap is the longest observed scheduler wake interval.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2.18 | all | 383/384 | 380 | 3199/3200 | 5/72672 | 2 | 22.449 | 1403.1 |
| 2.18 | electron | 227/228 | 224 | 1871/1872 | 4/41952 | 2 | 7.959 | 1403.1 |
| 2.18 | chromium | 156/156 | 156 | 1328/1328 | 1/30720 | 0 | 22.449 | 342.3 |
| 2.18 | live | 151/152 | 148 | 1359/1360 | 4/29416 | 1 | 22.449 | 382.9 |
| 2.18 | balanced | 192/192 | 192 | 1600/1600 | 1/36336 | 1 | 0.295 | 1403.1 |
| 2.18 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 178.2 |
| 2.19 | all | 384/384 | 384 | 3200/3200 | 0/72672 | 0 | 0.295 | 122.7 |
| 2.19 | electron | 228/228 | 228 | 1872/1872 | 0/41952 | 0 | 0.295 | 117 |
| 2.19 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 122.7 |
| 2.19 | live | 152/152 | 152 | 1360/1360 | 0/29416 | 0 | 0.295 | 117 |
| 2.19 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.295 | 122.7 |
| 2.19 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 107.9 |

All **3,200 attacks** in the completed 2.19 rounds aligned, with zero late voices and no restarts. The largest scheduler gap here was 122.7 ms compared with 1,403.1 ms in the archived 2.18 rounds. That difference in load limits a direct comparison. An additional interrupted build below had eight late voices in its short takes. The independent Intel and long tests also show why these completed short results alone cannot predict stage performance.

## Continuous rehearsals

[18 recordings](rehearsals-2.19.json) include a local Windows pair, then the release and independent builds in order. Each full minute covers 448 steps, 5,504 voices and 160 reference attacks. Probes-only plays the 160 markers alone. Focus counts four-bar blocks reported focused. The recorder checks frame continuity separately from the clock. [Read the local Live recording in Studio](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.19/Rehearsal-2.19.json).

All **2,880 reference attacks** were detected and aligned across these 18 completed recordings. Two later Live passages still restarted. In macOS 26 Chromium, a 304.7 ms wake gap at step 373 left an ordinary voice and a probe 25.333 ms late. Residuals peaked at 123.815 ms in bars 25–28. Intel Electron had a 462 ms wake gap and a restart in bars 21–24, reaching a 105.714 ms residual in the final block even though no voice was counted late. The other 16 minutes stayed at or below 0.295 ms. Two earlier Apple silicon attempts timed out and appear separately below.

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Recorder jumps | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Local Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 45.5 | 198 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 55.7 | 130 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 45.4 | 137 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 31.8 | 56 | ok |
| Apple silicon | balanced | 61.18 | 60.22 | 98.4% | 8 | 160 | 0 | 0 | 0.285 | 160.6 | 299 | ok |
| Apple silicon Electron | balanced | 60.24 | 60.21 | 99.9% | 0 | 160 | 0 | 0 | 0.285 | 88.4 | 349 | ok |
| Apple silicon probes only | balanced | 60.43 | 60.12 | 99.5% | 8 | 160 | 0 | 0 | 0.285 | 159.2 | 46 | ok |
| Intel Mac | balanced | 60.27 | 60.21 | 99.9% | 8 | 160 | 0 | 0 | 0.295 | 102.7 | 323 | ok |
| Intel Mac Electron | balanced | 60.2 | 60.21 | 100.0% | 0 | 160 | 0 | 0 | 0.295 | 98.9 | 320 | ok |
| Intel Mac probes only | balanced | 60.23 | 60.14 | 99.9% | 8 | 160 | 0 | 0 | 0.249 | 94.2 | 33 | ok |
| Ubuntu x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 35.6 | 171 | ok |
| Windows x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 34.7 | 172 | ok |
| Apple silicon | live | 61.98 | 60.23 | 97.2% | 8 | 160 | 2 | 1 | 123.815 | 304.7 | 455 | ok |
| Apple silicon Electron | live | 60.35 | 60.13 | 99.6% | 0 | 160 | 0 | 0 | 0.285 | 102.7 | 376 | ok |
| Apple silicon probes only | live | 61.59 | 60.12 | 97.6% | 8 | 160 | 0 | 0 | 0.285 | 74.5 | 71 | ok |
| Intel Mac | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 72.4 | 275 | ok |
| Intel Mac Electron | live | 60.55 | 60.23 | 99.5% | 0 | 160 | 0 | 1 | 105.714 | 462 | 432 | ok |
| Intel Mac probes only | live | 60.25 | 60.11 | 99.8% | 8 | 160 | 0 | 0 | 0.295 | 74.8 | 53 | ok |

<details>
<summary>Mac speed for each eight-bar window</summary>

The slowest interval is a four-bar block. Frame difference compares the WAV with the recorder.

| Host | Mode | Bars 1–8 | 9–16 | 17–24 | 25–32 | Slowest bars | Speed | Gap ms | Frame difference |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon | balanced | 100.0% | 99.1% | 97.6% | 97.1% | 29–32 | 96.9% | 160.6 | 0 |
| Apple silicon Electron | balanced | 100.0% | 100.0% | 99.8% | 100.0% | 17–20 | 99.5% | 73 | 0 |
| Apple silicon probes only | balanced | 99.0% | 100.0% | 100.0% | 99.0% | 29–32 | 98.0% | 95.8 | 0 |
| Intel Mac | balanced | 99.9% | 100.0% | 99.7% | 100.0% | 21–24 | 99.4% | 102.7 | 0 |
| Intel Mac Electron | balanced | 100.0% | 100.0% | 100.0% | 100.0% | 5–8 | 100.0% | 93.2 | 0 |
| Intel Mac probes only | balanced | 100.0% | 100.0% | 99.5% | 99.9% | 17–20 | 99.1% | 94 | 0 |
| Apple silicon | live | 94.0% | 100.0% | 97.4% | 97.5% | 5–8 | 88.6% | 74.4 | 0 |
| Apple silicon Electron | live | 99.8% | 99.5% | 100.0% | 99.2% | 25–28 | 98.5% | 102.7 | 0 |
| Apple silicon probes only | live | 99.9% | 97.6% | 95.7% | 97.3% | 21–24 | 91.7% | 65.9 | 0 |
| Intel Mac | live | 100.0% | 100.0% | 100.0% | 100.0% | 17–20 | 99.9% | 72.4 | 0 |
| Intel Mac Electron | live | 100.0% | 100.0% | 98.1% | 99.8% | 21–24 | 97.4% | 462 | 0 |
| Intel Mac probes only | live | 99.2% | 100.0% | 99.9% | 100.0% | 1–4 | 98.4% | 65.7 | 0 |

</details>

### Partial build observations

The [interrupted attempts](incomplete-rehearsals-2.19.json) on macOS 26 Apple silicon belong to the independent build. Each Chromium timeout used the same 150-second limit. The recorded intervals stop at the last observed sample. Earlier short runs and a completed desktop minute from each of these jobs stay outside the two accepted rounds. The same browser engine on a different host can complete the minute. The attempts here and the cancellation controls above measure separate scenarios.

| Build | Partial file | Elapsed s | Audio s | Gap ms | Short attacks | Short late | Desktop attacks | Desktop s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [Attempt 1](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156381692463) | [reference](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.19/Partial-macOS-26-1.json) | 149.807 | 37.803 | 238.1 | 272 | 8 | 160 | 60.23 |
| [Attempt 2](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156384892139) | [reference](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.19/Partial-macOS-26-2.json) | 149.711 | 56.891 | 281.9 | 272 | 0 | 160 | 62.05 |

## Windows file locks

The [Windows preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50678551169/job/156378669848) used small disposable packages and text fixtures. Among the [20 controls](lock-controls-2.19.json), nine transitions rotated a reader across the installed executable, editor and metadata during upgrade, rollback and retry. A 120 ms or 780 ms hold cleared within the existing retry budget. A hold maintained through the last probe reported sharing error 32 on all nine attempts and returned exit 7. Each of the three persistent conflicts left the old files and sample project intact. A new invocation after release succeeded. The timeout and refusal behavior stayed unchanged.

### A conflict during real package rollback

The [first Windows Setup attempt in the independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156390198219) passed the deliberate busy-file control and installed the older version. A **separate, unplanned lock** then appeared after the restored 2.18 app exited. The [79 events](windows-rollback-2.19.json) match the job artifact and all six completed checkpoint logs. This happened while checking the restored profile, before another upgrade was attempted.

- Sampling began 3 ms after the Electron exit notification. The editor and metadata were readable at the first sample, 15 ms later.
- All 21 executable checks reported sharing error 32 through 2,000 ms. The two-second requirement failed. Eight later samples still reported 32 through 4,000 ms. The first success came at 4,250 ms, or 4,253 ms from the exit notification.
- The original job stayed failed. A later read cannot identify the process holding the file or guarantee the file stays available. [Windows follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

### Accepted package checks

The [release probes](windows-probes-2.19.json) cover actual Windows packages. Both deliberate executable conflicts refused the update, preserved the installed tree, shortcut and profile, then passed a separate read after release. The original project reopened. All nine Setup checkpoints in each round matched the corresponding prefix of the completed log.

The fresh Windows job passed with the same checks. For the 14 exits across the two accepted jobs, all three roles were available at their first reads. The last successful read was observed within 53 ms in the release run and 329 ms in the independent run. The 329 ms bound includes a 312 ms delay to the first sample. This cannot establish how long a lock was held. The failed rollback above is separate from the accepted exits.

<details>
<summary>Windows Setup observations after process exit, in milliseconds</summary>

All times start at the Electron exit notification. Close shows when the close promise resolved and can be negative. Driver includes process return and evidence checks. Delay is the time to the first observer call. Files shows the last sample for executable / editor / metadata relative to observation. Bound is the time from the exit notification to the last successful check. Polling cannot identify the exact time a file became free.

| Visit | Release close | Driver | Delay | Files | Bound | Repeat close | Driver | Delay | Files | Bound |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed | 2 | 30 | 22 | 31 / 31 / 31 | 53 | 1 | 23 | 17 | 312 / 312 / 312 | 329 |
| reopen | 1 | 31 | 11 | 0 / 0 / 0 | 11 | 1 | 26 | 18 | 0 / 0 / 0 | 18 |
| open | 1 | 29 | 2 | 0 / 0 / 0 | 2 | 1 | 25 | 6 | 0 / 0 / 0 | 6 |
| restart | 1 | 36 | 4 | 0 / 0 / 0 | 4 | 1 | 26 | 6 | 0 / 0 / 0 | 6 |
| rollback | 2 | 31 | 1 | 0 / 0 / 0 | 1 | 1 | 23 | 9 | 0 / 0 / 0 | 9 |
| retry | 2 | 30 | 13 | 16 / 16 / 16 | 29 | 2 | 25 | 3 | 0 / 0 / 0 | 3 |
| retry-restart | 2 | 29 | 2 | 16 / 16 / 16 | 18 | 2 | 26 | 5 | 0 / 0 / 0 | 5 |

</details>

## Installation and compatibility

All six desktop formats ran twice on fresh hosted systems. [The installation records](installations-2.19.json) cover clean launch, upgrading from 2.18, a driver interruption after first close, restart, rollback to a copy of the saved profile, another upgrade, restart and removal. The checks retained the saved song, three samples, changed draft and checkpoint. [Procedure and limitations](../desktop/install_check.md). This does not simulate power loss during a file write.

| Package | Release | Independent build |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679522611/job/156384575038) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156390993953) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679522611/job/156384575095) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156390198218) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679522611/job/156384575039) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156390198268) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679522611/job/156384575484) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156390198318) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679522611/job/156384575127) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156390198213) |

[15 editors](continuity-2.19.json) include both 1.0 release candidates and every release from 2.7 through 2.19. Studio reopened Project MIDI from all 14 earlier editors. The fixture kept its Project MIDI bytes and six sequence exports, 251 attacks and 32 loopback events. Render comparisons allowed at most one sample unit of rounding. [Compatibility notes](rc-continuity.md).

## Bass and Keys recovery

[Compare declared sources](../recovery/range_sources.md#which-bytes-have-a-second-documented-origin) by board, exact interval and digest. The first independent match and a second independent match now have separate byte counts. Two matching reports with a shared acquisition cannot provide two independent witnesses. A conflicting digest overrides a matching subset. Missing target bytes remain separate. The [synthetic tests](../recovery/test_range_sources.py) check this accounting. These histories are declarations. They cannot establish physical independence, memory completeness or restorability. No device was read, written or restored.

## Provenance

[Distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/5a2b6638b4b972ba5c08e1225e4dc77139ebce0e) · [Browser and desktop downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.19.0) · [Checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.19.0/SHA256SUMS.txt)

| File | SHA-256 |
| --- | --- |
| Studio HTML | `a640209cf7befd234e6afe5eee69a83eeafb8690ceba8fe0730d0c9c328add75` |
| Portable ZIP | `6c7b80b3780fcf7ca0f725d86a2306a1130d1e49656cf7f3c0279f81bb41ef9d` |

The desktop downloads lack publisher signatures. Mac app bundles are ad hoc signed and have no notarization. [Distribution notes](distribution.md).

[Release build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679522611) · [Independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457) · [Web compatibility](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679539953) · [Cold and warm clicks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679531184) · [Cancellations](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679528437) · [Mac browsers](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50681232646) · [Intel pairing](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679536931) · [Intel applications](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50680502080) · [Recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679509001)
