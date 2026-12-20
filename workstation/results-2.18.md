# Studio 2.18 timing and installation results

[Play Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Interactive field guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.18/) · [Intel Mac worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.18/intel.html) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.18.0) · [Reproduce the checks](../DEVELOPMENT.md#studio-218-checks)

## What changed for a performer

- **For a dense first chord**, try a local preview before Play. The 160 measured 2.18 starts following an audible preview met all opening deadlines. Silent and cold starts still had outliers.
- **For quick edits**, check the last read shown in Live edits. The 2.18 Windows comparison played 140 of 140 additions on the requested pass, but a replacement scene can wait a bar.
- **For a show**, rehearse the whole score on your output device. The paired Intel desktop test improved. Other Intel hosts still had a silent first note, offset recordings and long timer gaps. Four macOS 15 Apple silicon browser checks timed out. [Compare clock windows](#mac-clock-windows) before trusting the first few bars.
- **For an upgrade**, close Studio before replacing files. A known Windows reader still blocked the installer at two seconds. The later read-only check records when it cleared.

These are muted tests with generated songs, internal audio and simulated or disabled MIDI. They measure software scheduling and the recorded signal. No musician, USB cable, speaker or audio interface is in the timing path. For a show, test the actual set with the intended output device. Keep a project export before upgrading.

## Cold starts and Play after preview

Dense Live playback can [prepare the first chord](chord-preparation.md) before the scheduling deadline. The first start on a sufficiently old running clock keeps its 24 ms lead. A new dense local clock still uses 40 ms of warm-up and a 44 ms lead. Studio now reports the **smallest scheduling margin of the opening step**. If that number is negative, at least one voice missed its deadline, even if the first attack sounded promptly.

The [start test](test_first_audio_ui.cjs) measures the time from the Play handler to the first above-threshold frame in a muted recording. Six Mac runners and the same local Windows PC in two rounds contributed **960 clicks**. Each condition uses a fresh page per click, alternating editions in blocks of eight. A cold test opens audio for Play. The two warm conditions use a clock at least 550 ms old, either silent or after a verified sounding preview followed by quiet. Each row covers 20 clicks per host per edition. The totals combine four hosts within a round. The p95 is the nearest rank. A late chord contains at least one late voice.

In 2.18 the first clock timer on a cold dense Play begins **before** Studio prepares disconnected audio nodes. This lets some construction overlap the wait for clock progress. A clock already ready on the first check can skip the reserve. Record keeps its original preparation order. The [per-click data](warm-2.18.json) include the preparation phase and margins across the full first chord.

**Cold Play was mixed.** Intel median time barely changed in round one (181.9 → 182.3 ms) and improved in round two (186.5 → 174.2 ms). Intel’s worst click improved in the first round and got slower in the second. Every Intel cold chord met all twelve deadlines. On Apple silicon with macOS 15, medians rose in both rounds and one 2.18 start missed all twelve deadlines. Across the four hosts, p95 improved in both rounds, while the longest 2.18 click took 446.842 ms.

<details>
<summary>Cold Play on a fresh audio context</summary>

| Round | Host | Studio | Clicks | Median | p95 | Max | Min margin | Late chords | Late voices |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Windows | 2.17 | 20 | 144.942 | 165.542 | 207.342 | 33.333 | 0 | 0/240 |
| 1 | Windows | 2.18 | 20 | 145.692 | 160.342 | 195.842 | 33.333 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.17 | 20 | 170.342 | 383.642 | 410.342 | 33.333 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.18 | 20 | 196.842 | 344.142 | 378.742 | -36 | 1 | 12/240 |
| 1 | macOS 26 · Apple silicon | 2.17 | 20 | 196.492 | 392.942 | 423.842 | 38.667 | 0 | 0/240 |
| 1 | macOS 26 · Apple silicon | 2.18 | 20 | 183.542 | 212.642 | 446.842 | 33.333 | 0 | 0/240 |
| 1 | macOS 15 · Intel | 2.17 | 20 | 181.873 | 336.623 | 340.823 | 38.195 | 0 | 0/240 |
| 1 | macOS 15 · Intel | 2.18 | 20 | 182.273 | 309.323 | 323.523 | 32.39 | 0 | 0/240 |
| 1 | All four hosts | 2.17 | 80 | 172.583 | 383.642 | 423.842 | 33.333 | 0 | 0/960 |
| 1 | All four hosts | 2.18 | 80 | 176.782 | 309.323 | 446.842 | -36 | 1 | 12/960 |
| 2 | Windows | 2.17 | 20 | 142.292 | 145.942 | 191.342 | 33.333 | 0 | 0/240 |
| 2 | Windows | 2.18 | 20 | 141.842 | 148.842 | 151.242 | 33.333 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.17 | 20 | 176.492 | 427.242 | 429.142 | 33.333 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.18 | 20 | 195.392 | 212.642 | 219.242 | 33.333 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.17 | 20 | 194.542 | 307.742 | 436.442 | 38.667 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.18 | 20 | 182.592 | 209.342 | 209.742 | 38.667 | 0 | 0/240 |
| 2 | macOS 15 · Intel | 2.17 | 20 | 186.523 | 236.323 | 271.623 | 20.78 | 0 | 0/240 |
| 2 | macOS 15 · Intel | 2.18 | 20 | 174.173 | 245.823 | 276.023 | 32.39 | 0 | 0/240 |
| 2 | All four hosts | 2.17 | 80 | 172.673 | 271.623 | 436.442 | 20.78 | 0 | 0/960 |
| 2 | All four hosts | 2.18 | 80 | 161.992 | 228.523 | 276.023 | 32.39 | 0 | 0/960 |

</details>

**After a sounding preview**, all 160 chords per edition met every deadline. A silent running context had a similar median near 31 ms, but five 2.18 chords missed versus three in 2.17, all on Intel. The worst margin fell from −22.44 to −34.05 ms. Preview results show what happened on these runners. They do not guarantee a fix on a particular Mac.

One [additional Intel session](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665865158/job/156338764012) stopped at click 93. The first 80 warm and 12 cold chords met their deadlines. The next 2.18 cold capture had **zero silent frames** before signal. The observer requires at least 128. Its 82.1 ms reading coincided with arming, so it cannot establish onset latency. The [92 usable rows and rejected capture](start-interruption-2.18.json) are separate from the two complete rounds. The repeated job used the same threshold.

A [second interrupted series](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665865158/job/156355856995) logged [59 more valid clicks](start-interruption-2.18-retry.json). Two of the 20 silent-warm 2.18 chords missed deadlines across ten voices. None of the other 39 chords missed. The twentieth preview condition, scheduled for 2.17, failed to confirm both signal and subsequent quiet within six seconds. That check precedes Play and yielded no click measurement. Both interruptions matter when interpreting the complete sessions.

<details>
<summary>Running audio clock with no preview note</summary>

| Round | Host | Studio | Clicks | Median | p95 | Max | Min margin | Late chords | Late voices |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Windows | 2.17 | 20 | 31.221 | 31.542 | 32.342 | 13.333 | 0 | 0/240 |
| 1 | Windows | 2.18 | 20 | 31.142 | 31.942 | 32.142 | 13.333 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.17 | 20 | 30.542 | 31.042 | 31.242 | 18.667 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.18 | 20 | 30.542 | 30.742 | 30.900 | 18.667 | 0 | 0/240 |
| 1 | macOS 26 · Apple silicon | 2.17 | 20 | 30.642 | 31.442 | 32.842 | 13.333 | 0 | 0/240 |
| 1 | macOS 26 · Apple silicon | 2.18 | 20 | 30.642 | 31.242 | 31.642 | 13.333 | 0 | 0/240 |
| 1 | macOS 15 · Intel | 2.17 | 20 | 30.823 | 31.423 | 32.223 | 0.78 | 0 | 0/240 |
| 1 | macOS 15 · Intel | 2.18 | 20 | 30.773 | 31.623 | 40.259 | -34.05 | 2 | 12/240 |
| 1 | All four hosts | 2.17 | 80 | 30.742 | 31.542 | 32.842 | 0.78 | 0 | 0/960 |
| 1 | All four hosts | 2.18 | 80 | 30.733 | 31.623 | 40.259 | -34.05 | 2 | 12/960 |
| 2 | Windows | 2.17 | 20 | 31.142 | 31.342 | 32.042 | 13.333 | 0 | 0/240 |
| 2 | Windows | 2.18 | 20 | 31.142 | 31.442 | 31.642 | 13.333 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.17 | 20 | 30.642 | 31.142 | 31.442 | 18.667 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.18 | 20 | 30.692 | 31.442 | 31.942 | 18.667 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.17 | 20 | 30.642 | 30.942 | 30.942 | 18.667 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.18 | 20 | 30.642 | 30.742 | 33.942 | 13.333 | 0 | 0/240 |
| 2 | macOS 15 · Intel | 2.17 | 20 | 31.323 | 36.136 | 44.859 | -22.44 | 3 | 18/240 |
| 2 | macOS 15 · Intel | 2.18 | 20 | 30.991 | 31.923 | 32.223 | -34.05 | 3 | 13/240 |
| 2 | All four hosts | 2.17 | 80 | 30.942 | 31.923 | 44.859 | -22.44 | 3 | 18/960 |
| 2 | All four hosts | 2.18 | 80 | 30.823 | 31.723 | 33.942 | -34.05 | 3 | 13/960 |

</details>

<details>
<summary>Running clock after a verified preview note</summary>

| Round | Host | Studio | Clicks | Median | p95 | Max | Min margin | Late chords | Late voices |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Windows | 2.17 | 20 | 31.142 | 31.842 | 31.942 | 13.333 | 0 | 0/240 |
| 1 | Windows | 2.18 | 20 | 31.142 | 31.842 | 32.342 | 13.333 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.17 | 20 | 30.542 | 30.642 | 31.142 | 18.667 | 0 | 0/240 |
| 1 | macOS 15 · Apple silicon | 2.18 | 20 | 30.642 | 30.842 | 30.842 | 18.667 | 0 | 0/240 |
| 1 | macOS 26 · Apple silicon | 2.17 | 20 | 30.692 | 31.442 | 31.742 | 18.667 | 0 | 0/240 |
| 1 | macOS 26 · Apple silicon | 2.18 | 20 | 30.592 | 31.042 | 31.142 | 18.667 | 0 | 0/240 |
| 1 | macOS 15 · Intel | 2.17 | 20 | 30.723 | 30.823 | 30.823 | 18.195 | 0 | 0/240 |
| 1 | macOS 15 · Intel | 2.18 | 20 | 30.723 | 30.923 | 31.023 | 18.195 | 0 | 0/240 |
| 1 | All four hosts | 2.17 | 80 | 30.723 | 31.542 | 31.942 | 13.333 | 0 | 0/960 |
| 1 | All four hosts | 2.18 | 80 | 30.723 | 31.342 | 32.342 | 13.333 | 0 | 0/960 |
| 2 | Windows | 2.17 | 20 | 31.142 | 31.242 | 31.242 | 13.333 | 0 | 0/240 |
| 2 | Windows | 2.18 | 20 | 31.142 | 31.242 | 31.442 | 13.333 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.17 | 20 | 30.742 | 31.342 | 31.442 | 18.667 | 0 | 0/240 |
| 2 | macOS 15 · Apple silicon | 2.18 | 20 | 30.742 | 31.742 | 35.942 | 18.667 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.17 | 20 | 30.742 | 31.742 | 31.742 | 13.333 | 0 | 0/240 |
| 2 | macOS 26 · Apple silicon | 2.18 | 20 | 30.742 | 31.742 | 32.042 | 18.667 | 0 | 0/240 |
| 2 | macOS 15 · Intel | 2.17 | 20 | 30.973 | 31.423 | 31.423 | 18.195 | 0 | 0/240 |
| 2 | macOS 15 · Intel | 2.18 | 20 | 31.023 | 31.623 | 33.323 | 12.39 | 0 | 0/240 |
| 2 | All four hosts | 2.17 | 80 | 30.983 | 31.442 | 31.742 | 13.333 | 0 | 0/960 |
| 2 | All four hosts | 2.18 | 80 | 31.032 | 31.742 | 35.942 | 12.39 | 0 | 0/960 |

</details>

[First round](warm-2.18.json) · [Second round](warm-repeat-2.18.json)

### Other starts

The following smaller controls use two clicks per Live cell per edition and four per Balanced cell. Each value shows the median in milliseconds for 2.17 → 2.18. Keep Record and cold Play separate from preview-assisted starts.

| Mode · action · context · chord | Windows | Intel Mac | Intel Mac repeat |
| --- | ---: | ---: | ---: |
| Live · Play · cold · sparse | 168.9 → 142.2 | 243.9 → 250.8 | 156.7 → 207.0 |
| Live · Play · cold · dense | 138.8 → 146.1 | 143.1 → 224.6 | 194.5 → 224.0 |
| Live · Play · warm · sparse | 31.7 → 31.6 | 31.2 → 31.5 | 31.0 → 31.2 |
| Live · Play · warm · dense | 31.2 → 31.1 | 32.5 → 31.1 | 30.7 → 30.7 |
| Live · Record · cold · dense | 142.6 → 138.4 | 240.2 → 244.5 | 162.4 → 165.6 |
| Balanced · Play · cold · sparse | 205.8 → 200.8 | 594.5 → 485.5 | 437.8 → 333.6 |
| Balanced · Play · cold · dense | 289.5 → 287.9 | 554.8 → 482.9 | 574.8 → 575.4 |
| Balanced · Play · warm · sparse | 42.6 → 42.4 | 42.4 → 42.3 | 42.2 → 42.3 |
| Balanced · Play · warm · dense | 135.3 → 135.3 | 135.1 → 135.1 | 134.9 → 134.9 |
| Balanced · Record · cold · dense | 288.4 → 310.1 | 512.7 → 572.4 | 485.4 → 396.6 |

In both of these small Intel samples cold dense Live Play was slower in 2.18. The warm dense median stayed close to 31 ms. Use the larger series above for a distribution. In the separate artificial delay cases, all 144 probes across the two modes and both editions were detected.

The [opening-step test](test_opening_ui.cjs) also deliberately delays preparation. A shifted first probe is a scheduling observation. A close second attack can be obscured by an earlier sound. [Probe spacing](probe-spacing.md) describes when the evidence cannot separate these explanations. The detector still requires 100 ms spacing.

| Mode | Studio | Trials | Setup range ms | Shifted first probes | Largest shift ms | Attacks | Late voices |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Live | 2.17 | 6 | 37.333–40 | 0 | 0 | 36 | 0 |
| Live | 2.18 | 6 | 37.333–37.732 | 0 | 0 | 36 | 0 |
| Balanced | 2.17 | 6 | 117.333–119.002 | 0 | 0 | 36 | 0 |
| Balanced | 2.18 | 6 | 117.333–119.002 | 0 | 0 | 36 | 0 |

[Windows first-note controls](../docs/studio-2.18/First-note-Windows.json) · [Live, Intel and injected controls](clicks-2.18.json)

## Scheduling stalls

Studio can now prepare the next local step earlier if construction of the previous chord consumed at least 24 ms. The check looks at audible voices and excludes Stage, external routing and armed Overdub. [Scheduling details and controls](chord-preparation.md) describe the limits.

The [32 controlled replays](intel-stalls-2.18.json) combine delays observed on Intel in 2.17 with a **hypothetical** preceding chord. The original logs omit setup timings for on-time voices. Each scenario also ran without the extra chord cost, without the wake gap and with neither. The counts below are for the combined condition. In the zero-cost control both versions had the same late counts.

| Archived steps | Wake gap ms | Mode | Assumed previous setup ms | Late in 2.17 | Late in 2.18 |
| --- | ---: | --- | ---: | ---: | ---: |
| 7 | 18.1 | Live | 24 | 1 | 0 |
| 14 and 15 | 684.5 | Live | 24 | 3 | 0 |
| 107 | 358.9 | Balanced | 80 | 4 | 0 |
| 110 | 90.3 | Live | 24 | 3 | 3 |

At steps 14 and 15 a restart still occurred later. At step 110 the last setup ran 0.417 ms over budget. These results test how Studio reacts to an available warning. They cannot establish what happened on the original hardware.

### Replay a roll with and without warnings

The [controlled replay](test_live_stall_ui.cjs) puts a dense roll at step 56. One warning pauses the scheduler for 210 ms. Two shorter warnings pause it for 100 ms each. The control skips those warnings. All three scenarios still inject the main delay. Actual gaps vary with host activity. Compare the time available on entry with the margin after preparing the last roll voice. The larger scheduling window is temporary and applies only to eligible local playback. A longer window also means more steps may already have been read when you edit.

With either warning, all 12 replays across Windows and Intel prepared the roll in time. With no warning, both editions missed two voice deadlines on each host. All 16 recordings captured every attack. The warning in this test is a timer gap. The simulated slow-chord cases above exercise the separate setup-cost rule.

<details>
<summary>All injected delays on Windows and Intel macOS</summary>

| Host | Studio | Scenario | Warnings ms | Window ms | Entry ms | Min margin ms | Late on roll | Late in take | Restarts | Attacks | Capture |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Windows | 2.17 | single | 235.3 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.18 | single | 217.1 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.18 | single | 217.2 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.17 | single | 218.5 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.17 | single | 225.3 | 400 | 394.964 | 180.179 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.18 | single | 224.5 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.18 | single | 222.2 | 400 | 374.646 | 159.862 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.17 | single | 226 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.17 | pair | 105.2 + 101.6 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.18 | pair | 104.7 + 101.6 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.17 | pair | 107.2 + 101.6 | 400 | 377.549 | 162.764 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.18 | pair | 105.6 + 101.6 | 400 | 374.646 | 159.862 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.17 | none | — | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Windows | 2.18 | none | — | 208 | 200.333 | -15.667 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.17 | none | — | 208 | 191.789 | -22.995 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.18 | none | — | 208 | 197.594 | -17.19 | 2 | 2 | 0 | 20 | ok |

</details>

[Replayed stalls](stalls-2.18.json)

## Intel desktop and browser

The same Intel Mac ran both verified desktop disk images and both standalone editors. The six desktop and four Chromium minutes captured **1,600 of 1,600 attacks**, with no late voices or restarts. Across 30 shorter desktop Live takes per edition, total late voices fell from seven to four. The largest aligned residual fell from 53.991 to 16.259 ms. The short browser sample had just four Live takes per edition. These results describe one runner.

Each row is one launch in run order. Short columns count Live takes only. First margin is the smallest first-voice margin in its sustained short tests. The remaining columns describe the continuous minute.

| Engine | Version | Short aligned | Short late | Short peak ms | First margin ms | Elapsed s | Attacks | Late | Restarts | Peak ms | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Desktop | 2.17.0 | 10/10 | 4 | 53.991 | 44 | 60.17 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.18.0 | 10/10 | 1 | 16.259 | 44 | 60.25 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.18.0 | 10/10 | 0 | 0.295 | 44 | 60.13 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.17.0 | 10/10 | 3 | 0.295 | 41.098 | 60.13 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.17.0 | 10/10 | 0 | 0.295 | 41.098 | 60.27 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.18.0 | 10/10 | 3 | 0.295 | 41.098 | 60.17 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.18.0 | 2/2 | 0 | 0.295 | 44 | 60.56 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.17.0 | 2/2 | 0 | 0.295 | 44 | 60.22 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.17.0 | 2/2 | 0 | 0.295 | 44 | 60.36 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.18.0 | 2/2 | 0 | 0.295 | 41.098 | 60.20 | 160 | 0 | 0 | 0.295 | ok |

[Paired app and Chromium reports](intel-apps-2.18.json) · [Record your own Intel Mac session](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.18/intel.html)

## Deferred edits through loops

For an eligible single-step change, Studio queues the change before copying the full project for Undo. The editor retains the original cell. History measures the time since the last read of that exact scene, lane and step. A [controlled replay](test_edit_feedback_ui.cjs) put the two archived 14.7 ms clicks on short Bass loops and a replaced scene request. All four cases passed local audio and Undo/Redo checks. The 10 ms copy delay was simulated. The archive cannot prove copying caused a missed note.

An edit made after Studio reads a step can wait until that same step is read again. The [history](edit-feedback.md#follow-a-step-across-scenes) now shows the scenes actually traversed, including a replaced launch. Reading the same address in another scene does not confirm the change. The separate A/B rehearsal plays snapshots and cannot confirm a pending main-transport edit.

The [browser checks](test_edit_feedback_ui.cjs) cover scene returns, replaced requests, short loops and rehearsal isolation. The separate recorded experiment below alternated editions across four two-minute Windows sessions. It counts heard additions and silent removals. The “already read” set is a subset of the before-beat clicks. The next-pass count checks the repeat independently. Frame jumps describe the recording clock.

| Studio | Same pass | Before beat | Already read | Removals silenced | Next pass | Controls | Frame jumps |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.18 | 70/70 | 70/70 | 24/24 | 70/70 | 70 | 31 | 96 |
| 2.17 | 69/70 | 69/70 | 16/17 | 70/70 | 70 | 31 | 115 |
| 2.17 | 68/70 | 68/70 | 13/15 | 70/70 | 70 | 31 | 99 |
| 2.18 | 70/70 | 70/70 | 18/18 | 70/70 | 70 | 31 | 131 |

On this Windows PC the two 2.18 sessions played 140 of 140 additions on the intended pass, including all 42 additions to steps already read. In 2.17 three additions waited a loop. They arrived only 4, 4 and 6.7 ms before the beat. The closest 2.18 addition had 14.7 ms left. These are different click timings, so the result alone cannot quantify the benefit from moving the copy. Both versions silenced all 140 removals.

**Replace a scene early.** In [six simulated scene launches](edit-feedback.md#replacing-a-scene-near-the-downbeat) at 40 BPM, a 25 ms chord setup brought the following downbeat read forward from 32 to 383 ms before the beat. Clicking C with 360 ms left replaced B in the control and waited another bar in the slow case. The scheduler still honors the next unscheduled bar. [#222](https://github.com/fantuz/KORG-VOLCA-revival/issues/222) tracks showing the target bar directly.

[Edit observations from all four sessions](edits-2.18.json)

## Hosted short tests

Each round contains 96 pairs per edition. Each pair compares Balanced with either Live or Stage. The engine and mode groups overlap. The [2.17 baseline](results-2.17.md) comes from different machines. The same-machine tables below control for the host. A complete capture may still have offset markers. Peak is the maximum timing residual among aligned captures, in milliseconds. Gap is the longest interval between scheduler calls.

The two completed 2.18 rounds captured **3,199 of 3,200 attacks**. The incomplete take, three additional offset traces, all five late voices and both restarts occurred on Intel Macs. The longest timer gap, 1,403.1 ms, occurred in a sustained Balanced desktop run. Its residual after rescheduling was only 0.272 ms. Report the gap and restart alongside residuals.

In [one desktop reference take](sparse-opening.md) both the meter and the WAV were silent in the first marker window. A 237.224 ms shift followed by an immediate restart could cancel the pending note. This reproduced in both versions with a simulated clock. Advancing one 128-frame quantum before restarting restored the attack in the test. The original stop time is unknown. The hosted result remains a miss.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.17 | all | 384/384 | 384 | 3200/3200 | 0/72672 | 0 | 0.295 | 155.2 |
| 2.17 | electron | 228/228 | 228 | 1872/1872 | 0/41952 | 0 | 0.295 | 141.4 |
| 2.17 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 155.2 |
| 2.17 | live | 152/152 | 152 | 1360/1360 | 0/29416 | 0 | 0.295 | 141.4 |
| 2.17 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.295 | 155.2 |
| 2.17 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 118.2 |
| 2.18 | all | 383/384 | 380 | 3199/3200 | 5/72672 | 2 | 22.449 | 1403.1 |
| 2.18 | electron | 227/228 | 224 | 1871/1872 | 4/41952 | 2 | 7.959 | 1403.1 |
| 2.18 | chromium | 156/156 | 156 | 1328/1328 | 1/30720 | 0 | 22.449 | 342.3 |
| 2.18 | live | 151/152 | 148 | 1359/1360 | 4/29416 | 1 | 22.449 | 382.9 |
| 2.18 | balanced | 192/192 | 192 | 1600/1600 | 1/36336 | 1 | 0.295 | 1403.1 |
| 2.18 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 178.2 |

[Release data](../docs/studio-2.18/Hosted-2.17-vs-2.18.json) · [Independent build](../docs/studio-2.18/Repeat-2.17-vs-2.18.json)

### Alternating editions on the same machine

| Study | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Windows · Edge | 2.17 | 8/8 | 8 | 160/160 | 0/5504 | 2 | 428.145 | 536.2 |
| Windows · Edge | 2.18 | 8/8 | 8 | 160/160 | 0/5504 | 1 | 348.145 | 498.3 |
| Edge repeat | 2.17 | 8/8 | 8 | 160/160 | 0/5504 | 1 | 348.145 | 556.2 |
| Edge repeat | 2.18 | 8/8 | 8 | 160/160 | 7/5504 | 1 | 489.478 | 560.7 |
| Intel · Chromium | 2.17 | 16/16 | 15 | 208/208 | 0/6888 | 0 | 0.295 | 115.7 |
| Intel · Chromium | 2.18 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 215 |
| Intel repeat | 2.17 | 16/16 | 15 | 208/208 | 0/6888 | 0 | 0.295 | 192.1 |
| Intel repeat | 2.18 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 141.1 |

Both Intel comparisons captured every attack without a late voice or restart in either edition. One 2.17 trace per run was offset. All 32 new takes aligned. Edge had larger deviations. In the reverse order, the 2.18 peak rose to 489.478 ms with seven late voices, while 2.17 reached 348.145 ms with none. In the first order the 2.18 peak was lower. A detected and aligned attack can still occur late after a transport restart.

[Windows](../docs/studio-2.18/Windows-2.17-vs-2.18.json) · [Windows reverse order](../docs/studio-2.18/Edge-repeat-2.17-vs-2.18.json) · [Intel](../docs/studio-2.18/Intel-2.17-vs-2.18.json) · [Intel repeat](../docs/studio-2.18/Intel-repeat-2.17-vs-2.18.json)

## One-minute rehearsals

The [rehearsal](long-rehearsal.md) measures 448 steps and 160 attacks in eight four-bar blocks. The full score schedules 5,504 voices. The reference only plays probes. Focus counts blocks with a focused page. Speed divides audio time by elapsed time. A recorder clock jump can occur with the correct WAV length.

The 18 full-length recordings contained all 2,880 attacks. One Intel Chromium Live trace was offset and remains incomplete. That run and the separate Intel Balanced browser run had 10 and 9 late voices respectively. No other minute in this table had a late voice. The Intel desktop Live minute had a 620.9 ms gap but no restart. No extra macOS 15 timeout is counted as a completed minute.

<details>
<summary>Local tests and both platform rounds in run order</summary>

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Recorder jumps | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Local Windows x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 34.5 | 285 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 53.7 | 228 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 42.2 | 75 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 44.3 | 206 | ok |
| Apple silicon | balanced | 62.05 | 60.21 | 97.0% | 8 | 160 | 0 | 0 | 0.285 | 148 | 277 | ok |
| Apple silicon Electron | balanced | 60.21 | 60.21 | 100.0% | 0 | 160 | 0 | 0 | 0.285 | 141 | 374 | ok |
| Apple silicon probes only | balanced | 60.15 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 158.6 | 62 | ok |
| Intel Mac | balanced | 60.58 | 60.22 | 99.4% | 8 | 160 | 9 | 0 | 0.295 | 331 | 566 | ok |
| Intel Mac Electron | balanced | 61.15 | 60.21 | 98.5% | 0 | 160 | 0 | 0 | 0.295 | 303.1 | 508 | ok |
| Intel Mac probes only | balanced | 60.56 | 60.12 | 99.3% | 8 | 160 | 0 | 0 | 0.249 | 113.1 | 44 | ok |
| Ubuntu x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 30 | 95 | ok |
| Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 28 | 132 | ok |
| Apple silicon | live | 61.13 | 60.13 | 98.4% | 8 | 160 | 0 | 0 | 0.285 | 204.4 | 337 | ok |
| Apple silicon Electron | live | 60.42 | 60.13 | 99.5% | 0 | 160 | 0 | 0 | 0.285 | 127.5 | 498 | ok |
| Apple silicon probes only | live | 61.13 | 60.16 | 98.4% | 8 | 160 | 0 | 0 | 0.285 | 82.2 | 44 | ok |
| Intel Mac | live | 61.32 | 60.13 | 98.1% | 8 | 160 | 10 | 0 | 23.311 | 323.9 | 491 | incomplete |
| Intel Mac Electron | live | 61.96 | 60.13 | 97.0% | 0 | 160 | 0 | 0 | 0.295 | 620.9 | 632 | ok |
| Intel Mac probes only | live | 60.73 | 60.13 | 99.0% | 8 | 160 | 0 | 0 | 0.295 | 107 | 48 | ok |

</details>

[All 18 rehearsals](rehearsals-2.18.json) · [Open the local Live report in Studio](../docs/studio-2.18/Rehearsal-2.18.json)

### Mac clock windows

Each window covers two blocks or about 15 seconds of audio. The speed is the sum of audio time divided by total elapsed time. Read the middle columns even when the opening and closing values are similar. The slowest four-bar block is ranked separately. Its longest wake gap and the full-take difference between WAV and recorded frames are separate observations.

| Host | Mode | Bars 1–8 | 9–16 | 17–24 | 25–32 | Slowest bars | Speed | Gap ms | Frame difference |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| Apple silicon | balanced | 99.2% | 99.2% | 95.8% | 94.1% | 25–28 | 90.4% | 128.6 | 0 |
| Apple silicon Electron | balanced | 100.0% | 100.0% | 100.0% | 100.0% | 5–8 | 99.9% | 90.7 | 0 |
| Apple silicon probes only | balanced | 99.8% | 100.0% | 100.0% | 100.0% | 5–8 | 99.7% | 90.1 | 0 |
| Intel Mac | balanced | 98.3% | 99.7% | 99.6% | 100.0% | 1–4 | 96.7% | 331 | 0 |
| Intel Mac Electron | balanced | 98.5% | 99.3% | 98.4% | 97.7% | 29–32 | 95.8% | 87.7 | 0 |
| Intel Mac probes only | balanced | 99.4% | 99.2% | 99.2% | 99.4% | 17–20 | 98.3% | 104.8 | 0 |
| Apple silicon | live | 99.0% | 98.7% | 97.0% | 98.8% | 17–20 | 94.9% | 68.1 | 0 |
| Apple silicon Electron | live | 100.0% | 98.1% | 100.0% | 100.0% | 13–16 | 97.3% | 55.8 | 0 |
| Apple silicon probes only | live | 100.0% | 98.4% | 96.5% | 98.8% | 17–20 | 93.3% | 82.2 | 0 |
| Intel Mac | live | 92.7% | 100.0% | 100.0% | 100.0% | 1–4 | 87.4% | 323.9 | 0 |
| Intel Mac Electron | live | 94.7% | 94.5% | 99.9% | 99.3% | 9–12 | 89.8% | 620.9 | 0 |
| Intel Mac probes only | live | 99.4% | 98.1% | 99.0% | 99.6% | 13–16 | 98.0% | 63.4 | 0 |

The independent macOS 15 build **did not pass**. All four attempts failed a full-length browser check. These are additional trials outside the two completed macOS 26 rounds. The same gate, recording and 150-second timeout were retained throughout.

The [first macOS 15 run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665853964/job/156338731082) timed out in a probes-only Chromium rehearsal. The first four bars ran at 99.98% of elapsed time. Bars 5–8 ran at 22.94%. The clock advanced only 43.552 s in 149.826 s including the unfinished tail. The longest wake gap was 167 ms. All five completed blocks were visible and focused. There is no verified attack count for this interruption. The same job’s desktop minute captured all 160 probes.

[Open the interrupted 2.18 clock file](../docs/studio-2.18/Partial-macOS-15.json) · [The 18 short pairs and desktop minute before interruption](mac-interruption-2.18.json). These results stay outside the two complete rounds. The retry used the same source and timeout.

The [second attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665853964/job/156352830327) also timed out, with 39.552 s of audio in 149.838 s and five complete blocks. Its longest gap was 101.9 ms. [Interrupted clock file](../docs/studio-2.18/Partial-macOS-15-retry.json) · [18 short pairs and desktop minute](mac-interruption-2.18-retry.json). Neither interruption yielded a verified browser recording. The guide can compare their completed blocks with the 2.17 timeouts.

[Attempt 3](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665853964/job/156360842457) also timed out. It measured 43.685 s of audio in 149.857 s, including the partial tail, with a longest gap of 89.1 ms. [Clock file](../docs/studio-2.18/Partial-macOS-15-third.json) · [Earlier measurements from that job](mac-interruption-2.18-third.json).

[Attempt 4](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665853964/job/156363445586) completed the reference in 60.112 s, then timed out with 23 parts. It measured 59.376 s of audio in 149.606 s, including the partial tail, with a longest gap of 85.9 ms. [Clock file](../docs/studio-2.18/Partial-macOS-15-fourth.json) · [Earlier measurements from that job](mac-interruption-2.18-fourth.json).

In the fourth interruption, bars 1–8 ran at almost 100% but bars 17–24 ran at just 19.6%. By bars 25–28 the clock was back near 100%. Timing the opening and closing sections alone would miss most of this slowdown. The [independent installation comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50674607282) therefore uses fresh runners and the same macOS 26 target as the release. It does not certify the failing macOS 15 browser path.

### Cancellation and workload controls

The release test first cancels a rehearsal and then measures a second one. The matched browser study runs the full score directly. To check these differences, the [control script](test_clock_controls218.cjs) used the Studio UI in a fresh, muted Chromium process per trial. Two macOS 15 Apple silicon hosts ran the same four conditions in opposite orders. Both records include the full available 4-bar blocks and any unfinished tail. The speed below covers all available time including the tail. A timeout has no final attack count. The diagnostic records timeouts as outcomes. It cannot pass the release check for an interrupted run.

| Order | Prior cancel | Score | Blocks | Elapsed s | Audio s | Speed | Max gap ms | Attacks | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| forward | yes | reference | 8 | 60.82 | 60.11 | 98.8% | 56.3 | 160 | ok |
| forward | yes | dense | 7 | 149.86 | 52.89 | 35.3% | 83.6 | — | timeout |
| forward | no | dense | 8 | 60.23 | 60.13 | 99.8% | 97 | 160 | ok |
| forward | no | reference | 8 | 60.33 | 60.13 | 99.7% | 80.4 | 160 | ok |
| reverse | no | reference | 8 | 60.11 | 60.11 | 100.0% | 51.5 | 160 | ok |
| reverse | no | dense | 8 | 60.13 | 60.13 | 100.0% | 162.9 | 160 | ok |
| reverse | yes | dense | 8 | 63.43 | 60.13 | 94.8% | 64.3 | 160 | ok |
| reverse | yes | reference | 0 | 149.89 | 1.92 | 1.3% | 88.8 | — | timeout |

All four trials started without a prior cancellation completed. Two of four after cancellation timed out. One dense trial reached 52.89 seconds of audio. One probes-only trial reached just 1.92 seconds in 149.89 seconds of elapsed time. The other two trials after cancellation completed. The clocks that timed out still had scheduler wake gaps below 90 ms. This makes the transition after cancellation worth investigating on both scores. Eight trials cannot isolate cancellation from host variability.

### Does waiting after cancellation help?

The [restart comparison](clock-restarts-2.18.json) used a fresh Chromium process for each probes-only trial, canceled the first rehearsal, then started again with no deliberate pause or with two seconds of additional waiting. The order was reversed on the second host. Close measures the first context’s close promise. Gap measures time from that promise resolving to the next constructor call. Progress is time from construction starting to the first observed positive clock reading, sampled every 10 ms. The three columns are in milliseconds.

| Order | Extra wait ms | Close | Gap | Progress | Blocks | Elapsed s | Audio s | Speed | Max wake ms | Attacks | Result |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| forward | 0 | 0.1 | 49.6 | 19.3 | 8 | 60.74 | 60.12 | 99.0% | 66.9 | 160 | ok |
| forward | 2000 | 0.2 | 2076.3 | 19.1 | 8 | 61.05 | 60.11 | 98.5% | 71.5 | 160 | ok |
| forward | 2000 | 0.3 | 2033.0 | 19.7 | 8 | 60.14 | 60.11 | 99.9% | 48 | 160 | ok |
| forward | 0 | 0.3 | 51.0 | 29.2 | 4 | 149.83 | 35.24 | 23.5% | 190 | — | timeout |
| reverse | 2000 | 0.2 | 2054.2 | 40.7 | 8 | 60.11 | 60.11 | 100.0% | 51.4 | 160 | ok |
| reverse | 0 | 0.2 | 35.9 | 30.6 | 8 | 60.10 | 60.11 | 100.0% | 70.7 | 160 | ok |
| reverse | 0 | 0.2 | 35.9 | 67.2 | 8 | 60.12 | 60.12 | 100.0% | 48.1 | 160 | ok |
| reverse | 2000 | 0.2 | 2060.2 | 13.3 | 8 | 60.67 | 60.13 | 99.1% | 75.3 | 160 | ok |

All eight old contexts closed before the new one opened. Four delayed and three immediate restarts finished. In the timeout the first context had closed in 0.3 ms and the new clock showed progress after 29.2 ms. The slowdown came despite a prompt start. These eight observations do not justify imposing a two-second delay on every user.

[All eight attempts](clock-controls-2.18.json)

## Matched Mac browser clocks

A windowed browser and headless Chromium ran both versions on each machine. The [guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.18/#clocks) charts the first round. A dash indicates missing or unavailable data, including any missing recorder counters.

All twelve minutes finished with 160 detections each. Two Apple silicon windowed traces were unmatched, so both are marked incomplete even with every detection. On Intel the largest windowed gap fell from 541.6 to 170.2 ms and late voices fell from 22 to 8. Headless gaps fell from 376.3 to 168.6 ms while late voices **rose** from 10 to 15. A shorter worst gap alone does not establish better scheduling. Each cell represents one run.

<details>
<summary>First comparison on three Mac runners</summary>

| Host | Launch | Studio | Bars 1–8 | Bars 25–32 | Blocks | Elapsed s | Audio s | Attacks | Late voices | Restarts | Gap ms | Recorder jumps | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| macOS 15 · Apple silicon | headless | 2.17 | 100% | 99.5% | 8 | 60.23 | 60.15 | 160 | 0 | 0 | 89.8 | 326 | ok |
| macOS 15 · Apple silicon | headless | 2.18 | 100% | 99.1% | 8 | 60.51 | 60.13 | 160 | 0 | 0 | 49.1 | 364 | ok |
| macOS 15 · Apple silicon | window | 2.18 | 99.3% | 99.9% | 8 | 60.25 | 60.13 | 160 | 0 | 0 | 47.1 | 385 | incomplete |
| macOS 15 · Apple silicon | window | 2.17 | 99.4% | 100% | 8 | 60.26 | 60.13 | 160 | 0 | 0 | 60.9 | 380 | ok |
| macOS 26 · Apple silicon | window | 2.17 | 99.2% | 100% | 8 | 60.26 | 60.13 | 160 | 0 | 0 | 41.2 | 294 | incomplete |
| macOS 26 · Apple silicon | window | 2.18 | 100% | 100% | 8 | 60.13 | 60.13 | 160 | 0 | 0 | 118.2 | 329 | ok |
| macOS 26 · Apple silicon | headless | 2.18 | 99.8% | 100% | 8 | 60.23 | 60.13 | 160 | 0 | 0 | 117.1 | 349 | ok |
| macOS 26 · Apple silicon | headless | 2.17 | 97.5% | 100% | 8 | 60.63 | 60.14 | 160 | 0 | 0 | 72.8 | 280 | ok |
| macOS 15 · Intel | window | 2.17 | 100% | 95.8% | 8 | 61.42 | 60.13 | 160 | 22 | 0 | 541.6 | 587 | ok |
| macOS 15 · Intel | window | 2.18 | 98.8% | 99.9% | 8 | 60.47 | 60.13 | 160 | 8 | 0 | 170.2 | 508 | ok |
| macOS 15 · Intel | headless | 2.18 | 98.6% | 97.4% | 8 | 61.21 | 60.13 | 160 | 15 | 0 | 168.6 | 569 | ok |
| macOS 15 · Intel | headless | 2.17 | 96.3% | 97.9% | 8 | 63.94 | 60.13 | 160 | 10 | 0 | 376.3 | 611 | ok |

</details>

[Browser reports](mac-browser-2.18.json) · [Open clock investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

## Windows exits and installation

A [deliberate three-second reader](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50664853438/job/156335588692) on a disposable Windows fixture returned sharing violation 32 at all 21 checks through 2,016 ms. After the failed two-second check, the observer sampled again at 2,266, 2,516, 2,766 and 3,016 ms. Only the last sample succeeded. The failure remained in the record. The original installer limits are unchanged. The later sampling only applies to an unresolved sharing violation. It stops by ten seconds from the initial observer start.

Both Windows installer runs preserved the existing app and profile during a deliberately blocked upgrade and returned code 7. All nine saved installer journals per run matched the final records. The executable, editor and metadata were each available at their first exclusive-read attempt after all 14 observed Setup exits. The last successful sample was at most 70 ms after exit in the release run and 55 ms in the independent build. A lock that cleared before the first sample would be invisible. Neither normal run reproduced the lingering 2.17 sharing violation. [The Windows investigation stays open](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

All times are in milliseconds relative to the observed Electron exit. Close is the resolution of the app close operation. It can precede the notification. Driver includes the process return and proof checks. Delay is when sampling started. Files are the last sample times from that start, in executable / editor / metadata order. The upper bound adds the delay to the latest successful sample. It makes no claim that a file stayed free. During local synthetic testing, a newly renamed timestamp briefly rejected the observer. The harness now retries only this test file, up to five 10 ms waits, and includes the delay in the measurement.

| Visit | Release close | Driver | Delay | Files | Bound | Repeat close | Driver | Delay | Files | Bound |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- | ---: |
| seed | 3 | 31 | 39 | 31 / 31 / 31 | 70 | 1 | 28 | 8 | 47 / 47 / 47 | 55 |
| reopen | 2 | 26 | 6 | 16 / 16 / 16 | 22 | 1 | 27 | 4 | 0 / 0 / 0 | 4 |
| open | 1 | 30 | 7 | 15 / 15 / 15 | 22 | 1 | 28 | 8 | 0 / 0 / 0 | 8 |
| restart | 1 | 28 | 6 | 0 / 0 / 0 | 6 | 2 | 34 | 6 | 0 / 0 / 0 | 6 |
| rollback | 2 | 31 | 13 | 15 / 15 / 15 | 28 | 1 | 30 | 6 | 16 / 16 / 16 | 22 |
| retry | 1 | 28 | 3 | 0 / 0 / 0 | 3 | 2 | 36 | 11 | 0 / 0 / 0 | 11 |
| retry-restart | 2 | 27 | 15 | 0 / 0 / 0 | 15 | 2 | 34 | 20 | 0 / 0 / 0 | 20 |

[Accepted probe logs](windows-probes-2.18.json) · [Interpret the measurements](../desktop/install_check.md) · [Follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)

### Six desktop packages

Each accepted installation test checked a clean start and removal, an upgrade from 2.17, interruption of the test driver, restart, rollback, snapshot restoration, retry and removal. It compared the project with the original. The staged downloads come from the release column. The repeat built its own packages. Both sets of Apple silicon installations used macOS 26. The separate macOS 15 browser failures prevented installation checks in that workflow. Each Windows Setup job has nine intermediate journals checked against the final record.

| Package | Release | Independent build |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665851177/job/156343964315) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50674607282/job/156371851164) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665851177/job/156343964326) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50674607282/job/156371851179) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665851177/job/156343964372) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50674607282/job/156371851171) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665851177/job/156343964359) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50674607282/job/156371851177) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665851177/job/156343964346) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50674607282/job/156371851186) |

