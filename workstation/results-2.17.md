# Studio 2.17 timing and installation results

[Play Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Interactive field guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.17/) · [Intel Mac worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.17/intel.html) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.17.0) · [Reproduce the checks](../DEVELOPMENT.md#studio-217-checks)

## What changed for a performer

- **For Live Play**, preview a note and check the opening-step margin. The Intel median stayed near 31 ms on a running clock. Across both preview conditions the number of late opening chords fell, but a few clicks took longer and cold dense starts were slower.
- **For a busy passage**, two short stalls can now trigger extra preparation. The controlled roll recovered on both test machines. Unannounced delays and long rehearsals still exposed late voices.
- **For edits near a beat**, the history follows the step through scene changes. Two additions in the four-session test waited one loop.
- **For upgrades**, the previous project reopened after a refused Windows update. The first host retained an executable lock through the two-second check. Keep the original export and close Studio before running Setup.

These are muted tests with generated songs, internal audio and simulated or disabled MIDI. They measure software scheduling and the recorded signal. No musician, USB cable, speaker or audio interface is in the timing path. For a show, test the actual set with the intended output device. Keep a project export before upgrading.

## Play after preview

Dense Live playback can [prepare the first chord](chord-preparation.md) before the scheduling deadline. The first start on a sufficiently old running clock keeps its 24 ms lead. A new dense local clock still uses 40 ms of warm-up and a 44 ms lead. Studio now reports the **smallest scheduling margin of the opening step**. If that number is negative, at least one voice missed its deadline, even if the first attack sounded promptly.

The [click measurement](test_first_audio_ui.cjs) adds handler-to-arm time and the measured audio-frame interval to the first above-threshold signal. For each condition there are 20 clicks per edition per host in each round, interleaved in fresh pages. The second round uses new Mac runners and the same local Windows PC. Both editions use a running clock at least 550 ms old. In the sounding condition the test first verifies a real signal inside the app, then waits for quiet. Times are in milliseconds. The p95 column uses the nearest rank. Late chords count starts with any late voice.

Across the two Intel rounds, starts containing at least one late voice fell from **6/80 to 3/80**. Late voices fell from 33/960 to 21/960. With a silent clock the late chord count fell from 5/40 to 1/40. After a sounding preview the count rose from 1/40 to 2/40, both on the second 2.17 host. The first round's 2.17 silent outlier took 43.381 ms. Its first voice still had 0.780 ms left, but eleven of twelve voices missed their deadline. The last missed by 39.855 ms. That is why a first-voice reading alone can mislead.

The Intel medians stayed near 31 ms and the worst whole-chord margin improved from −109.515 to −39.855 ms. The longest click-to-audio time across those Intel conditions went from 42.247 to 43.381 ms. These samples support testing the actual chord after preview. They do not establish a general latency reduction.

<details>
<summary>Running audio clock with no preview note</summary>

| Round | Host | Studio | Clicks | Median | p95 | Max | Min margin | Late chords | Late voices |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Windows | 2.16 | 20 | 31.142 | 31.942 | 31.942 | 10.667 | 0 | 0/240 |
| 1 | Windows | 2.17 | 20 | 31.142 | 31.442 | 31.742 | 13.333 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.16 | 20 | 30.642 | 31.442 | 32.142 | 8 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.17 | 20 | 30.621 | 31.242 | 31.242 | 18.667 | 0 | 0/240 |
| 1 | macOS 26 · Apple silicon | 2.16 | 20 | 30.592 | 30.842 | 30.842 | 13.333 | 0 | 0/240 |
| 1 | macOS 26 · Apple silicon | 2.17 | 20 | 30.642 | 31.342 | 32.442 | 13.333 | 0 | 0/240 |
| 1 | macOS 15 · Intel | 2.16 | 20 | 31.023 | 31.959 | 32.023 | -109.515 | 4 | 19/240 |
| 1 | macOS 15 · Intel | 2.17 | 20 | 31.023 | 31.923 | 43.381 | -39.855 | 1 | 11/240 |
| 1 | All four hosts | 2.16 | 80 | 30.923 | 31.942 | 32.142 | -109.515 | 4 | 19/960 |
| 1 | All four hosts | 2.17 | 80 | 30.932 | 31.523 | 43.381 | -39.855 | 1 | 11/960 |
| 2 | Windows | 2.16 | 20 | 31.142 | 31.442 | 31.542 | 13.333 | 0 | 0/240 |
| 2 | Windows | 2.17 | 20 | 31.092 | 31.200 | 31.342 | 13.333 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.16 | 20 | 30.942 | 31.542 | 31.542 | 13.333 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.17 | 20 | 30.942 | 31.542 | 32.342 | 13.333 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.16 | 20 | 30.742 | 31.542 | 31.642 | 13.333 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.17 | 20 | 30.692 | 31.642 | 32.142 | 13.333 | 0 | 0/240 |
| 2 | macOS 15 · Intel | 2.16 | 20 | 30.823 | 32.223 | 42.247 | -109.515 | 1 | 12/240 |
| 2 | macOS 15 · Intel | 2.17 | 20 | 30.923 | 31.123 | 31.623 | 18.195 | 0 | 0/240 |
| 2 | All four hosts | 2.16 | 80 | 30.923 | 31.542 | 42.247 | -109.515 | 1 | 12/960 |
| 2 | All four hosts | 2.17 | 80 | 30.942 | 31.542 | 32.342 | 13.333 | 0 | 0/960 |

</details>

<details>
<summary>Running clock after a verified preview note</summary>

| Round | Host | Studio | Clicks | Median | p95 | Max | Min margin | Late chords | Late voices |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Windows | 2.16 | 20 | 31.142 | 31.242 | 31.442 | 13.333 | 0 | 0/240 |
| 1 | Windows | 2.17 | 20 | 31.142 | 31.242 | 32.142 | 13.333 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.16 | 20 | 30.642 | 31.442 | 31.642 | 13.333 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.17 | 20 | 30.542 | 31.142 | 31.642 | 18.667 | 0 | 0/240 |
| 1 | macOS 26 · Apple silicon | 2.16 | 20 | 30.642 | 31.342 | 31.442 | 13.333 | 0 | 0/240 |
| 1 | macOS 26 · Apple silicon | 2.17 | 20 | 30.642 | 31.342 | 31.442 | 18.667 | 0 | 0/240 |
| 1 | macOS 15 · Intel | 2.16 | 20 | 30.884 | 31.423 | 31.623 | -7.927 | 1 | 2/240 |
| 1 | macOS 15 · Intel | 2.17 | 20 | 30.823 | 31.123 | 31.323 | 18.195 | 0 | 0/240 |
| 1 | All four hosts | 2.16 | 80 | 30.942 | 31.442 | 31.642 | -7.927 | 1 | 2/960 |
| 1 | All four hosts | 2.17 | 80 | 30.823 | 31.323 | 32.142 | 13.333 | 0 | 0/960 |
| 2 | Windows | 2.16 | 20 | 31.142 | 31.342 | 31.742 | 13.333 | 0 | 0/240 |
| 2 | Windows | 2.17 | 20 | 31.142 | 31.242 | 31.342 | 13.333 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.16 | 20 | 30.842 | 31.842 | 32.242 | 13.333 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.17 | 20 | 30.642 | 31.442 | 33.042 | 18.667 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.16 | 20 | 30.742 | 32.242 | 32.242 | 13.333 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.17 | 20 | 30.742 | 31.542 | 31.942 | 18.667 | 0 | 0/240 |
| 2 | macOS 15 · Intel | 2.16 | 20 | 30.923 | 32.623 | 32.623 | 6.585 | 0 | 0/240 |
| 2 | macOS 15 · Intel | 2.17 | 20 | 30.823 | 33.423 | 39.759 | -10.83 | 2 | 10/240 |
| 2 | All four hosts | 2.16 | 80 | 31.042 | 32.242 | 32.623 | 6.585 | 0 | 0/960 |
| 2 | All four hosts | 2.17 | 80 | 30.883 | 31.542 | 39.759 | -10.83 | 2 | 10/960 |

</details>

[First round](warm-2.17.json) · [Second round](warm-repeat-2.17.json)

### Other starts

The following smaller controls use two clicks per Live cell per edition and four per Balanced cell. Each value shows the median in milliseconds for 2.16 → 2.17. Keep Record and cold Play separate from preview-assisted starts.

| Mode · action · context · chord | Windows | Intel Mac | Intel Mac repeat |
| --- | ---: | ---: | ---: |
| Live · Play · cold · sparse | 169.1 → 152.4 | 234.3 → 122.6 | 198.9 → 166.7 |
| Live · Play · cold · dense | 142.3 → 139.4 | 149.9 → 181.2 | 195.5 → 255.4 |
| Live · Play · warm · sparse | 31.6 → 31.8 | 31.0 → 31.1 | 31.1 → 31.1 |
| Live · Play · warm · dense | 31.1 → 31.1 | 30.8 → 30.8 | 30.9 → 30.7 |
| Live · Record · cold · dense | 137.9 → 143.2 | 154.5 → 179.6 | 174.8 → 201.2 |
| Balanced · Play · cold · sparse | 250.6 → 201.8 | 374.1 → 438.1 | 577.0 → 490.6 |
| Balanced · Play · cold · dense | 291.1 → 288.0 | 555.1 → 577.0 | 492.2 → 490.7 |
| Balanced · Play · warm · sparse | 42.6 → 42.5 | 42.4 → 42.2 | 42.4 → 42.2 |
| Balanced · Play · warm · dense | 135.5 → 135.4 | 135.1 → 134.9 | 135.1 → 134.8 |
| Balanced · Record · cold · dense | 281.0 → 320.0 | 524.3 → 562.6 | 480.4 → 563.1 |

Cold dense Live Play took longer in both Intel comparisons. The four 2.17 clicks spent 14.5–18.6 ms in mixer and setup, compared with 4.9–7.2 ms on 2.16. The slowest 2.17 click reached 318.123 ms, including 248.7 ms waiting on the clock. Both costs deserve attention. Four clicks per edition cannot establish a reliable upper bound.

The [opening-step test](test_opening_ui.cjs) also deliberately delays preparation. A shifted first probe is a scheduling observation. A close second attack can be obscured by an earlier sound. [Probe spacing](probe-spacing.md) describes when the evidence cannot separate these explanations. The detector still requires 100 ms spacing.

| Mode | Studio | Trials | Setup range ms | Shifted first probes | Largest shift ms | Attacks | Late voices |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Live | 2.16 | 6 | 37.333–37.732 | 0 | 0 | 36 | 0 |
| Live | 2.17 | 6 | 37.333–37.732 | 0 | 0 | 36 | 0 |
| Balanced | 2.16 | 6 | 117.333–119.002 | 0 | 0 | 36 | 0 |
| Balanced | 2.17 | 6 | 117.333–119.002 | 0 | 0 | 36 | 0 |

[Windows first-note controls](../docs/studio-2.17/First-note-Windows.json) · [Live, Intel and injected controls](clicks-2.17.json)

## Delays during playback

The [controlled replay](test_live_stall_ui.cjs) puts a dense roll at step 56. One warning pauses the scheduler for 210 ms. Two shorter warnings pause it for 100 ms each. The control skips those warnings. All three scenarios still inject the main delay. Actual gaps vary with host activity. Compare the time available on entry with the margin after preparing the last roll voice. The larger scheduling window is temporary and applies only to eligible local playback. A longer window also means more steps may already have been read when you edit.

Both versions handled the single warning. With two short warnings, 2.16 scheduled **two late roll voices per host**. The 2.17 window expanded from 208 to 400 ms and **both hosts had zero late voices**. Without warnings the window stayed at 208 ms and both versions missed two voice deadlines on both hosts. All captures still contained 20 attacks. This test demonstrates the new response to repeated gaps. It does not predict an unannounced stall.

<details>
<summary>All injected delays on Windows and Intel macOS</summary>

| Host | Studio | Scenario | Warnings ms | Window ms | Entry ms | Min margin ms | Late on roll | Late in take | Restarts | Attacks | Capture |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Windows | 2.16 | single | 216.5 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.17 | single | 216.6 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.17 | single | 220.3 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.16 | single | 218.7 | 400 | 395 | 179 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.16 | single | 223 | 400 | 394.964 | 180.179 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.17 | single | 222.4 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.17 | single | 221.1 | 400 | 374.646 | 156.959 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.16 | single | 221.6 | 400 | 374.646 | 159.862 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.16 | pair | 105 + 101.6 | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Windows | 2.17 | pair | 104.5 + 101.8 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.16 | pair | 105.7 + 101.8 | 208 | 194.692 | -20.093 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.17 | pair | 105.3 + 101.8 | 400 | 374.646 | 159.862 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.16 | none | — | 208 | 205.667 | -10.333 | 2 | 2 | 0 | 20 | ok |
| Windows | 2.17 | none | — | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.16 | none | — | 208 | 197.594 | -17.19 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.17 | none | — | 208 | 194.692 | -20.093 | 2 | 2 | 0 | 20 | ok |

</details>

[Replayed stalls](stalls-2.17.json)

## Intel desktop and browser

On one Intel runner the six native launches alternated the two disk images. The four browser launches followed on that same host. The desktop short columns count Live observations across loads. Short peak uses aligned traces only. First margin is the smallest first-voice lead for a sustained Live opening. The long result is an independent one-minute Live recording.

All 30 short 2.17 desktop observations aligned with no late voices. One short 2.16 reference had an offset despite six attacks. One 2.17 desktop minute had eight late voices at step 60 after a 217.7 ms wake gap. One 2.16 Chromium minute had nine at step 263. Both captured all 160 attacks. A single host cannot establish an engine advantage.

| Engine | Version | Short aligned | Short late | Short peak ms | First margin ms | Elapsed s | Attacks | Late | Restarts | Peak ms | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Desktop | 2.16.0 | 9/10 | 1 | 22.063 | 38.195 | 60.75 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.17.0 | 10/10 | 0 | 0.295 | 41.098 | 60.33 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.17.0 | 10/10 | 0 | 0.295 | 44 | 60.58 | 160 | 8 | 0 | 0.295 | ok |
| Desktop | 2.16.0 | 10/10 | 0 | 0.295 | 38.195 | 60.12 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.16.0 | 10/10 | 0 | 0.295 | 38.195 | 60.14 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.17.0 | 10/10 | 0 | 0.295 | 41.098 | 60.93 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.17.0 | 2/2 | 0 | 0.295 | 44 | 60.42 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.16.0 | 2/2 | 0 | 0.295 | 38.195 | 60.36 | 160 | 9 | 0 | 0.295 | ok |
| Chromium | 2.16.0 | 2/2 | 0 | 0.295 | 38.195 | 60.21 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.17.0 | 2/2 | 0 | 0.295 | 44 | 60.14 | 160 | 0 | 0 | 0.295 | ok |

[Paired app and Chromium reports](intel-apps-2.17.json) · [Record your own Intel Mac session](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.17/intel.html)

## Deferred edits through loops

An edit made after Studio reads a step can wait until that same step is read again. The [history](edit-feedback.md#follow-a-step-across-scenes) now shows the scenes actually traversed, including a replaced launch. Reading the same address in another scene does not confirm the change. The separate A/B rehearsal plays snapshots and cannot confirm a pending main-transport edit.

The [browser checks](test_edit_feedback_ui.cjs) cover scene returns, replaced requests, short loops and rehearsal isolation. The separate recorded experiment below alternated editions across four two-minute Windows sessions. It counts heard additions and silent removals. The “already read” set is a subset of the before-beat clicks. The next-pass count checks the repeat independently. Frame jumps describe the recording clock.

| Studio | Same pass | Before beat | Already read | Removals silenced | Next pass | Controls | Frame jumps |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.17 | 70/70 | 70/70 | 21/21 | 70/70 | 70 | 31 | 122 |
| 2.16 | 70/70 | 70/70 | 20/20 | 70/70 | 70 | 31 | 112 |
| 2.16 | 70/70 | 70/70 | 16/16 | 70/70 | 70 | 31 | 113 |
| 2.17 | 68/70 | 68/70 | 18/20 | 70/70 | 70 | 31 | 123 |

All 140 additions played on the intended pass in 2.16. In 2.17, 138 of 140 did. Both missed additions were on step 15 of bars 4 and 16 in the final session. Studio had read the step before each click, about 15 ms before the beat. Both played one loop later. All 140 removals stayed silent in each edition. These observations cover local playback. [Physical MIDI delivery](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) remains open.

[Edit observations from all four sessions](edits-2.17.json)

## Hosted short tests

Each round contains 96 pairs per edition. Each pair compares Balanced with either Live or Stage. The engine and mode groups overlap. The [2.16 baseline](results-2.16.md) comes from different machines. The same-machine tables below control for the host. A complete capture may still have offset markers. Peak is the maximum timing residual among aligned captures, in milliseconds. Gap is the longest interval between scheduler calls.

All **384 short takes** in the two completed 2.17 builds aligned, capturing 3,200 of 3,200 attacks. We saw no late voices among 72,672 scheduled in this sample. The worst aligned Live residual fell from 83.719 ms to 0.295 ms. Larger peaks occurred in longer rehearsals and on other machines. Two earlier macOS 15 builds timed out in a separate reference test. Their 72 short takes are preserved separately below, including one late voice.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.16 | all | 383/384 | 383 | 3199/3200 | 46/72672 | 0 | 83.719 | 617.8 |
| 2.16 | electron | 227/228 | 227 | 1871/1872 | 35/41952 | 0 | 83.719 | 617.8 |
| 2.16 | chromium | 156/156 | 156 | 1328/1328 | 11/30720 | 0 | 10.862 | 412.5 |
| 2.16 | live | 152/152 | 152 | 1360/1360 | 27/29416 | 0 | 83.719 | 412.5 |
| 2.16 | balanced | 191/192 | 191 | 1599/1600 | 19/36336 | 0 | 20.057 | 617.8 |
| 2.16 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 114.2 |
| 2.17 | all | 384/384 | 384 | 3200/3200 | 0/72672 | 0 | 0.295 | 155.2 |
| 2.17 | electron | 228/228 | 228 | 1872/1872 | 0/41952 | 0 | 0.295 | 141.4 |
| 2.17 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 155.2 |
| 2.17 | live | 152/152 | 152 | 1360/1360 | 0/29416 | 0 | 0.295 | 141.4 |
| 2.17 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.295 | 155.2 |
| 2.17 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 118.2 |

[Release data](../docs/studio-2.17/Hosted-2.16-vs-2.17.json) · [Independent build](../docs/studio-2.17/Repeat-2.16-vs-2.17.json)

### Alternating editions on the same machine

| Study | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Windows · Edge | 2.16 | 8/8 | 8 | 160/160 | 3/5504 | 1 | 420.145 | 497 |
| Windows · Edge | 2.17 | 8/8 | 8 | 160/160 | 7/5504 | 1 | 310.147 | 452.9 |
| Edge repeat | 2.16 | 8/8 | 8 | 160/160 | 0/5504 | 2 | 388.145 | 480.7 |
| Edge repeat | 2.17 | 8/8 | 8 | 160/160 | 0/5504 | 2 | 380.145 | 489.5 |
| Intel · Chromium | 2.16 | 16/16 | 15 | 208/208 | 0/6888 | 0 | 0.295 | 155.6 |
| Intel · Chromium | 2.17 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 104 |
| Intel repeat | 2.16 | 16/16 | 16 | 208/208 | 7/6888 | 0 | 31.247 | 209.1 |
| Intel repeat | 2.17 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 99.4 |

On Intel, the first 2.16 Live run with an offset had all 20 attacks but the mapping differed by 80.681 ms. Counting it as an aligned 0.295 ms peak would overstate the evidence. In the second study, seven voices were late on 2.16 Balanced. All 32 Intel takes on 2.17 aligned with no late voices. Both editions restarted three times across the two Windows Edge series. The initial Edge run had seven late voices on 2.17 and three on 2.16. The reverse order had zero on each.

[Windows](../docs/studio-2.17/Windows-2.16-vs-2.17.json) · [Windows reverse order](../docs/studio-2.17/Edge-repeat-2.16-vs-2.17.json) · [Intel](../docs/studio-2.17/Intel-2.16-vs-2.17.json) · [Intel repeat](../docs/studio-2.17/Intel-repeat-2.16-vs-2.17.json)

## One-minute rehearsals

The [rehearsal](long-rehearsal.md) measures 448 steps and 160 attacks in eight four-bar blocks. The full score schedules 5,504 voices. The reference only plays probes. Focus counts blocks with a focused page. Speed divides audio time by elapsed time. A recorder clock jump can occur with the correct WAV length.

The release Intel desktop run had four late voices at step 107 with a 358.9 ms wake gap. The repeat Intel Chromium run had 23 late voices across steps 7, 14, 15 and 110, with a 684.5 ms maximum gap. These two outliers came from different runs and engines. Both still captured all attacks. The short tests alone would have missed these delays.

All 18 completed runs captured 160 attacks and aligned. The Mac WAV and recorder frame counts matched even on the Intel run with 626 recorded clock jumps. These counters describe different aspects of the capture. The worst aligned peak was 70.431 ms on Intel desktop Balanced and 43.107 ms on Intel Chromium Live. The local Windows Live score was within 0.285 ms in this run.

<details>
<summary>Local tests and both platform rounds in run order</summary>

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Recorder jumps | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Local Windows x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 36.9 | 190 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 44.2 | 117 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 47.8 | 111 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 38.4 | 116 | ok |
| Apple silicon | balanced | 61.42 | 60.21 | 98.0% | 8 | 160 | 0 | 0 | 0.285 | 257.6 | 214 | ok |
| Apple silicon Electron | balanced | 61.36 | 60.21 | 98.1% | 0 | 160 | 0 | 0 | 0.285 | 135.8 | 346 | ok |
| Apple silicon probes only | balanced | 60.7 | 60.14 | 99.1% | 8 | 160 | 0 | 0 | 0.291 | 122.6 | 48 | ok |
| Intel Mac | balanced | 60.3 | 60.22 | 99.9% | 8 | 160 | 0 | 0 | 0.295 | 123.1 | 388 | ok |
| Intel Mac Electron | balanced | 60.6 | 60.23 | 99.4% | 0 | 160 | 4 | 0 | 70.431 | 358.9 | 418 | ok |
| Intel Mac probes only | balanced | 60.18 | 60.19 | 100.0% | 8 | 160 | 0 | 0 | 0.249 | 99.2 | 53 | ok |
| Ubuntu x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 56.2 | 82 | ok |
| Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 21.1 | 121 | ok |
| Apple silicon | live | 60.51 | 60.13 | 99.4% | 8 | 160 | 0 | 0 | 0.285 | 68.3 | 286 | ok |
| Apple silicon Electron | live | 61.74 | 60.13 | 97.4% | 0 | 160 | 0 | 0 | 0.285 | 96.7 | 289 | ok |
| Apple silicon probes only | live | 60.7 | 60.11 | 99.0% | 8 | 160 | 0 | 0 | 0.285 | 72 | 56 | ok |
| Intel Mac | live | 63.62 | 60.13 | 94.5% | 8 | 160 | 23 | 0 | 43.107 | 684.5 | 626 | ok |
| Intel Mac Electron | live | 60.16 | 60.13 | 99.9% | 0 | 160 | 0 | 0 | 0.295 | 89.3 | 438 | ok |
| Intel Mac probes only | live | 60.34 | 60.13 | 99.6% | 8 | 160 | 0 | 0 | 0.295 | 79.4 | 41 | ok |

</details>

[All 18 rehearsals](rehearsals-2.17.json) · [Open the local Live report in Studio](../docs/studio-2.17/Rehearsal-2.17.json)

### Mac clocks at the beginning and end

Each window covers about 15 seconds of audio. Compare clock speed with the largest scheduler gap in the same blocks. The last column is WAV frames minus processed frames over the entire take. Bars 1–8 and 25–32 both use sums of clock readings before division.

| Host | Mode | First speed | First gap ms | Last speed | Last gap ms | Frame difference |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Apple silicon | balanced | 98.6% | 92.1 | 97.0% | 257.6 | 0 |
| Apple silicon Electron | balanced | 100.0% | 78.5 | 93.8% | 135.8 | 0 |
| Apple silicon probes only | balanced | 98.7% | 96.8 | 100.0% | 92.4 | 0 |
| Intel Mac | balanced | 99.9% | 93.8 | 99.8% | 93.4 | 0 |
| Intel Mac Electron | balanced | 98.6% | 358.9 | 99.4% | 111.7 | 0 |
| Intel Mac probes only | balanced | 100.0% | 98.9 | 100.0% | 93.6 | 0 |
| Apple silicon | live | 100.0% | 66.5 | 100.0% | 63.9 | 0 |
| Apple silicon Electron | live | 97.7% | 63.8 | 98.9% | 62.3 | 0 |
| Apple silicon probes only | live | 99.7% | 72 | 100.0% | 71.2 | 0 |
| Intel Mac | live | 92.1% | 684.5 | 98.8% | 133.2 | 0 |
| Intel Mac Electron | live | 99.8% | 54.9 | 100.0% | 64.5 | 0 |
| Intel Mac probes only | live | 99.7% | 68 | 98.9% | 79.4 | 0 |

### Interrupted Apple silicon reference

The [first repeat attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655004578/job/156304827655) on macOS 15 stopped at the 150 s timeout. The first eight bars took 15.022 s for 15.024 s of audio. Bars 17–24 took 75.328 s for 14.997 s. The six complete blocks advanced 45.024 s in 129.095 s. The unfinished tail added 3.920 s in 20.458 s. The page was visible and focused throughout the readings, and scheduler gaps peaked at 83.8 ms. The slowdown occurred with just the probes playing.

There is no final WAV or attack count for that interrupted reference. Studio leaves the final window blank. The [partial report](../docs/studio-2.17/Partial-macOS-15.json) and [short tests and desktop minute](mac-interruption-2.17.json) are separate so the earlier samples do not enter the two completed rounds twice.

A [second macOS 15 attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655004578/job/156314098344) reached four blocks. It progressed 30.037 s over 123.081 s plus a tail of 5.243 s over 26.795 s. The maximum scheduler gap was 90.7 ms. This [second partial report](../docs/studio-2.17/Partial-macOS-15-retry.json) also has no completed WAV. Its [desktop minute and 18 short pairs](mac-interruption-2.17-retry.json) include one late voice in the short controls.

The [third host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655004578/job/156318224469) completed the same reference in 60.698 s and the dense Live score in 60.513 s. Both had 160 attacks, aligned traces and no late voices. All three jobs used the same source, reference score and time limit. A successful repeat does not explain the first two timeouts.

### Cancellation and workload controls

The release test first cancels a rehearsal and then measures a second one. The matched browser study runs the full score directly. To check these differences, the [control script](test_clock_controls217.cjs) used the Studio UI in a fresh, muted Chromium process per trial. Two macOS 15 Apple silicon hosts ran the same four conditions in opposite orders. Both records include the full available 4-bar blocks and any unfinished tail. The speed below covers all available time including the tail. A timeout has no final attack count. The diagnostic records timeouts as outcomes. It cannot pass the release check for an interrupted run.

| Order | Prior cancel | Score | Blocks | Elapsed s | Audio s | Speed | Max gap ms | Attacks | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| forward | yes | reference | 8 | 60.22 | 60.11 | 99.8% | 67 | 160 | ok |
| forward | yes | dense | 8 | 72.02 | 60.13 | 83.5% | 50.3 | 160 | ok |
| forward | no | dense | 8 | 60.34 | 60.13 | 99.6% | 79.4 | 160 | ok |
| forward | no | reference | 8 | 61.30 | 60.14 | 98.1% | 111.5 | 160 | ok |
| reverse | no | reference | 8 | 60.13 | 60.11 | 100.0% | 90.5 | 160 | ok |
| reverse | no | dense | 8 | 60.60 | 60.14 | 99.2% | 44.6 | 160 | ok |
| reverse | yes | dense | 8 | 60.14 | 60.13 | 100.0% | 46.4 | 160 | ok |
| reverse | yes | reference | 8 | 60.84 | 60.11 | 98.8% | 76.4 | 160 | ok |

All eight attempts captured 160 attacks apiece without a late voice or restart. One dense run after a cancellation took 72.02 s. Its final block alone took 19.472 s for about 7.5 s of audio, with a 50.3 ms maximum scheduler gap across the run. The corresponding reversed-order condition finished in 60.14 s. Neither a prior cancellation nor score density consistently reproduced the earlier timeouts. These two hosts cannot identify a cause.

[All eight attempts](clock-controls-2.17.json)

## Matched Mac browser clocks

A windowed browser and headless Chromium ran both versions on each machine. The second round used fresh machines. The [guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.17/#clocks) charts the first round. A dash indicates missing or unavailable data, including recorder counters absent in 2.16.

All 12 first-round takes finished with 160 attacks and no late voices. On the repeat, 2.16 had 37 late voices, an offset macOS 26 trace with 160 attacks and a 159-attack Intel window capture. All six 2.17 repeats captured 160 attacks with aligned traces and no late voices. One 2.17 windowed macOS 15 Apple silicon run restarted once. That restart and the 96.3% closing speed on the macOS 26 headless run are still relevant, even though both captured the full score.

<details>
<summary>First comparison on three Mac runners</summary>

| Host | Launch | Studio | Bars 1–8 | Bars 25–32 | Blocks | Elapsed s | Audio s | Attacks | Late voices | Restarts | Gap ms | Recorder jumps | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| macOS 15 · Apple silicon | headless | 2.16 | 99.9% | 100% | 8 | 60.17 | 60.13 | 160 | 0 | 0 | 45.2 | — | ok |
| macOS 15 · Apple silicon | headless | 2.17 | 100% | 100% | 8 | 60.13 | 60.13 | 160 | 0 | 0 | 45 | 401 | ok |
| macOS 15 · Apple silicon | window | 2.17 | 99.5% | 99.9% | 8 | 60.22 | 60.13 | 160 | 0 | 0 | 72.9 | 348 | ok |
| macOS 15 · Apple silicon | window | 2.16 | 97.6% | 100% | 8 | 60.92 | 60.13 | 160 | 0 | 0 | 74.3 | — | ok |
| macOS 26 · Apple silicon | window | 2.16 | 100% | 100% | 8 | 60.13 | 60.13 | 160 | 0 | 0 | 103 | — | ok |
| macOS 26 · Apple silicon | window | 2.17 | 99.6% | 100% | 8 | 60.24 | 60.13 | 160 | 0 | 0 | 160.6 | 350 | ok |
| macOS 26 · Apple silicon | headless | 2.17 | 100% | 99.9% | 8 | 60.17 | 60.15 | 160 | 0 | 0 | 135.5 | 320 | ok |
| macOS 26 · Apple silicon | headless | 2.16 | 97.8% | 100% | 8 | 60.79 | 60.13 | 160 | 0 | 0 | 148.8 | — | ok |
| macOS 15 · Intel | window | 2.16 | 99.1% | 98.6% | 8 | 61.22 | 60.14 | 160 | 0 | 0 | 433.4 | — | ok |
| macOS 15 · Intel | window | 2.17 | 97.6% | 100% | 8 | 60.75 | 60.13 | 160 | 0 | 0 | 101.1 | 371 | ok |
| macOS 15 · Intel | headless | 2.17 | 100% | 99.4% | 8 | 60.27 | 60.13 | 160 | 0 | 0 | 128.3 | 430 | ok |
| macOS 15 · Intel | headless | 2.16 | 98.8% | 100% | 8 | 60.77 | 60.13 | 160 | 0 | 0 | 151.3 | — | ok |

</details>

<details>
<summary>Same order on three fresh Mac runners</summary>

| Host | Launch | Studio | Bars 1–8 | Bars 25–32 | Blocks | Elapsed s | Audio s | Attacks | Late voices | Restarts | Gap ms | Recorder jumps | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| macOS 15 · Apple silicon | headless | 2.16 | 100% | 100% | 8 | 60.15 | 60.13 | 160 | 9 | 0 | 83.3 | — | ok |
| macOS 15 · Apple silicon | headless | 2.17 | 100% | 98.2% | 8 | 60.74 | 60.13 | 160 | 0 | 0 | 73.1 | 297 | ok |
| macOS 15 · Apple silicon | window | 2.17 | 99.9% | 99.9% | 8 | 60.41 | 60.26 | 160 | 0 | 1 | 213.4 | 465 | ok |
| macOS 15 · Apple silicon | window | 2.16 | 98.4% | 97.4% | 8 | 63.38 | 60.13 | 160 | 0 | 0 | 74.9 | — | ok |
| macOS 26 · Apple silicon | window | 2.16 | 99.5% | 99.9% | 8 | 60.22 | 60.13 | 160 | 0 | 0 | 136 | — | incomplete |
| macOS 26 · Apple silicon | window | 2.17 | 100% | 98.9% | 8 | 60.69 | 60.13 | 160 | 0 | 0 | 130.7 | 363 | ok |
| macOS 26 · Apple silicon | headless | 2.17 | 98.7% | 96.3% | 8 | 61.03 | 60.13 | 160 | 0 | 0 | 50 | 350 | ok |
| macOS 26 · Apple silicon | headless | 2.16 | 97.6% | 97.8% | 8 | 61.29 | 60.13 | 160 | 10 | 0 | 136 | — | ok |
| macOS 15 · Intel | window | 2.16 | 92.8% | 100% | 8 | 61.38 | 60.21 | 159 | 15 | 1 | 588.4 | — | incomplete |
| macOS 15 · Intel | window | 2.17 | 99.5% | 99.9% | 8 | 60.44 | 60.13 | 160 | 0 | 0 | 143.4 | 534 | ok |
| macOS 15 · Intel | headless | 2.17 | 98.8% | 99.8% | 8 | 60.43 | 60.13 | 160 | 0 | 0 | 157.5 | 432 | ok |
| macOS 15 · Intel | headless | 2.16 | 97.5% | 99.9% | 8 | 60.91 | 60.13 | 160 | 3 | 0 | 527.3 | — | ok |

</details>

[First comparison](mac-browser-2.17.json) · [Repeat](mac-repeat-2.17.json) · [Open clock investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

## Windows exits and installation

The [first Windows Setup attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655001330/job/156311147699) **stopped after the update**. Setup had passed all three file checks and finished. After the new app exited in the interruption exercise, exclusive reads of its executable returned sharing violation 32 on all 21 checks. Sampling began 12 ms after the observed exit. The last refusal was 2,012 ms after that notification. The editor and metadata were readable on the first pass. This is a failed observation, with no evidence of a completed rollback on that host. The samples cannot identify the holder or show when access eventually returned.

The [fresh runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655001330/job/156313908618) passed with the same time limit. It also checked a deliberate refusal while the prior app was protected, reopened the Project MIDI file in 2.16 and verified the saved profile. The [Windows fixture](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50654383810/job/156302862829) ran ten cases. In one, a second reader arrived while Setup waited on a different file. The executable cleared on the second attempt. All nine editor reads failed, Setup refused the install and the files stayed unchanged.

Both completed Windows runs refused the occupied executable after nine sharing violations and returned exit code 7. The original profile and files matched their pre-test digests. All 42 post-exit file checks in these two runs succeeded on the first sample. The largest time to observe all three files free was 41 ms in the release run and 108 ms in the repeat. Those measurements do not supersede the earlier sharing conflict.

The entries below give milliseconds after the exit notification. Delay is the time before sampling started. The three file times are measured from that start, in executable / editor / metadata order. The bound adds the delay and the latest successful sample. It is an upper bound on when the observer first verified availability, with no guarantee that the file stayed free.

| Visit | Release delay | Files | Bound | Repeat delay | Files | Bound |
| --- | ---: | --- | ---: | ---: | --- | ---: |
| seed | 10 | 31 / 31 / 31 | 41 | 14 | 94 / 94 / 94 | 108 |
| reopen | 10 | 16 / 16 / 16 | 26 | 15 | 0 / 0 / 0 | 15 |
| open | 9 | 0 / 0 / 0 | 9 | 0 | 16 / 16 / 16 | 16 |
| restart | 6 | 0 / 0 / 0 | 6 | 11 | 0 / 0 / 0 | 11 |
| rollback | 17 | 0 / 0 / 0 | 17 | 10 | 0 / 0 / 0 | 10 |
| retry | 5 | 0 / 0 / 0 | 5 | 13 | 0 / 0 / 0 | 13 |
| retry-restart | 17 | 0 / 0 / 0 | 17 | 13 | 0 / 0 / 0 | 13 |

[Stopped attempt](windows-stopped-2.17.json) · [Accepted probe logs](windows-probes-2.17.json) · [Interpret the measurements](../desktop/install_check.md) · [Follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)

### Six desktop packages

Each accepted installation test checked a clean start and removal, an upgrade from 2.16, interruption of the test driver, restart, rollback, snapshot restoration, retry and removal. It compared the project with the original. The staged downloads come from the release column. The repeat built its own packages. The macOS Apple silicon jobs used macOS 26 and 15 respectively. Each Windows Setup job has nine intermediate journals checked against the final record.

| Package | Release | Independent build |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655001330/job/156313908618) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655004578/job/156323592290) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655001330/job/156311147668) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655004578/job/156323592252) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655001330/job/156311147679) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655004578/job/156323592271) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655001330/job/156311147651) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655004578/job/156323592275) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655001330/job/156311147667) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655004578/job/156323592305) |

