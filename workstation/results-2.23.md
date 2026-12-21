# Studio 2.23 measurements

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Field guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/) · [Seven downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.23.0) · [Reproduce the checks](../DEVELOPMENT.md#studio-223-checks)

**For a live set, prepare recording before the first note.** Median Record click-to-signal time after preparation was 51–53 ms on four machines. The separate preparation step took 121–212 ms at the median. Fresh starts remained variable. On the three hosted Macs the Interactive buffer kept playback closer to real time than Playback. All 18 continuous rehearsals aligned. Two short reference voices were late and one Intel recording was offset.

The comparisons use generated songs, software audio and simulated MIDI. Mac and package measurements used hosted runners. The local browser measurements used Windows. No physical instruments, speakers, MIDI cables, sleep cycles on personal computers or external audio interfaces were measured.

## Mac clock stability

[Explore the Mac runs](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/clocks.html) · [Measurements by machine](mac-clocks-2.23.md) · [Raw clock evidence](clock-restarts-2.23.json) · [Hosted comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716072640)

The private rehearsal now samples the clock in intervals of at least one second after bar 20. Two successive intervals below 95% of elapsed time with a combined loss over 125 ms identify a sustained slowdown. The first qualifying interval can begin before the warning appears. The warning leaves playback alone. **Save clock snapshot** captures progress without stopping the run. Use the final report to check attacks and late voices. Run the private check and recording preparation separately to avoid opening a second audio graph during a test.

**Try Interactive first on Mac.** All 24 minutes completed with 160 markers each and no late voices or restarts. The 12 Interactive requests took 60.13–62.05 seconds. Two triggered the post-bar-20 warning. All 12 Playback requests triggered it and took 70.93–94.92 seconds. The slowdown occurred on both direct starts and retries on all three machines. One cannot attribute it to cancellation alone. The larger buffer request did not stabilize these runner clocks.

Both buffer requests use the runner's output. A requested buffer alone does not establish the actual device configuration. A short successful clock check cannot guarantee a steady minute. The 1.5 s wait after confirmed closure still applies only to interrupted Mac timing rehearsals. Neither Play nor Record receives this delay.

## Recording latency

[Interactive ranks](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/#record) · [How to prepare](live-start.md#prepare-recording-in-223) · [Click measurement code](test_first_audio_ui.cjs)

### Does the cue help?

[Same-editor data](cues-2.23.json) · [Apple silicon comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50715237621)

On the 2.22 editor the experiment alternated the original silent cue with the cue disabled. Each host ran four fresh Chromium launches with 40 clicks apiece. The test observed the actual timer and the audio event. It did not add a second competing timer. The threshold was 40 ms of audio with a 44 ms opening lead.

| Mac | Mode | Qualified | Median | p95 | Max | Progress | Gate | Timer p95 | Ended | Pending | Early | Slack | Dispatch | Late |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 15 | Timer | 80 | 207.592 | 408.442 | 455.242 | 32.85 | 140.85 | 23.1 | 0 | 0 | 0 | — | — | 0 |
| Apple silicon 15 | Cue | 80 | 194.042 | 402.842 | 617.242 | 31.3 | 127.5 | 21.9 | 80 | 72 | 37 | 0.3 | 0.2 | 0 |
| Apple silicon 26 | Timer | 80 | 205.592 | 380.142 | 475.742 | 31.25 | 140.4 | 23.2 | 0 | 0 | 0 | — | — | 0 |
| Apple silicon 26 | Cue | 80 | 190.242 | 367.142 | 399.042 | 30.4 | 125.25 | 22.4 | 80 | 77 | 43 | 1.2 | 0.15 | 0 |

All values of time are milliseconds. Progress is the median of the first positive audio-clock observation. Gate is the median wait for the clock check. Timer p95 measures the lateness of fired timers relative to their nominal deadlines. Pending counts cue end events that reached a waiting poll. Early is the subset arriving before the nominal timer deadline. Slack is median time to that deadline across pending events and can be negative. Dispatch measures event creation to handler entry. It cannot tell us when the audio hardware played a sample.

All 320 recordings qualified. On Apple silicon 15, the median fell 13.55 ms with the cue. On Apple silicon 26 it fell 15.35 ms. Only 37 of 80 and 43 of 80 cue events, respectively, woke a poll before its nominal timer deadline. Other events could beat a delayed callback. On macOS 15 the maximum increased from 455.242 to 617.242 ms. In that slowest recording, the observer first saw progress after 38.6 ms and the writer was ready by 42.7 ms, yet the clock check took 552.5 ms. The median difference alone cannot be assigned to the end event.

### Preparing before a performance

[Prepared and cold clicks](prepared-2.23.json) · [Three Macs](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716075722) · [Cancellation and take preservation](test_prepare223_ui.cjs)

Studio opens the ordinary output and loads the disconnected writer before you start the take. This is optional. Preparation does not start a song or use a microphone. Each of four test machines alternated 20 prepared and 20 cold Record clicks. Every trial used a new page. The observer checked that preparation left the original project, recorder and take untouched. The preparation cost is separate from the following Record click. Total is the median of the per-trial sums, excluding time between clicks.

| Host | Control | Edition or state | Qualified | Median | p95 | Max | Gate | Prep | Total | Late |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 26 | Record | Cold | 20/20 | 191.992 | 399.442 | 410.642 | 133 | — | 191.992 | 0 |
| Apple silicon 26 | Record | Prepared | 20/20 | 51.371 | 53.042 | 58.342 | 0.1 | 155 | 206.392 | 0 |
| Apple silicon 15 | Record | Cold | 20/20 | 182.842 | 260.942 | 403.342 | 123.6 | — | 182.842 | 0 |
| Apple silicon 15 | Record | Prepared | 20/20 | 51.792 | 52.642 | 53.442 | 0.1 | 167 | 218.342 | 0 |
| Intel 15 | Record | Cold | 20/20 | 161.923 | 248.923 | 332.923 | 93.45 | — | 161.923 | 0 |
| Intel 15 | Record | Prepared | 20/20 | 52.473 | 52.923 | 53.023 | 0.1 | 211.5 | 264.173 | 0 |
| Windows | Record | Cold | 20/20 | 149.192 | 179.642 | 212.442 | 78.5 | — | 149.192 | 0 |
| Windows | Record | Prepared | 20/20 | 52.242 | 53.542 | 54.842 | 0.1 | 121 | 173.842 | 0 |

All 160 clicks qualified and no opening voice was late. Median time from Record to the signal fell by 140.621 ms on Apple silicon 26, 131.05 ms on Apple silicon 15, 109.45 ms on Intel and 96.95 ms on Windows. **Including preparation, the median was higher on every machine.** This is a way to move work out of the performance, with no reduction to the 44 ms lead. The 20-click groups are too small to establish a worst-case delay. Cancel leaves the output open. The previous take survives. If the device changes, restore audio and repeat preparation.

### Shipped editors

[All cold clicks](cold-order-2.23.json) · [Evidence checks](test_actions223.cjs)

Both editors ran across four browser launches per host with rotating control order. Each fresh page received one click. All groups used the same dense twelve-voice opening. A parallel silent observer required 128 quiet frames before signal and a plausible onset after arming. Record also had to preserve the first signal sample in its WAV and match the independent audio frame. The archives preserve unqualified attempts. Latency statistics use qualified clicks. Late voices count every attempt. P95 is the nearest-rank 95th percentile.

| Host | Control | Edition or state | Qualified | Median | p95 | Max | Gate | Prep | Total | Late |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 26 | Play | 2.22 | 80/80 | 207.742 | 430.142 | 630.442 | 145.3 | — | 207.742 | 0 |
| Apple silicon 26 | Play | 2.23 | 80/80 | 193.442 | 378.242 | 429.442 | 133.15 | — | 193.442 | 0 |
| Apple silicon 26 | Record | 2.22 | 80/80 | 191.542 | 368.342 | 454.442 | 131.2 | — | 191.542 | 0 |
| Apple silicon 26 | Record | 2.23 | 80/80 | 193.342 | 420.542 | 628.142 | 133.35 | — | 193.342 | 0 |
| Apple silicon 15 | Play | 2.22 | 80/80 | 194.742 | 376.642 | 396.942 | 135.7 | — | 194.742 | 0 |
| Apple silicon 15 | Play | 2.23 | 80/80 | 199.142 | 362.842 | 412.742 | 140.45 | — | 199.142 | 0 |
| Apple silicon 15 | Record | 2.22 | 80/80 | 190.292 | 381.342 | 613.242 | 130.3 | — | 190.292 | 0 |
| Apple silicon 15 | Record | 2.23 | 80/80 | 194.442 | 378.142 | 613.742 | 134.8 | — | 194.442 | 0 |
| Intel 15 | Play | 2.22 | 79/80 | 176.723 | 304.323 | 719.223 | 113.5 | — | 176.723 | 0 |
| Intel 15 | Play | 2.23 | 80/80 | 177.723 | 284.223 | 326.823 | 112.6 | — | 177.723 | 0 |
| Intel 15 | Record | 2.22 | 80/80 | 185.623 | 291.023 | 375.123 | 114.8 | — | 185.623 | 0 |
| Intel 15 | Record | 2.23 | 80/80 | 181.323 | 265.023 | 447.523 | 112.3 | — | 181.323 | 0 |
| Windows | Play | 2.22 | 80/80 | 146.642 | 176.042 | 254.742 | 77.2 | — | 146.642 | 0 |
| Windows | Play | 2.23 | 80/80 | 146.692 | 172.742 | 235.842 | 76.45 | — | 146.692 | 0 |
| Windows | Record | 2.22 | 80/80 | 146.792 | 170.542 | 223.542 | 76.4 | — | 146.792 | 0 |
| Windows | Record | 2.23 | 80/80 | 150.392 | 169.542 | 202.942 | 77.85 | — | 150.392 | 0 |

All 640 Studio 2.23 clicks and 639 of 640 Studio 2.22 clicks qualified. No opening voice was late. One 2.22 Intel Play observation (rotation 3, run 51) started without the required quiet frames and indicated signal before arming. Its duration is excluded. That observation cannot establish whether the opening was lost.

Cold Record medians changed by +1.80 ms on Apple silicon 26, +4.15 ms on Apple silicon 15, −4.30 ms on Intel and +3.60 ms on Windows. The Apple silicon 26 95th percentile rose 52.20 ms and its maximum rose 173.70 ms. Intel had a lower median and 95th percentile but a higher maximum. The cue experiment and this comparison used different machines. These observations do not establish an overall cold-start improvement.

## Intel restart diagnostics

[Live restart rules](phase-recovery.md#restart-diagnostics-in-223) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/intel.html) · [Controlled replays](intel-replay-2.23.json) · [Replay checks](test_replay223.cjs)

Studio 2.23 records restart step, elapsed wake gap, original and current deadlines, lateness and the amount of audio time added. The remaining offset indicates whether the queue rejoined the original timeline. Returning to the original grid cannot recover sound already lost. Old reports remain readable without inventing restart details.

The [2.22 desktop outlier](results-2.22.md#continuous-rehearsals) had a 394.4 ms gap and a 128.662 ms peak in bars 21–24. Its original step and exact shift were never recorded. We used two distinct models.

| Control | Observed in the replay |
| --- | --- |
| Place the observed peak at step 281 | 116.662 ms of modeled lateness and the 12 ms lead moved the deadline from 37,500 to 37,628.662 ms. At 44.1 kHz all 160 markers aligned. The peak was 128.39 ms and the grid recovered at step 353. |
| Advance both clocks by 394.4 ms starting 40 ms before step 17 | A 354.4 ms miss plus the lead moved the queue by 366.4 ms. This exceeds the 208 ms limit for gradual recovery. |
| Add a Bass attack 14.7 ms before the following step | Local playback rendered the attack within 1 ms. The MIDI route deferred the edit. The simulated note and six clock ticks preserved their timestamps and the requested scene reached G at bar 3. |

### Same Intel host

[Chromium results](intel-probes-2.23.json) · [Alternating order](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716078315)

| Engine | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Intel Chromium | 2.22 | 16/16 | 15 | 208/208 | 9/6888 | 0 | 16.735 | 380.4 |
| Intel Chromium | 2.23 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 98.7 |

On this host 2.23 kept all 208 attacks and all 16 short takes aligned. In 2.22, one sustained Live take had an offset across all 20 markers, despite recording all 20 attacks. A separate dense Balanced take contained all nine late voices. Neither edition restarted. A shorter maximum gap in one comparison cannot establish that the new diagnostics change scheduler performance.

[Two disk images and both browsers](intel-apps-2.23.json) · [Same-machine comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50719577910)

Each desktop row covers ten short Live takes and one continuous minute. Each browser row covers two sustained short Live takes and one minute. First margin is the minimum first-voice margin across short sustained takes. The editions alternated within each engine on a single Intel Mac.

| Engine | Version | Short aligned | Short late | Short peak ms | First margin ms | Elapsed s | Attacks | Late | Restarts | Peak ms | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop | 2.22.0 | 10/10 | 0 | 0.295 | 41.098 | 60.42 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.23.0 | 10/10 | 0 | 0.295 | 44 | 60.42 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.23.0 | 10/10 | 0 | 0.295 | 44 | 60.34 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.22.0 | 10/10 | 0 | 0.295 | 41.098 | 60.37 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.22.0 | 10/10 | 0 | 0.295 | 44 | 60.21 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.23.0 | 10/10 | 0 | 0.295 | 44 | 60.37 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.23.0 | 2/2 | 0 | 0.295 | 44 | 60.32 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.22.0 | 2/2 | 0 | 0.295 | 44 | 60.35 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.22.0 | 2/2 | 0 | 0.295 | 44 | 60.58 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.23.0 | 2/2 | 0 | 0.295 | 44 | 60.22 | 160 | 0 | 0 | 0.295 | ok |

All 68 short Live takes and all ten full minutes aligned. No voices were late and no restart occurred in this comparison. The two verified disk images each ran three minutes and the two web editors each ran two. The comparison did not reproduce the separate Intel offset or establish a consistent advantage for either engine. All 16 slow-roll injections below also aligned without late voices.

<details>
<summary>Slow roll injections on Windows and Intel</summary>

[Controlled delays](stalls-2.23.json) use two earlier measured voice setup costs. One gap, two shorter gaps or no warning precedes the roll. A negative margin identifies a missed voice deadline even if all 20 reference attacks align.

| Host | Studio | Scenario | Warnings ms | Window ms | Entry ms | Min margin ms | Late on roll | Late in take | Restarts | Attacks | Capture |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Windows | 2.22 | single | 219.6 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.23 | single | 218.6 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.23 | single | 218 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.22 | single | 217.6 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.22 | single | 229.5 | 400 | 389.159 | 165.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.23 | single | 227.4 | 400 | 377.549 | 162.764 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.23 | single | 222.4 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.22 | single | 222 | 400 | 383.354 | 168.569 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.22 | pair | 108.5 + 101.4 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.23 | pair | 109.1 + 101.2 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.22 | pair | 115.6 + 102.3 | 400 | 374.646 | 159.862 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.23 | pair | 113.7 + 101.5 | 400 | 394.964 | 180.179 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.22 | none | — | 288 | 283 | 67 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.23 | none | — | 288 | 277.667 | 61.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.22 | none | — | 288 | 284.669 | 69.884 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.23 | none | — | 288 | 270.156 | 55.372 | 0 | 0 | 0 | 20 | ok |

</details>

## Hosted timing

[Release comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/Hosted-2.22-vs-2.23.json) · [Independent comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/Repeat-2.22-vs-2.23.json)

Each file has 96 records per edition, with two modes per record. The 2.22 rows come from the archived measurements matched by workload and mode order. Hosts can differ across builds. The mode and browser groups overlap. Peak measures the largest absolute residual among aligned captures. Gap is elapsed time between scheduler passes. Neither statistic measures acoustic latency.

**383 of 384** short takes aligned, down from 384 in the archived comparison. The release build aligned all 192. The independent build contained all three exceptions below. Across both rounds, all 3,200 attacks were present and two of 72,672 voices were late. No scheduler restart occurred in these tests.

- [Apple silicon 15 Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716069899/job/156497422347) had a late Balanced reference voice at step 3. It entered with a −2.833 ms margin after a 102.2 ms gap. The six reference attacks aligned.
- [Intel desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716069899/job/156497422336) entered the first Balanced reference step with 35 ms available and finished preparation with a −5.635 ms margin. All six markers aligned. Peak residual reached 5.249 ms.
- The same Intel host running Chromium recorded 20 Live attacks but all 20 fell outside their expected WAV windows. The report gives a 115.511 ms due-minus-attack offset and a −6.394 ms mapped gap. The minimum scheduling margin was positive at 44 ms. This remains an offset investigation. Its cause is unknown.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2.22 | all | 384/384 | 384 | 3200/3200 | 0/72672 | 0 | 0.295 | 143.8 |
| 2.22 | electron | 228/228 | 228 | 1872/1872 | 0/41952 | 0 | 0.295 | 107.9 |
| 2.22 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 143.8 |
| 2.22 | live | 152/152 | 152 | 1360/1360 | 0/29416 | 0 | 0.295 | 143.8 |
| 2.22 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.291 | 131.1 |
| 2.22 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 107.9 |
| 2.23 | all | 384/384 | 383 | 3200/3200 | 2/72672 | 0 | 5.249 | 148 |
| 2.23 | electron | 228/228 | 228 | 1872/1872 | 1/41952 | 0 | 5.249 | 148 |
| 2.23 | chromium | 156/156 | 155 | 1328/1328 | 1/30720 | 0 | 2.958 | 123.2 |
| 2.23 | live | 152/152 | 151 | 1360/1360 | 0/29416 | 0 | 0.295 | 148 |
| 2.23 | balanced | 192/192 | 192 | 1600/1600 | 2/36336 | 0 | 5.249 | 121.3 |
| 2.23 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 123.2 |

### Continuous minutes

[Rehearsals](rehearsals-2.23.json) · [Local Live example](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/Rehearsal-2.23.json)

Each full minute spans 448 steps and 160 markers. Full arrangements schedule 5,504 voices. Reference-only runs use just the markers. Focus counts four-bar blocks. Recorder jumps and missed musical voices measure different problems. A restart can shift the entire schedule even when all markers are present.

All 18 captures aligned with 160 markers each and no late voices or scheduler restarts. [2.22](results-2.22.md#continuous-rehearsals) had one restart. The largest aligned residual was 0.295 ms in 2.23. The slowest minute still took 64.01 seconds for 60.13 seconds of audio on Apple silicon 15 Chromium. Bars 9–12 ran at 86.7% of elapsed time. Some slowdowns start before the current post-bar-20 check.

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Recorder jumps | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Local Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 40.2 | 170 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 57.5 | 149 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 50.9 | 180 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 33 | 61 | ok |
| Apple silicon | balanced | 62.63 | 60.21 | 96.1% | 8 | 160 | 0 | 0 | 0.285 | 137.2 | 280 | ok |
| Apple silicon Electron | balanced | 62.66 | 60.22 | 96.1% | 0 | 160 | 0 | 0 | 0.285 | 132.6 | 309 | ok |
| Apple silicon probes only | balanced | 61.17 | 60.12 | 98.3% | 8 | 160 | 0 | 0 | 0.285 | 154.1 | 50 | ok |
| Intel Mac | balanced | 60.85 | 60.21 | 99.0% | 8 | 160 | 0 | 0 | 0.295 | 129 | 439 | ok |
| Intel Mac Electron | balanced | 60.44 | 60.23 | 99.6% | 0 | 160 | 0 | 0 | 0.295 | 134.5 | 311 | ok |
| Intel Mac probes only | balanced | 60.53 | 60.12 | 99.3% | 8 | 160 | 0 | 0 | 0.249 | 232.2 | 20 | ok |
| Ubuntu x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 27.8 | 85 | ok |
| Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 21.2 | 72 | ok |
| Apple silicon | live | 64.01 | 60.13 | 93.9% | 8 | 160 | 0 | 0 | 0.285 | 73.6 | 246 | ok |
| Apple silicon Electron | live | 60.35 | 60.13 | 99.6% | 0 | 160 | 0 | 0 | 0.285 | 51.1 | 297 | ok |
| Apple silicon probes only | live | 60.73 | 60.11 | 99.0% | 8 | 160 | 0 | 0 | 0.285 | 86.4 | 84 | ok |
| Intel Mac | live | 60.25 | 60.13 | 99.8% | 8 | 160 | 0 | 0 | 0.295 | 90 | 345 | ok |
| Intel Mac Electron | live | 60.39 | 60.13 | 99.6% | 0 | 160 | 0 | 0 | 0.295 | 130.1 | 421 | ok |
| Intel Mac probes only | live | 60.12 | 60.12 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 70.3 | 54 | ok |

<details>
<summary>Eight-bar clock windows on the Mac hosts</summary>

Slowest is the lowest speed in a four-bar block. Frame difference is WAV frames minus recorder frames.

| Host | Mode | Bars 1–8 | 9–16 | 17–24 | 25–32 | Slowest bars | Speed | Gap ms | Frame difference |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon | balanced | 98.4% | 94.7% | 98.5% | 93.2% | 25–28 | 93.1% | 113.3 | 0 |
| Apple silicon Electron | balanced | 98.6% | 98.6% | 93.1% | 94.4% | 25–28 | 89.3% | 99.8 | 0 |
| Apple silicon probes only | balanced | 98.4% | 100.0% | 99.9% | 95.1% | 29–32 | 90.7% | 154.1 | 0 |
| Intel Mac | balanced | 100.0% | 99.6% | 96.6% | 99.7% | 21–24 | 96.1% | 129 | 0 |
| Intel Mac Electron | balanced | 99.5% | 100.0% | 100.0% | 99.0% | 29–32 | 98.4% | 134.5 | 0 |
| Intel Mac probes only | balanced | 99.5% | 98.3% | 100.0% | 99.6% | 9–12 | 96.8% | 232.2 | 0 |
| Apple silicon | live | 100.0% | 89.7% | 92.5% | 94.1% | 9–12 | 86.7% | 73.6 | 0 |
| Apple silicon Electron | live | 100.0% | 100.0% | 98.6% | 100.0% | 21–24 | 97.2% | 40.9 | 0 |
| Apple silicon probes only | live | 98.9% | 99.3% | 100.0% | 97.7% | 29–32 | 97.6% | 77.3 | 0 |
| Intel Mac | live | 100.0% | 100.0% | 99.6% | 99.6% | 21–24 | 99.2% | 72.1 | 0 |
| Intel Mac Electron | live | 100.0% | 99.1% | 100.0% | 99.2% | 13–16 | 98.9% | 114.3 | 0 |
| Intel Mac probes only | live | 100.0% | 100.0% | 100.0% | 100.0% | 25–28 | 99.9% | 70.3 | 0 |

</details>

## Windows recovery

[Walkthrough](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/windows.html) · [Recovery checklist](../desktop/install_check.md#windows-recovery-without-the-launcher) · [Controlled evidence](lock-controls-2.23.json)

**Make the independent copy before upgrading.** The optional source helper requires Python 3.12 or later on Windows. It checks a closed installation, profile and one exported Project MIDI. Keep its digest separately and verify the snapshot before making changes. Use a fresh destination for each attempt. This helper does not reinstall Setup or restore Windows registration. If Setup stops while copying, reinstall a complete version before opening Studio.

The [independent trials](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50715495801/job/156495588662) used a disposable verified 2.22 portable release. In each case the original launcher became unavailable. In one case a second reader arrived during recovery. In the other, a process occupied the target folder. Both refusals preserved the verified copy. Both retries reopened the changed draft, checkpoint, three samples and byte-identical Project MIDI. An earlier test stopped before this exercise because of a [missing test import](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50715340562/job/156495092913). [The fix](https://github.com/fantuz/KORG-VOLCA-revival/commit/d1972c55030054ae49d6770ee7b15d3279673faa) was included before the successful run.

The [61 separate controls](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50715495801/job/156495589000) included nine interrupted Setup copies using inert files. All returned exit 5. Six had changed earlier files. This is why the independent copy matters. Neither exercise establishes that interrupted writes or power loss are harmless.

### Installation and compatibility

[Both installation rounds](installations-2.23.json) · [Windows probes](windows-probes-2.23.json) · [Upgrade protocol](../desktop/install_check.md)

The package checks cover a clean install, upgrade from 2.22, simulated interruption of the test driver after closing, restart, rollback with a separate profile snapshot, retry, restart and removal. The intentionally held executable tests a refusal before copying. Mid-copy interruptions are separate fixture cases.

| Package | Release | Independent build |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716066639/job/156513230812) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716069899/job/156515045516) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716066639/job/156513230818) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716069899/job/156515045615) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716066639/job/156513230792) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716069899/job/156515045603) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716066639/job/156513230762) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716069899/job/156515045554) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716066639/job/156513230725) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716069899/job/156515045556) |

