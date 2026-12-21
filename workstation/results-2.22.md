# Studio 2.22 measurements

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Interactive guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.22/) · [Intel Mac worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.22/intel.html) · [Seven downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.22.0) · [Reproduce the tests](../DEVELOPMENT.md#studio-222-checks)

**All six Mac retries using the default wait finished.** One of six immediate retries timed out. The 384 short takes aligned with no late voices. One longer Intel desktop run restarted, and the slowest cold Record clicks on Apple silicon 26 took longer. Both installation rounds passed. A lock during Setup can still leave a partial copy.

These tests use generated scores, local audio graphs and simulated MIDI endpoints. The Windows browser studies ran locally. The Mac comparisons and package tests ran on hosted machines. Timing excludes a physical speaker, audio interface and MIDI cable.

## Mac clock recovery

After a canceled or interrupted [private timing rehearsal](long-rehearsal.md), Studio on Mac now allows 1.5 seconds between a confirmed close and starting a new audio graph. It counts time already spent waiting. You can cancel the wait. Play, Record, an initial rehearsal and the short timing comparison do not use this delay. The actual minute retains its 150-second deadline. The delay is outside the measurement.

[All 36 trials](clock-restarts-2.22.json) · [Mac experiment](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708214222) · [2.21 comparison](results-2.21.md#mac-clocks-after-cancellation)

Each Mac ran two rounds of six conditions in one browser with a new page per trial. **Direct** is a fresh start without cancellation. Numeric waits override the retry delay in the test. **Auto** uses the shipped behavior. The second round reverses the first. The macOS 26 host starts with the opposite order. The two Apple silicon hosts and one Intel host use the same scores. They have different audio clocks. Completion, marker alignment and late voices are separate outcomes.

**35 of 36 attempts completed.** The six default retries completed in 60.13–63.63 s with no late voices or restarts. The actual gaps from close to request were 1,520.9–1,615.4 ms. The three nonzero controlled delays also completed every time. Six trials per condition cannot establish a minimum safe wait. A fresh start on Apple silicon 15 had nine late voices despite all reference attacks aligning.

One immediate Apple silicon 26 retry opened after 54.6 ms and ran at 99.6% of elapsed time for its first second. It then lost 25.87 seconds by the end of bar 4. By the timeout it had advanced only 31.12 seconds in 149.79 seconds. The subsequent one-second check after closure ran at 99.7%. This check did not complete another minute.

An immediate retry on Apple silicon 15 started at 99.7% and slowed to 41.4% after bar 20, taking 92.07 seconds to finish. Conversely, one default retry started at only 59.7% and finished in 60.85 seconds. A short startup check cannot predict the rest of the performance.

| Wait | Finished | ARM finished | Aligned | Slowest completed s | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- |
| direct | 6/6 | 4/4 | 6 | 62.98 | 9 | 0 |
| 0 | 5/6 | 3/4 | 5 | 92.07 | 0 | 0 |
| 500 | 6/6 | 4/4 | 6 | 61.34 | 0 | 0 |
| 1000 | 6/6 | 4/4 | 6 | 61.72 | 0 | 0 |
| 1500 | 6/6 | 4/4 | 6 | 62.29 | 0 | 0 |
| auto | 6/6 | 4/4 | 6 | 63.63 | 0 | 0 |

Wait is in milliseconds. The last four columns describe finished attempts. A timeout has no verified final attack or late-voice count.

<details>
<summary>All 36 attempts, in order by machine</summary>

Gap measures from confirmed closure to the next context request. Request is the time from pressing Run to that request. First shows the percentage of elapsed time advanced by the audio clock at the first observation after one second. After bar 20 uses all observed intervals beyond five completed four-bar blocks, including any partial tail. A dash indicates unavailable evidence.

| Mac | Trial | Wait | Gap ms | Request ms | First % | After bar 20 % | Elapsed s | Audio s | Attacks | Late | Restarts | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ARM 15 | 1 | direct | — | 12.6 | 99.6 | 99.9 | 60.21 | 60.13 | 160 | 9 | 0 | ok |
| ARM 15 | 2 | 0 | 54.5 | 3.5 | 99.7 | 97.7 | 60.84 | 60.13 | 160 | 0 | 0 | ok |
| ARM 15 | 3 | 1000 | 1020.6 | 971.5 | 99.6 | 97.8 | 61.11 | 60.13 | 160 | 0 | 0 | ok |
| ARM 15 | 4 | auto | 1532.7 | 1485.9 | 59.7 | 100 | 60.85 | 60.13 | 160 | 0 | 0 | ok |
| ARM 15 | 5 | 500 | 598.6 | 547.9 | 99.8 | 97.4 | 61.34 | 60.13 | 160 | 0 | 0 | ok |
| ARM 15 | 6 | 1500 | 1519.1 | 1469.8 | 99.5 | 96.7 | 62.29 | 60.14 | 160 | 0 | 0 | ok |
| ARM 15 | 7 | 1500 | 1601.6 | 1548.2 | 99.5 | 96.5 | 61.29 | 60.13 | 160 | 0 | 0 | ok |
| ARM 15 | 8 | 500 | 614 | 561.4 | 99.5 | 98.1 | 61.32 | 60.13 | 160 | 0 | 0 | ok |
| ARM 15 | 9 | auto | 1555.9 | 1500.9 | 99.1 | 99.4 | 60.35 | 60.13 | 160 | 0 | 0 | ok |
| ARM 15 | 10 | 1000 | 1003.4 | 951.1 | 99.4 | 99.6 | 60.24 | 60.14 | 160 | 0 | 0 | ok |
| ARM 15 | 11 | 0 | 48.3 | 2.7 | 99.7 | 41.4 | 92.07 | 60.13 | 160 | 0 | 0 | ok |
| ARM 15 | 12 | direct | — | 6.3 | 99.4 | 100 | 60.13 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 1 | direct | — | 9.6 | 99.7 | 99.7 | 60.35 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 2 | 0 | 129.7 | 5.1 | 100 | 99.3 | 60.52 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 3 | 1000 | 1015.2 | 896.2 | 94.4 | 100 | 60.49 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 4 | auto | 1561.1 | 1329.7 | 99.8 | 99.5 | 60.23 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 5 | 500 | 593.1 | 472.1 | 99.4 | 100 | 60.27 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 6 | 1500 | 1601.2 | 1488.3 | 99.4 | 99.9 | 60.15 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 7 | 1500 | 1508.6 | 1363.6 | 94.3 | 99.6 | 60.28 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 8 | 500 | 501.7 | 371 | 100.3 | 99.9 | 60.29 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 9 | auto | 1528.1 | 1486.6 | 99.4 | 99.6 | 60.23 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 10 | 1000 | 1013 | 883.6 | 99.4 | 99.9 | 60.19 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 11 | 0 | 232.5 | 4.6 | 99.5 | 100 | 60.51 | 60.13 | 160 | 0 | 0 | ok |
| Intel 15 | 12 | direct | — | 13.5 | 99.4 | 98.1 | 60.56 | 60.13 | 160 | 0 | 0 | ok |
| ARM 26 | 1 | 1500 | 1522.9 | 1478.8 | 99.9 | 98 | 62.02 | 60.13 | 160 | 0 | 0 | ok |
| ARM 26 | 2 | 500 | 507.9 | 454.6 | 99.5 | 99.8 | 60.23 | 60.13 | 160 | 0 | 0 | ok |
| ARM 26 | 3 | auto | 1615.4 | 1545.4 | 99.9 | 91.8 | 63.63 | 60.13 | 160 | 0 | 0 | ok |
| ARM 26 | 4 | 1000 | 1047.2 | 1000.1 | 100.1 | 96.2 | 61.18 | 60.13 | 160 | 0 | 0 | ok |
| ARM 26 | 5 | 0 | 54.6 | 3.3 | 99.6 | — | 149.79 | 31.12 | — | — | — | timeout |
| ARM 26 | 6 | direct | — | 7.2 | 88.7 | 96.9 | 62.2 | 60.13 | 160 | 0 | 0 | ok |
| ARM 26 | 7 | direct | — | 8 | 99.6 | 93.3 | 62.98 | 60.13 | 160 | 0 | 0 | ok |
| ARM 26 | 8 | 0 | 54.4 | 3.8 | 99.5 | 95.2 | 64.44 | 60.13 | 160 | 0 | 0 | ok |
| ARM 26 | 9 | 1000 | 1007.7 | 943.4 | 90.5 | 98.3 | 61.72 | 60.14 | 160 | 0 | 0 | ok |
| ARM 26 | 10 | auto | 1520.9 | 1474.3 | 99.6 | 100 | 60.13 | 60.13 | 160 | 0 | 0 | ok |
| ARM 26 | 11 | 500 | 537.9 | 488 | 99.9 | 99.8 | 60.3 | 60.14 | 160 | 0 | 0 | ok |
| ARM 26 | 12 | 1500 | 1510.1 | 1456.9 | 99.6 | 100 | 60.78 | 60.13 | 160 | 0 | 0 | ok |

</details>

## Apple silicon recording latency

### Isolating the writer and the opening voices

[640 controlled clicks](record-factors-2.22.json) · [Two Apple silicon hosts](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50707307299) · [Test code](test_first_audio_ui.cjs)

On the verified **2.21 editor**, the test independently varied when Studio requested the writer and when it prepared the opening voices. Early means before mixer construction. After graph starts loading after mixer setup. Setup prepares voices while constructing the graph. Clock wait defers preparation until the first clock poll. Early and clock wait together are the unmodified 2.21 order. Each of four fresh browser launches per host tested every combination 20 times, rotating positions and predecessors. The test kept the 40 ms audio target and the 44 ms opening lead.

All 640 recordings qualified with zero late opening voices. Moving voice preparation to setup with the early writer lowered the median on macOS 26 by 6.2 ms and left it unchanged on macOS 15. The same change moved the macOS 15 maximum from 633.24 to 1,427.54 ms. No one configuration had consistently lower medians and tails on both hosts. Some polls show the writer ready while the audio clock still has not reached 40 ms.

| Mac | Writer request | Voices | Observed | Median | p95 | Max | Wait | Request | Ready | Other | Late |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 26 | after graph | clock wait | 80/80 | 195.942 | 389.642 | 629.342 | 134.9 | 9.1 | 27.05 | 60.442 | 0 |
| Apple silicon 26 | early | clock wait | 80/80 | 196.642 | 391.742 | 629.942 | 136.55 | 2.6 | 26 | 59.892 | 0 |
| Apple silicon 26 | after graph | setup | 80/80 | 197.342 | 409.942 | 629.142 | 135.45 | 12.9 | 26.3 | 64.242 | 0 |
| Apple silicon 26 | early | setup | 80/80 | 190.442 | 304.442 | 379.742 | 127.3 | 2.7 | 24 | 63.442 | 0 |
| Apple silicon 15 | after graph | clock wait | 80/80 | 195.692 | 387.842 | 472.742 | 134.35 | 9.6 | 27.5 | 61.092 | 0 |
| Apple silicon 15 | early | clock wait | 80/80 | 194.992 | 313.542 | 633.242 | 133 | 2.6 | 24.2 | 60.242 | 0 |
| Apple silicon 15 | after graph | setup | 80/80 | 196.092 | 379.242 | 433.742 | 133.5 | 12.9 | 26.85 | 64.392 | 0 |
| Apple silicon 15 | early | setup | 80/80 | 194.992 | 396.742 | 1427.542 | 132.1 | 2.8 | 26.1 | 64.042 | 0 |

### Shipped editors

[Rotated cold starts](cold-order-2.22.json) · [Three Mac hosts](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708217075) · [How to make a take](live-start.md#cold-record-in-222)

The 2.22 editor retains the early writer request and prepares voices during clock warm-up. It can schedule one zero sample on a dense cold local Live recording. When that sample ends, the browser can wake a waiting clock check before the next timer. The cue cannot arm a recording, bypass the clock check or shorten the opening lead. If it cannot run or its event arrives late, the ordinary timer remains available.

Each computer saw 80 clicks per button and edition in four browser launches. Each click opened a new page and a new audio context. A muted independent observer checked for at least 128 quiet frames before the signal and a plausible onset after arming. The recording check also matched the first nonquiet sample of the WAV and the recorder's signal frame against independent observations. All attempts remain in the archive.

All 1,280 clicks qualified with zero late opening voices. Median Record fell 19.35 ms on Intel and 12.55 ms on Apple silicon 26. On Apple silicon 15 it rose 1.45 ms and on Windows 0.05 ms. The macOS 26 median hides a longer tail. The 95th percentile rose 17.20 ms and the maximum rose from 453.542 to 643.942 ms. These are four machines and one comparison per machine. The results cannot establish a universal speedup.

| Host | Studio | Button | Observed | Median | p95 | Max | Wait | Request | Ready | Other | Late |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Intel 15 | 2.21 | Play | 80/80 | 177.173 | 290.423 | 611.423 | 116.35 | — | — | 60.123 | 0 |
| Intel 15 | 2.22 | Play | 80/80 | 168.973 | 270.823 | 333.623 | 107 | — | — | 60.323 | 0 |
| Intel 15 | 2.21 | Record | 80/80 | 177.123 | 277.523 | 480.623 | 113.3 | 4.8 | 91.3 | 63.923 | 0 |
| Intel 15 | 2.22 | Record | 80/80 | 157.773 | 249.223 | 328.723 | 94.45 | 4.8 | 79.6 | 63.873 | 0 |
| Apple silicon 15 | 2.21 | Play | 80/80 | 226.192 | 421.042 | 501.142 | 167.95 | — | — | 59.042 | 0 |
| Apple silicon 15 | 2.22 | Play | 80/80 | 224.475 | 402.542 | 459.642 | 165.8 | — | — | 58.992 | 0 |
| Apple silicon 15 | 2.21 | Record | 80/80 | 210.442 | 411.042 | 634.642 | 150.75 | 2.5 | 21.3 | 59.442 | 0 |
| Apple silicon 15 | 2.22 | Record | 80/80 | 211.892 | 407.842 | 615.342 | 151.5 | 2.5 | 21.95 | 59.892 | 0 |
| Apple silicon 26 | 2.21 | Play | 80/80 | 204.492 | 427.942 | 623.442 | 138.6 | — | — | 63.092 | 0 |
| Apple silicon 26 | 2.22 | Play | 80/80 | 201.792 | 340.042 | 396.142 | 132.6 | — | — | 63.492 | 0 |
| Apple silicon 26 | 2.21 | Record | 80/80 | 204.292 | 375.642 | 453.542 | 137.75 | 3.65 | 32.5 | 63.592 | 0 |
| Apple silicon 26 | 2.22 | Record | 80/80 | 191.742 | 392.842 | 643.942 | 125.6 | 3.95 | 35 | 64.092 | 0 |
| Windows | 2.21 | Play | 80/80 | 145.992 | 172.942 | 216.642 | 76 | — | — | 70.142 | 0 |
| Windows | 2.22 | Play | 80/80 | 147.442 | 171.442 | 228.342 | 76.25 | — | — | 70.692 | 0 |
| Windows | 2.21 | Record | 80/80 | 147.942 | 177.342 | 234.042 | 76.85 | 15.2 | 35.4 | 71.242 | 0 |
| Windows | 2.22 | Record | 80/80 | 147.992 | 177.042 | 202.242 | 77.35 | 15.15 | 35.5 | 71.242 | 0 |

The two tables use milliseconds. The median, nearest-rank 95th percentile and maximum cover qualified click-to-signal measurements. Wait measures clock warm-up. Request and Ready measure from click to requesting and finishing the writer load. Other is the median after subtracting the clock wait from each qualified delay. These stages can overlap. Late counts voices over all trials. A signal time here does not measure speaker latency.

In 2.22, the cue's end event arrived by arming in 80 of 80 Intel recordings, 73 of 80 on Apple silicon 15, 72 of 80 on Apple silicon 26 and none on Windows. An event arriving by arming does not prove it won the race with the timer. In the slowest Apple silicon 26 recording the writer was ready by 28.5 ms but the clock check took 583.2 ms. A faster module load alone cannot account for that delay. [Recorded poll and onset checks](test_actions222.cjs).

## Intel stalls and live edits

Studio can now prepare the first audible follow-up step 75 ms ahead after a dense, local Live opening. It can prepare a clustered chord up to 208 ms ahead in the fourth or fifth step after paired rolls in Live or Balanced. The existing 288 ms pair preview stays in place. The [scheduling rules](phase-recovery.md#preparing-the-second-step-and-later-chords-in-222) exclude MIDI routes and Overdub and respect a manual scene request.

The [20 controlled replays](intel-replay-2.22.json) use recorded gaps and margins with modeled preceding polls. Both step 2 trials already entered late in 2.21 before its reactive protection could help. With the new window they schedule before the gap. Step 30 is a control. Both releases met that deadline. The observed 307 ms gap was in elapsed time, while the scheduling margin was measured in audio time.

| Step | Mode | Gap ms | Late voices 2.21 → 2.22 | Minimum margin ms 2.21 → 2.22 |
| --- | --- | --- | --- | --- |
| 2 | Live | 42.1 | 3 → 0 | −4.260 → 71.205 |
| 2 | Live | 41.6 | 3 → 0 | −4.260 → 71.205 |
| 30 | Live | 307.0 | 0 → 0 | 18.938 → 18.938 |
| 89 | Balanced | 183.8 | 9 → 0 | −56.632 → 193.890 |
| 187 | Live | 48.0 | 3 → 0 | −53.636 → 19.960 |
| 277 | Live | 233.7 | 9 → 0 | −61.488 → 198.195 |

The two local edit controls added a Bass note 14.7 ms before the deadline at steps 2 and 12. Both editions rendered the attack 0.438 ms after its due time. The routed control issued a simulated MIDI note at 149 ms with six clock ticks. Overdub retained the short window and the scene control reached the requested scene. An edit to a step already scheduled can still need the next loop. The dense fixture prepares more steps early.

### Same-host Chromium

[Paired measurements](intel-probes-2.22.json) · [Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708219689)

Both editors ran on the same Intel macOS 15 machine in alternating order. The benchmark pairs Balanced with Live or Stage on dense and sustained scores.

| Engine | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Intel Chromium | 2.21 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 98.6 |
| Intel Chromium | 2.22 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 185.6 |

The longer gap in 2.22 did not cost a reference attack. Neither edition needed a restart or scheduled a late voice in these pairs. The gap is a maximum elapsed time between scheduler passes. It does not directly measure musical lateness.

<details>
<summary>Supplementary click checks with the older benchmark</summary>

Each entry is count / median ms / maximum ms. The dedicated cold-start experiment uses more trials per control.

| Mode · control · clock · score | 2.21 | 2.22 |
| --- | --- | --- |
| live · Play · cold · sparse | 2 / 200.4 / 248.9 | 2 / 247.2 / 272.1 |
| live · Play · cold · dense | 2 / 216.9 / 232.0 | 2 / 159.2 / 181.0 |
| live · Play · warm · sparse | 2 / 31.4 / 31.4 | 2 / 31.3 / 31.3 |
| live · Play · warm · dense | 2 / 31.3 / 31.6 | 2 / 31.0 / 31.0 |
| live · Record · cold · dense | 2 / 186.0 / 239.8 | 2 / 160.8 / 180.6 |
| balanced · Play · cold · sparse | 4 / 528.8 / 609.5 | 4 / 537.6 / 726.9 |
| balanced · Play · cold · dense | 4 / 513.4 / 617.1 | 4 / 629.4 / 637.8 |
| balanced · Play · warm · sparse | 4 / 42.6 / 43.0 | 4 / 42.8 / 43.3 |
| balanced · Play · warm · dense | 4 / 135.4 / 135.4 | 4 / 135.1 / 135.3 |
| balanced · Record · cold · dense | 4 / 608.7 / 615.5 | 4 / 572.1 / 655.9 |

</details>

### Matched Intel applications

[Disk-image comparisons](intel-apps-2.22.json) · [Intel desktop and browser run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50709252332)

The two verified disk images and both editors ran on a single Intel host. Each desktop row contains ten short Live takes and one continuous minute. Each browser row contains two short sustained Live takes and a minute. Compare short results within each engine. First margin is the lowest first-voice margin from sustained short takes.

All 68 short Live takes and all ten continuous minutes aligned. The 2.21 desktop recorded three late voices in short takes and seven in one minute. No 2.22 voices were late in these comparisons. Neither browser version recorded a late voice. None of these minutes restarted. Each version ran only three desktop minutes and two browser minutes, so this does not rule out less frequent stalls.

| Engine | Version | Short aligned | Short late | Short peak ms | First margin ms | Elapsed s | Attacks | Late | Restarts | Peak ms | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop | 2.21.0 | 10/10 | 0 | 0.295 | 38.195 | 60.41 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.22.0 | 10/10 | 0 | 0.295 | 41.098 | 60.30 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.22.0 | 10/10 | 0 | 0.295 | 38.195 | 60.21 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.21.0 | 10/10 | 3 | 0.295 | 41.098 | 60.47 | 160 | 7 | 0 | 0.295 | ok |
| Desktop | 2.21.0 | 10/10 | 0 | 0.295 | 41.098 | 60.15 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.22.0 | 10/10 | 0 | 0.295 | 44 | 60.15 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.22.0 | 2/2 | 0 | 0.295 | 44 | 60.28 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.21.0 | 2/2 | 0 | 0.295 | 38.195 | 60.26 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.21.0 | 2/2 | 0 | 0.295 | 44 | 60.37 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.22.0 | 2/2 | 0 | 0.295 | 44 | 60.32 | 160 | 0 | 0 | 0.295 | ok |

### Slow rolls

[Real-time injections](stalls-2.22.json) use two measured slow voice setup times with a single earlier gap, two smaller gaps or no advance warning. A negative margin indicates a missed deadline. The 20 reference attacks can align even when musical voices are late.

All 16 Live captures aligned without late voices or restarts. Either warning pattern opened a 400 ms window on both versions, leaving at least 168.569 ms of margin. Without a warning both used the existing 288 ms window. The smallest margin was 55.372 ms. This control checks that the previous protection for slow rolls still works.

<details>
<summary>All injected slow rolls</summary>

| Host | Studio | Scenario | Warnings ms | Window ms | Entry ms | Min margin ms | Late on roll | Late in take | Restarts | Attacks | Capture |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Windows | 2.21 | single | 218.5 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.22 | single | 217.7 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.22 | single | 216.9 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.21 | single | 217.5 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.21 | single | 224.3 | 400 | 383.354 | 168.569 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.22 | single | 221 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.22 | single | 224.3 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.21 | single | 221.4 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.21 | pair | 109.5 + 101.4 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.22 | pair | 107.1 + 101 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.21 | pair | 112.8 + 101.4 | 400 | 394.964 | 180.179 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.22 | pair | 114.8 + 101.8 | 400 | 383.354 | 168.569 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.21 | none | — | 288 | 277.667 | 61.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.22 | none | — | 288 | 277.667 | 61.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.21 | none | — | 288 | 270.156 | 55.372 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.22 | none | — | 288 | 278.864 | 64.079 | 0 | 0 | 0 | 20 | ok |

</details>

## Hosted short takes

[Release comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.22/Hosted-2.21-vs-2.22.json) · [Independent comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.22/Repeat-2.21-vs-2.22.json)

Each comparison contains 96 matched records per edition. Each record covers two modes. The two build rounds together provide 384 short takes for each version. The 2.21 records are archived runs, with a matching platform, mode order and workload. The computers and their load can differ. Rows by mode overlap rows by engine.

All 384 short takes aligned in 2.22, up from 382. Both builds recorded every reference attack. The 2.22 tests had zero late voices across 72,672 scheduled voices. The two unaligned Live takes and eight late Balanced voices in 2.21 were separate observations. Neither edition restarted in this set. Peak gives the largest absolute residual among aligned takes in milliseconds.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2.21 | all | 384/384 | 382 | 3200/3200 | 8/72672 | 0 | 0.295 | 473.5 |
| 2.21 | electron | 228/228 | 226 | 1872/1872 | 8/41952 | 0 | 0.295 | 473.5 |
| 2.21 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 154.7 |
| 2.21 | live | 152/152 | 150 | 1360/1360 | 0/29416 | 0 | 0.295 | 473.5 |
| 2.21 | balanced | 192/192 | 192 | 1600/1600 | 8/36336 | 0 | 0.295 | 397.2 |
| 2.21 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 92.3 |
| 2.22 | all | 384/384 | 384 | 3200/3200 | 0/72672 | 0 | 0.295 | 143.8 |
| 2.22 | electron | 228/228 | 228 | 1872/1872 | 0/41952 | 0 | 0.295 | 107.9 |
| 2.22 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 143.8 |
| 2.22 | live | 152/152 | 152 | 1360/1360 | 0/29416 | 0 | 0.295 | 143.8 |
| 2.22 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.291 | 131.1 |
| 2.22 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 107.9 |

## Continuous rehearsals

[Raw results](rehearsals-2.22.json) · [Local Live report](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.22/Rehearsal-2.22.json)

Each uninterrupted minute uses 448 steps and 160 markers. The full mix schedules 5,504 voices. Probes-only plays just the reference markers. Focus counts four-bar blocks marked focused. Frame jumps and timing alignment are recorded separately. The first pair is local, followed by the release build in Balanced and the independent build in Live.

All 18 minutes completed with all 160 attacks each and no late voices. [In 2.21](results-2.21.md#continuous-rehearsals) 17 of 18 aligned and 21 voices were late. The 2.22 results include one automatic restart in Live. Alignment is measured against the schedule after any correction. It cannot guarantee uninterrupted playback.

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Recorder jumps | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Local Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 36.6 | 263 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 47.1 | 121 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 41.7 | 100 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 34.8 | 208 | ok |
| Apple silicon | balanced | 66.26 | 60.21 | 90.9% | 8 | 160 | 0 | 0 | 0.285 | 162.4 | 331 | ok |
| Apple silicon Electron | balanced | 61.81 | 60.21 | 97.4% | 0 | 160 | 0 | 0 | 0.285 | 145.8 | 237 | ok |
| Apple silicon probes only | balanced | 61.0 | 60.15 | 98.6% | 8 | 160 | 0 | 0 | 0.293 | 136 | 51 | ok |
| Intel Mac | balanced | 60.7 | 60.22 | 99.2% | 8 | 160 | 0 | 0 | 0.295 | 263.5 | 376 | ok |
| Intel Mac Electron | balanced | 60.32 | 60.23 | 99.8% | 0 | 160 | 0 | 0 | 0.295 | 98.4 | 334 | ok |
| Intel Mac probes only | balanced | 61.31 | 60.15 | 98.1% | 8 | 160 | 0 | 0 | 0.249 | 112.7 | 59 | ok |
| Ubuntu x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 26.7 | 123 | ok |
| Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 36.9 | 153 | ok |
| Apple silicon | live | 60.57 | 60.14 | 99.3% | 8 | 160 | 0 | 0 | 0.285 | 70.2 | 333 | ok |
| Apple silicon Electron | live | 60.59 | 60.13 | 99.2% | 0 | 160 | 0 | 0 | 0.285 | 83.4 | 321 | ok |
| Apple silicon probes only | live | 61.74 | 60.11 | 97.4% | 8 | 160 | 0 | 0 | 0.285 | 146.3 | 53 | ok |
| Intel Mac | live | 60.44 | 60.13 | 99.5% | 8 | 160 | 0 | 0 | 0.295 | 81.3 | 411 | ok |
| Intel Mac Electron | live | 60.37 | 60.13 | 99.6% | 0 | 160 | 0 | 1 | 128.662 | 394.4 | 471 | ok |
| Intel Mac probes only | live | 60.46 | 60.13 | 99.4% | 8 | 160 | 0 | 0 | 0.295 | 118.7 | 63 | ok |

<details>
<summary>Mac clock rates in eight-bar windows</summary>

The slowest interval is a four-bar block. Frame difference is WAV frames minus recorder frames.

| Host | Mode | Bars 1–8 | 9–16 | 17–24 | 25–32 | Slowest bars | Speed | Gap ms | Frame difference |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon | balanced | 97.3% | 90.8% | 88.9% | 87.1% | 25–28 | 80.2% | 162.4 | 0 |
| Apple silicon Electron | balanced | 97.3% | 100.0% | 93.6% | 99.1% | 21–24 | 90.1% | 133 | 0 |
| Apple silicon probes only | balanced | 97.7% | 100.0% | 99.8% | 96.9% | 25–28 | 96.5% | 126.7 | 0 |
| Intel Mac | balanced | 100.0% | 99.8% | 97.4% | 99.7% | 17–20 | 94.5% | 124 | 0 |
| Intel Mac Electron | balanced | 99.7% | 100.0% | 100.0% | 99.6% | 25–28 | 99.2% | 93.8 | 0 |
| Intel Mac probes only | balanced | 98.2% | 96.6% | 97.8% | 99.9% | 13–16 | 96.3% | 110.2 | 0 |
| Apple silicon | live | 100.0% | 99.3% | 97.8% | 100.0% | 21–24 | 97.6% | 70.2 | 0 |
| Apple silicon Electron | live | 99.0% | 98.1% | 100.0% | 100.0% | 13–16 | 96.7% | 41.8 | 0 |
| Apple silicon probes only | live | 95.4% | 98.4% | 100.0% | 95.8% | 25–28 | 91.9% | 75 | 0 |
| Intel Mac | live | 99.1% | 99.4% | 99.5% | 100.0% | 1–4 | 98.1% | 68.2 | 0 |
| Intel Mac Electron | live | 100.0% | 99.9% | 99.0% | 99.5% | 25–28 | 99.0% | 55.8 | 0 |
| Intel Mac probes only | live | 100.0% | 100.0% | 98.8% | 98.9% | 25–28 | 97.9% | 118.7 | 0 |

</details>

On [Intel desktop in Live](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708211700/job/156472525390) the longest gap was 394.4 ms. The scheduler restarted once. Peak residual reached 128.662 ms in bars 21–24 and 98.685 ms in bars 25–28, then dropped to 0.227 ms in bars 29–32. The block measurements cannot identify the exact restart step. A listener could hear the disruption even though every attack was present.

A fresh [Apple silicon browser run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708209026/job/156472517839) took 66.26 seconds to play 60.21 seconds of audio. The clock advanced at 80.2% of elapsed time in bars 25–28. A cancellation is not necessary for a late slowdown.

## Windows file locks

[61 controlled cases](lock-controls-2.22.json) · [Windows preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50707593379/job/156470569268) · [Installation procedure](../desktop/install_check.md)

**If Setup stops during copying, reinstall a complete version before opening Studio.** Keep the verified installer and an independent copy of your music and profile. The launcher can reject mixed package and editor versions or truncated HTML when the new launcher itself runs. A missing or older launcher cannot provide that check. It does not detect every form of damage within one version.

The first 40 Windows fixture controls cover the previous checks. The next 21 introduce conflicts during actual copy or folder promotion using inert files. They cover upgrade, rollback and retry on a disposable Windows Server host.

| Conflict | Observed behavior |
| --- | --- |
| Setup copy, nine cases | All nine returned exit 5. Blocking the executable left the original tree intact in three cases. Blocking the editor or metadata left earlier files changed in six. The fixture used an independent verified application copy to recover all nine and tested a retry. Distributed Setup does not automatically restore this copy. |
| Portable replacement, nine cases | All nine conflicts were identified by file role after the final check. The original folder contents remained intact. Retrying after the reader released the file succeeded. |
| Newly occupied destination, three cases | The installer test refused to overwrite the unexpected destination. It retained the candidate and the retired tree. All three retired digests matched the rollback digest. |

The recorded file role identifies which operation stopped without publishing private paths. An uninterrupted application tree, an intact external project and the ability to restore a separate snapshot are different checks.

### Packaged Windows installations

[Probe and placement records](windows-probes-2.22.json) cover the real packages. Each Setup round includes nine saved progress logs, an intentional busy executable before copying, seven verified exits, final checks and placement events. The portable trial logs its own successful folder promotions. The mid-copy fault injection above runs only in the controlled fixtures.

Both real Setup jobs refused the busy executable before copying with exit 7. Neither changed the application or the profile. Both succeeded after release. All 18 saved logs matched the installation records. Across the two rounds each of the 42 post-exit checks succeeded on its first sample. The last observed availability bounds were 134 ms and 55 ms. These are upper bounds that include the time it took to start the observer and sample each file. The six portable promotions completed.

<details>
<summary>Post-exit samples in milliseconds</summary>

Close is relative to the exit notification. Driver includes process return and subsequent checks. Delay measures when the observer started. Files lists sample times from observer start for the executable, editor and metadata. Bound includes the delay. A successful sample cannot establish exactly when the file became available.

| Visit | Release close | Driver | Delay | Files | Bound | Repeat close | Driver | Delay | Files | Bound |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed | 1 | 23 | 9 | 125 / 125 / 125 | 134 | 1 | 34 | 24 | 31 / 31 / 31 | 55 |
| reopen | 1 | 25 | 2 | 15 / 15 / 15 | 17 | 2 | 37 | 2 | 16 / 16 / 16 | 18 |
| open | 1 | 26 | 6 | 0 / 0 / 0 | 6 | 2 | 41 | 3 | 0 / 0 / 0 | 3 |
| restart | 2 | 26 | 24 | 0 / 0 / 0 | 24 | 1 | 37 | 7 | 0 / 0 / 0 | 7 |
| rollback | 1 | 24 | 5 | 0 / 0 / 0 | 5 | 2 | 35 | 15 | 0 / 0 / 0 | 15 |
| retry | 2 | 28 | 10 | 0 / 0 / 0 | 10 | 2 | 46 | 6 | 16 / 16 / 16 | 22 |
| retry-restart | 1 | 27 | 3 | 15 / 15 / 15 | 18 | 1 | 39 | 3 | 16 / 16 / 16 | 19 |

</details>

## Installation and compatibility

The two rounds cover all six desktop downloads. [Installation receipts](installations-2.22.json) record installation on a clean runner, upgrade from 2.21, a stopped driver after close, restart, rollback with a separate verified profile copy, retry, restart and removal. The test retains an external song, three samples, a changed draft and a checkpoint. It simulates a process interruption. Power loss during a write is outside this test. [Test procedure](../desktop/install_check.md).

| Package | Release | Independent build |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708209026/job/156480710224) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708211700/job/156483291504) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708209026/job/156480710250) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708211700/job/156483291517) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708209026/job/156480710214) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708211700/job/156483291473) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708209026/job/156480710217) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708211700/job/156483291527) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708209026/job/156480710233) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708211700/job/156483291550) |