[Installation receipts](installations-2.17.json) · [Download and verify](distribution.md)

Windows and Linux packages lack publisher signatures. The Mac builds lack Developer ID signing and notarization. Test runners have development dependencies. These checks do not establish how a browser download will behave under a particular machine’s trust policy.

## Project continuity and hardware recovery

The [13-editor check](continuity-2.17.json) includes both 1.0 candidates and 2.7 through 2.17. All twelve earlier Project MIDI files opened in 2.17. The [Bass and Keys range review](../recovery/range_sources.md) compares the last report with each earlier report for the same unit and revision. It separates exact agreement, conflicting declarations, partial coverage and cases where independence is unknown. Tests use synthetic declarations. There was no hardware access, physical backup, restore or firmware installation. [Physical verification remains open](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

## Reproduction

The [distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/bf9ed9ced70123feee92b22c8f17496db50d06bf) pins the editor and built packages. The guide, comparison workflows and results were completed separately. The first [web test](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655226878) could read the previous clock table before the new file loaded. The [test correction](https://github.com/fantuz/KORG-VOLCA-revival/commit/23efde7) waits for the imported report. The editor digest stayed unchanged.

| File | SHA-256 |
| --- | --- |
| Studio HTML | `891c353ec01c3b06101a85ff7da4864b99bcbbc0ac67a6d906e769a8aee4841d` |
| Portable ZIP | `e44ef4e3fc99b1fcaab8fcac377a72291981fb0086ff2eb2cd3a1ed8bcc9c3c9` |

[Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655001330) · [Independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655004578) · [Mac browsers](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655007358) · [Mac repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50657848745) · [Clock controls](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50659537844) · [Intel probes](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655010022) · [Intel repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655012698) · [Warm starts](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655015675) · [Warm repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50657909474) · [Desktop and browser](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50657060039) · [Web](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655757382) · [Recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50654999340)