Both Setup jobs refused the busy executable before copying with exit 7. Neither changed the application or profile. All 18 saved Setup logs matched. Each of the 42 post-exit checks succeeded on the first sample. The largest availability bounds were 56 ms for the release and 106 ms for the independent run. Neither value identifies the instant a file became free. The six portable folder promotions completed.

<details>
<summary>Windows post-exit observations in milliseconds</summary>

Close is relative to exit notification. Driver includes process return and subsequent checks. Delay measures how late the observer started. Files gives the sample times for the executable, editor and metadata since observer start. Bound includes observer delay. Each successful measurement is an upper bound on availability.

| Visit | Release close | Driver | Delay | Files | Bound | Repeat close | Driver | Delay | Files | Bound |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed | 1 | 27 | 25 | 31 / 31 / 31 | 56 | 1 | 33 | 12 | 94 / 94 / 94 | 106 |
| reopen | 2 | 27 | 3 | 0 / 0 / 0 | 3 | 1 | 34 | 12 | 0 / 0 / 0 | 12 |
| open | 2 | 27 | 15 | 0 / 0 / 0 | 15 | 1 | 32 | 3 | 16 / 16 / 16 | 19 |
| restart | 2 | 29 | 2 | 0 / 0 / 0 | 2 | 1 | 33 | 7 | 0 / 0 / 0 | 7 |
| rollback | 2 | 26 | 16 | 0 / 0 / 0 | 16 | 1 | 34 | 12 | 16 / 16 / 16 | 28 |
| retry | 1 | 26 | 6 | 15 / 15 / 15 | 21 | 1 | 34 | 12 | 0 / 0 / 0 | 12 |
| retry-restart | 1 | 31 | 6 | 15 / 15 / 15 | 21 | 1 | 33 | 9 | 0 / 0 / 0 | 9 |