The [18-editor check](continuity-2.22.json) covers both 1.0 release candidates and versions 2.7 through 2.22. The new editor reopened all 17 prior Project MIDI exports. The fixture retained identical Project MIDI bytes and six sequence exports, 251 attacks and 32 loopback events. Pairwise renders differed by at most one 16-bit sample unit. [Compatibility history](rc-continuity.md).

## Bass and Keys recovery

The [private history comparison](../recovery/range_sources.md#compare-successive-histories) checks two lists against the same ordered session records. A continuation preserves each earlier decision in its original position. When a list omits a withdrawal, reorders decisions or contains a competing change, the report keeps the exclusions from both histories and indicates a conflict. The original range disagreements remain visible.

[Tests on fictional sessions](../recovery/test_label_history.py) cover Bass and Keys and both controllers. The [research notes](../recovery/research.md) explain the assumptions. The two files cannot prove each other's authenticity. An independent earlier copy is essential. No controller was read, written or restored.

## Provenance

[Distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/e70aebc9335ea6d1015b7ddf348b4df280b47c85) · [Release](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.22.0) · [Checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.22.0/SHA256SUMS.txt)

| File | SHA-256 |
| --- | --- |
| 2.21 comparison HTML | `ef629e9152e8816180ef1fa791804604acbeb5a7e9beedb681b63cc015282ad6` |
| 2.22 Studio HTML | `4c50b13c52b9af23386e85f9dedcb66dd76565ebddf616ad723adec29b1a4e66` |
| Portable ZIP | `ff11a4742a5a8c383d45ab1dd80c6c67b294b9b4eb5e0962a28c4e4f73ce5487` |
| Intel disk image | `71c20a2e0721a0ff9cc8fe9de62232b3b788d30d3a9d6fee37fafc963da176df` |

Desktop releases lack publisher signatures. Mac bundles use ad hoc signatures and have no notarization. [Installation and upgrade guide](distribution.md).

[Release build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708209026) · [Independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708211700) · [Web compatibility](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708222316) · [Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708210209)

## Remaining checks

Repeat the [worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.22/intel.html) on a physical Intel Mac and an external output. Trace the precise restart step, the slowest cold clicks and clock progress after bar 20. Validate recovery from partially replaced files independently of the new launcher. Track [timing](https://github.com/fantuz/KORG-VOLCA-revival/issues/170), [cold starts](https://github.com/fantuz/KORG-VOLCA-revival/issues/203), [Windows installations](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) and [independent backup](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).