[Installation receipts](installations-2.18.json) · [Download and verify](distribution.md)

Windows and Linux packages lack publisher signatures. The Mac builds lack Developer ID signing and notarization. Test runners have development dependencies. These checks do not establish how a browser download will behave under a particular machine’s trust policy.

## Project continuity and hardware recovery

The [14-editor comparison](continuity-2.18.json) covers both original release candidates and every Studio version from 2.7 through 2.18. Studio 2.18 reopened all 13 earlier Project MIDI exports.

The [Bass and Keys comparison](../recovery/range_sources.md) separates missing exact intervals, conflicts and unsupported target areas. The count for unknown provenance can overlap those totals. Compare reports from the same unit and revision. These are offline declarations. There was no instrument access, verified physical restoration or firmware installation. [Physical verification remains open](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

## Reproduction

The [distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/1bf06c46b38419f86f231f5ad6ca3faa6f04caf9) pins the editor and installer code. The [independent build](https://github.com/fantuz/KORG-VOLCA-revival/tree/97a05c7b2af3556e20f531bd5afd9225d678e3b7) added measurement scripts and data. The editor, installer source, packaging code and build workflow were unchanged. To reproduce the ZIP, use the distribution source. The later checkout updates three included articles and the corresponding manifest and checksums. The released ZIP contains the earlier guidance. Read [the corrected scene example](edit-feedback.md#replacing-a-scene-near-the-downbeat), [chord preparation](chord-preparation.md) and [timing notes](latency.md) when replacing a scene under load. The editor is byte-identical.

| File | SHA-256 |
| --- | --- |
| Studio HTML | `8e7e8d12ac47f4c9bcdbd47bc414968e49777945edad79fcf35912ca959b3b92` |
| Portable ZIP | `d6e9fe39109657b9fedf07f7ecc6b0248dff6d39c84cb2bdbf64686ebe9043a4` |

[Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665851177) · [Independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50674607282) · [Mac browsers](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665857153) · [Clock controls](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665870828) · [Restart intervals](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50673936262) · [Intel probes](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665859892) · [Intel repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665862590) · [Warm starts](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665865158) · [Warm repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665867915) · [Desktop and browser](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50667058155) · [Web](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665873671) · [Recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665831620)