</details>

The [19-editor check](continuity-2.23.json) covers both 1.0 release candidates and versions 2.7 through 2.23. The current editor opened all 18 prior Project MIDI exports. The fixture preserved byte-identical projects and six sequence exports, 251 attacks and 32 loopback events. Pairwise renders differed by at most one unit of a 16-bit sample. [Compatibility history](rc-continuity.md).

## Bass and Keys research

KORG still lists [Bass 1.02](https://www.korg.com/us/support/download/software/0/140/4365/) and [Keys 1.03](https://www.korg.com/us/support/download/software/0/138/4366/), both dated 10 September 2019. The two lists describe the same sync unit preference and Song Position Pointer correction. Their matching dates and changes cannot establish the identity of a controller, a readback or a complete backup. Keep the [main and panel records](../recovery/independent.md#two-processors-on-each-instrument) separate for each physical unit.

The [review chain](../recovery/range_sources.md#follow-a-chain-of-reviews) compares two to 32 retained histories against the same ordered session records. Earlier exclusions survive a later omission. The report identifies a returning withdrawal by its controller, session, evidence and predecessor references. A separately kept review register can flag an absent file even if the first and last copies match. Without such a register an omitted intermediate file may be invisible. The input files cannot authenticate one another.

[Twenty-five targeted checks](../recovery/test_label_history.py) across the history and [range suites](../recovery/test_range_sources.py) use fictional records. [Research notes](../recovery/research.md#missing-reviews-and-returning-withdrawals) explain the assumptions. No instrument was read, modified, flashed or restored.

## Reproduction and provenance

[Source](https://github.com/fantuz/KORG-VOLCA-revival/tree/56122ce4cc184b6243ac3deeead85bf496c8dfee) · [Release build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716066639) · [Independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716069899) · [Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716065987) · [Web compatibility](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716081562)

| File | SHA-256 |
| --- | --- |
| 2.22 comparison HTML | `4c50b13c52b9af23386e85f9dedcb66dd76565ebddf616ad723adec29b1a4e66` |
| 2.23 Studio HTML | `10415f976154df870608a107ed86183860333a5b81b1aaa7556b53ece860702a` |
| Portable ZIP | `5cc810ba018613436b7aafdc9da94c1ecd728c40e46c0918cb85a38b89207336` |
| Intel disk image | `381bdbd2f45209bc39ce17e6b10e55eab52958bcf01dfcf1fcb5c14e58936ef4` |

[Verify all seven downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.23.0/SHA256SUMS.txt). Desktop packages lack publisher signatures. Mac bundles use ad hoc signatures without Apple notarization. Keep system protections enabled.

[Next priorities](../ROADMAP.md#design-priorities) · [Timing](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) · [Recording latency](https://github.com/fantuz/KORG-VOLCA-revival/issues/203) · [Windows upgrades](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) · [Independent recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/9)
