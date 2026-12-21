# Studio 2.21 measurements

[Play Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Interactive guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.21/) · [Intel Mac worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.21/intel.html) · [Seven downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.21.0) · [Reproduce these tests](../DEVELOPMENT.md#studio-221-checks)

**On Mac, wait 1.5 seconds after canceling a timing rehearsal before trying again.** All 12 delayed restarts completed. Five immediate retries timed out on Apple silicon. Cold Record was faster on Windows and Intel, slower on Apple silicon. Controlled roll replays improved, while Intel deadline and alignment failures remain. Both Windows installation rounds and all 18 controlled late-reader cases passed.

These measurements use software audio and generated scores. The Windows click study ran locally. The Mac studies and platform builds ran on GitHub-hosted machines. None of these numbers measures a physical speaker, MIDI cable or instrument.

## Mac clocks after cancellation

Studio [checks that the old audio context closed](long-rehearsal.md#reopening-the-clock-in-studio-221) before reopening. It waits up to 300 ms for a pending close. During the normal warm-up after cancellation, timeout or interruption, it requires at least two forward clock readings spanning 12 ms of audio. A clock that cannot start within ten seconds of polling is reported before recording. There is no fixed cooldown and the full rehearsal still has its original 150-second limit. A clock can start normally and slow down later.

[Raw histories](clock-restarts-2.21.json) · [Same-host comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50700624221)

Three Mac hosts each kept one browser open for eight dense Live comparisons. Every trial uses a fresh page, cancels a first rehearsal, then requests a new one immediately or after 1.5 seconds. The second half reverses the order. Each version and delay appears twice per host. If the minute times out, the test reopens audio and checks the first second of another run. That extra observation is not a completed minute.

**After canceling on a Mac, try waiting 1.5 seconds before starting the next timing rehearsal.** With the pause, 12/12 attempts completed in 60.12–61.89 s. Immediate restarts finished 7/12, including just 3/8 on Apple silicon. Two of those three took over 100 seconds. In the Apple silicon immediate group, 2.21 timed out three times and 2.20 twice. These small samples do not establish a minimum safe wait or an improvement in completion rate.

The five timed-out clocks all ran at 99.2–99.8% of elapsed time in the first second. They advanced only 32.17–42.23 seconds over almost 150 seconds. Each subsequent reopen reached 99.5–100.2% for its first second. Even the 2.21 immediate run on macOS 26 that completed in 101.17 s ran close to real time for its first 20 bars. Successful startup checks cannot predict this later slowdown.

Intel finished all eight runs. Two 2.21 trials had three ordinary voices each ready 4.26 ms late at step 2, once at each delay. Both retained all 160 reference attacks. The remaining completed takes had no late voices.

A [controlled step 2 replay](test_traces221.cjs) uses the recorded 41.6 and 42.1 ms callback gaps, the original dense score and a modeled preceding poll. With the 44 ms opening lead, step 2 is due at 181.5 ms. At 44.1 kHz, 50 blocks of 128 frames leave 36.375 ms. That falls just outside the normal 36 ms window. A return at block 64 reproduces the 4.26 ms miss. The 75 ms warning window only activates on return. A poll one block later before the gap could have queued the step. The earlier clock position was not captured, so this demonstrates a possible mechanism. The marker WAV excludes the affected musical voices.

| Studio | Wait ms | Finished | Apple silicon finished | Slowest completed s | Attacks | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2.20 | 0 | 4/6 | 2/4 | 147.94 | 640 | 0 | 0 |
| 2.20 | 1500 | 6/6 | 4/4 | 61.89 | 960 | 0 | 0 |
| 2.21 | 0 | 3/6 | 1/4 | 101.17 | 480 | 3 | 0 |
| 2.21 | 1500 | 6/6 | 4/4 | 61.02 | 960 | 3 | 0 |

Counts of attacks, late voices and restarts cover completed takes. A timeout has no verified final count.

<details>
<summary>All 24 trials in order on each machine</summary>

Wait is the requested delay. Gap measures the interval from the previous context closing to requesting the next one. Before arm is the new audio clock reading before starting the recorder. First and Reopen give audio time as a percentage of elapsed time at the first sample after one second of playback, respectively during the measured attempt and after any timeout. Final lag includes the unfinished block. A dash marks an unavailable or inapplicable value.

| Mac | Trial | Studio | Wait ms | Gap ms | Before arm ms | First % | Elapsed s | Audio s | Lag ms | Attacks | Late | Restarts | Result | Reopen % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Intel 15 | 1 | 2.20 | 0 | 240.5 | 40.6 | 99.8 | 60.18 | 60.13 | 45.827 | 160 | 0 | 0 | ok | — |
| Intel 15 | 2 | 2.21 | 1500 | 1657.7 | 55.1 | 99.4 | 60.18 | 60.13 | 50.227 | 160 | 3 | 0 | ok | — |
| Intel 15 | 3 | 2.21 | 0 | 130.4 | 52.2 | 99.4 | 60.21 | 60.13 | 80.127 | 160 | 3 | 0 | ok | — |
| Intel 15 | 4 | 2.20 | 1500 | 1565.7 | 52.2 | 99.5 | 60.33 | 60.13 | 198.624 | 160 | 0 | 0 | ok | — |
| Intel 15 | 5 | 2.20 | 1500 | 1574 | 46.4 | 99.4 | 60.37 | 60.13 | 246.732 | 160 | 0 | 0 | ok | — |
| Intel 15 | 6 | 2.21 | 0 | 141.4 | 75.5 | 99.4 | 60.18 | 60.13 | 53.626 | 160 | 0 | 0 | ok | — |
| Intel 15 | 7 | 2.21 | 1500 | 1614.3 | 75.5 | 83.1 | 60.4 | 60.13 | 270.224 | 160 | 0 | 0 | ok | — |
| Intel 15 | 8 | 2.20 | 0 | 127 | 63.9 | 96.1 | 60.28 | 60.13 | 147.425 | 160 | 0 | 0 | ok | — |
| ARM 26 | 1 | 2.21 | 1500 | 1551.4 | 74.7 | 100 | 60.12 | 60.13 | -4.2 | 160 | 0 | 0 | ok | — |
| ARM 26 | 2 | 2.20 | 0 | 52.8 | 42.7 | 99.5 | 147.94 | 60.14 | 87804.4 | 160 | 0 | 0 | ok | — |
| ARM 26 | 3 | 2.20 | 1500 | 1567.5 | 74.7 | 99.9 | 61.06 | 60.13 | 935.367 | 160 | 0 | 0 | ok | — |
| ARM 26 | 4 | 2.21 | 0 | 56.5 | 42.7 | 99.8 | 101.17 | 60.13 | 41037.833 | 160 | 0 | 0 | ok | — |
| ARM 26 | 5 | 2.21 | 0 | 54.1 | 85.3 | 99.2 | 149.58 | 35.52 | 114057.6 | — | — | — | timeout | 99.6 |
| ARM 26 | 6 | 2.20 | 1500 | 1532.9 | 69.3 | 99.8 | 61.59 | 60.14 | 1451.401 | 160 | 0 | 0 | ok | — |
| ARM 26 | 7 | 2.20 | 0 | 53.2 | 96 | 99.4 | 149.53 | 32.17 | 117359.433 | — | — | — | timeout | 100.2 |
| ARM 26 | 8 | 2.21 | 1500 | 1562 | 117.3 | 99.8 | 60.15 | 60.13 | 15.833 | 160 | 0 | 0 | ok | — |
| ARM 15 | 1 | 2.20 | 0 | 53.7 | 90.7 | 99.9 | 60.84 | 60.13 | 705.733 | 160 | 0 | 0 | ok | — |
| ARM 15 | 2 | 2.21 | 1500 | 1558 | 58.7 | 99.6 | 60.92 | 60.13 | 781.967 | 160 | 0 | 0 | ok | — |
| ARM 15 | 3 | 2.21 | 0 | 53.6 | 53.3 | 99.8 | 149.85 | 42.23 | 107614.533 | — | — | — | timeout | 99.7 |
| ARM 15 | 4 | 2.20 | 1500 | 1560.6 | 72 | 99.5 | 60.45 | 60.13 | 314.432 | 160 | 0 | 0 | ok | — |
| ARM 15 | 5 | 2.20 | 1500 | 1568.1 | 64 | 99.9 | 61.89 | 60.14 | 1757.1 | 160 | 0 | 0 | ok | — |
| ARM 15 | 6 | 2.21 | 0 | 51.4 | 42.7 | 99.5 | 149.93 | 32.76 | 117166.833 | — | — | — | timeout | 99.6 |
| ARM 15 | 7 | 2.21 | 1500 | 1561.5 | 64 | 99.9 | 61.02 | 60.13 | 894.033 | 160 | 0 | 0 | ok | — |
| ARM 15 | 8 | 2.20 | 0 | 56.7 | 53.3 | 99.7 | 149.89 | 39.91 | 109979.133 | — | — | — | timeout | 99.5 |

</details>

The [2.20 comparison](results-2.20.md#clock-recovery-after-cancellation) included uninterrupted runs, two different workloads and a separate browser for each attempt. Compare editions within the new study. Pooling timeouts from both studies would mix different conditions.

## Cold recording and playback

[320 fresh-page clicks](cold-clicks-2.21.json) · [Mac workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50700626916) · [WAV checks](test_first_audio_ui.cjs) · [Stop and retry](test_record221_ui.cjs)

Studio starts loading the writer while building the audio graph on a cold **Record set** request. It remains disconnected until the clock and transport are ready. Stop during module registration or a rejected load leaves the prior WAV in place. Both delayed-load cases passed a retry. The [eight recording controls](test_onset220_ui.cjs) also check the waveform and timing label for silence, active audio, short lead-ins, interrupted recording, ongoing playback and MIDI Follow.

For every edition on each computer the test made 20 Play and 20 Record clicks in alternating order. Cold means a new context in an already running browser. The score starts with 12 simultaneous voices. An independent observer timestamps the first above-threshold signal. A reading qualifies only after at least 128 quiet frames and after arming. Record also needs the same reported audio frame and a matching onset in the saved WAV. The count includes every attempt. Statistics use qualified measurements only. The 95th percentile uses nearest rank.

All 160 clicks qualified in 2.21 and 159 of 160 in 2.20. On Intel the older editor's Play attempt 64 had zero quiet frames. The estimated 77.295 ms preceded the 83.1 ms arming point and is excluded. Neither edition reported a late opening voice.

Median Record fell 7.85 ms on Windows and 22.75 ms on Intel. It rose 20.10 ms on Apple silicon 15 and 17.70 ms on Apple silicon 26. Writer requests began earlier on all four computers. A faster request did not reliably shorten the time to hear the first sound. The largest 2.21 Record delay was 630.54 ms on Apple silicon 15.

| Host | Control | Studio | Observed | Median | p95 | Max | Arm | Writer request | Ready | Start | Min margin | Late |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Windows | Play | 2.20 | 20/20 | 152.842 | 202.842 | 204.242 | 102.8 | — | — | — | 33.333 | 0 |
| Windows | Play | 2.21 | 20/20 | 151.592 | 185.442 | 193.342 | 101.55 | — | — | — | 25.333 | 0 |
| Windows | Record | 2.20 | 20/20 | 161.792 | 208.142 | 245.342 | 111.75 | 28.8 | 41.7 | 0.6 | 33.333 | 0 |
| Windows | Record | 2.21 | 20/20 | 153.942 | 202.642 | 233.242 | 103.9 | 16.6 | 39.15 | 0.6 | 33.333 | 0 |
| Apple silicon 15 | Play | 2.20 | 20/20 | 211.942 | 351.142 | 405.442 | 161.9 | — | — | — | 33.333 | 0 |
| Apple silicon 15 | Play | 2.21 | 20/20 | 198.042 | 398.142 | 454.542 | 148 | — | — | — | 28 | 0 |
| Apple silicon 15 | Record | 2.20 | 20/20 | 181.092 | 229.142 | 295.742 | 131.05 | 15.4 | 32.65 | 0.6 | 33.333 | 0 |
| Apple silicon 15 | Record | 2.21 | 20/20 | 201.192 | 407.242 | 630.542 | 151.15 | 3.3 | 33.05 | 0.55 | 38.667 | 0 |
| Apple silicon 26 | Play | 2.20 | 20/20 | 210.092 | 337.042 | 338.042 | 160.05 | — | — | — | 33.333 | 0 |
| Apple silicon 26 | Play | 2.21 | 20/20 | 195.842 | 378.342 | 438.442 | 145.8 | — | — | — | 33.333 | 0 |
| Apple silicon 26 | Record | 2.20 | 20/20 | 192.842 | 425.342 | 640.642 | 142.8 | 13.95 | 29.85 | 0.45 | 33.333 | 0 |
| Apple silicon 26 | Record | 2.21 | 20/20 | 210.542 | 395.542 | 412.442 | 160.5 | 3.45 | 26.85 | 0.55 | 33.333 | 0 |
| Intel 15 | Play | 2.20 | 19/20 | 160.923 | 422.423 | 422.423 | 110.9 | — | — | — | 26.585 | 0 |
| Intel 15 | Play | 2.21 | 20/20 | 179.923 | 247.823 | 274.423 | 129.9 | — | — | — | 32.39 | 0 |
| Intel 15 | Record | 2.20 | 20/20 | 199.823 | 249.923 | 287.923 | 149.8 | 31.5 | 141.95 | 4.5 | 38.195 | 0 |
| Intel 15 | Record | 2.21 | 20/20 | 177.073 | 251.023 | 340.923 | 127.05 | 7.3 | 83.75 | 3.15 | 38.195 | 0 |

All times are milliseconds. Arm measures the interval from click to transport arming. Writer request and Ready are the median times from the click to requesting and finishing the worklet load. Start measures the duration of the writer start call. Stages can overlap. Min margin is the least remaining setup time for any voice in the opening chord. Late counts voices.

### Apple silicon trial order

The original order gave 2.20 two consecutive Record clicks in every eight. The newer version never followed itself on Record. On macOS 15, the median for the older edition was 193.64 ms on the first click of that pair and 146.64 ms on the second. On macOS 26 those values were 244.89 and 161.59 ms. This could affect the comparison.

A [separate experiment](cold-order-2.21.json) used the same two verified editors on two new hosts. Each host opened four browsers sequentially. Every browser ran 80 fresh-page attempts, with every ordered pair of the four conditions represented, including repeats. Rotating the conditions between browsers gives every condition a turn in each position. A browser boundary has no preceding trial. See the [test order](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50702694751).

All 640 starts met the measurement criteria with zero late opening voices. Median cold Record remained slower in 2.21 by 14.85 ms on macOS 15 and 8.75 ms on macOS 26. Median clock wait increased 17.10 and 14.55 ms respectively. The median time remaining after subtracting that wait fell 2.45 and 3.75 ms. Although median writer requests moved from 9.85 to 2.20 ms on 15 and from 13.55 to 2.80 ms on 26, median readiness changed by less than 0.4 ms on either host. These observations locate the extra delay before arming. They do not isolate its cause.

The four browser columns show median click-to-signal time in ms. Median, p95, maximum and median clock wait use all qualified attempts on that host for that row. Other is the median of each qualified delay minus its measured clock wait. The medians need not add up. Late counts voices across all attempts.

| Host | Control | Studio | Observed | Browser 1 | 2 | 3 | 4 | Median | p95 | Max | Clock wait | Other | Late |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 15 | Play | 2.20 | 80/80 | 205.642 | 187.342 | 196.592 | 196.542 | 196.692 | 401.642 | 628.942 | 139.7 | 58.042 | 0 |
| Apple silicon 15 | Play | 2.21 | 80/80 | 195.542 | 200.692 | 187.842 | 204.392 | 197.392 | 345.942 | 613.942 | 140.05 | 57.592 | 0 |
| Apple silicon 15 | Record | 2.20 | 80/80 | 183.592 | 211.342 | 197.042 | 193.842 | 196.192 | 378.442 | 426.442 | 134.65 | 60.792 | 0 |
| Apple silicon 15 | Record | 2.21 | 80/80 | 229.042 | 211.442 | 196.592 | 235.642 | 211.042 | 378.242 | 643.442 | 151.75 | 58.342 | 0 |
| Apple silicon 26 | Play | 2.20 | 80/80 | 195.742 | 193.042 | 187.192 | 211.892 | 195.042 | 377.942 | 399.942 | 135.2 | 60.342 | 0 |
| Apple silicon 26 | Play | 2.21 | 80/80 | 209.292 | 194.392 | 197.242 | 206.292 | 200.042 | 329.142 | 382.142 | 140.1 | 59.942 | 0 |
| Apple silicon 26 | Record | 2.20 | 80/80 | 194.792 | 205.842 | 206.592 | 199.492 | 203.142 | 379.042 | 634.742 | 136 | 64.642 | 0 |
| Apple silicon 26 | Record | 2.21 | 80/80 | 218.042 | 204.542 | 212.392 | 209.742 | 211.892 | 396.042 | 649.142 | 150.55 | 60.892 | 0 |

## Intel stalls and scene changes

An [Intel desktop minute in 2.20](results-2.20.md#matched-desktop-applications) revealed a 262.2 ms callback gap at step 415. Three musical voices and a reference marker were late without a transport restart. In 2.21, local Live playback recognizes [two consecutive heavy rolls](phase-recovery.md) and can queue up to 288 ms ahead around the pair and the next two audible steps. A previously prepared step may need the next loop for a live edit. The extra protection disengages on a manual scene request, restart, MIDI routing or Overdub. Longer existing guards retain priority.

In the [controlled replay](intel-replay-2.21.json), all eight timer offsets produced four late voices each in 2.20 and zero each in 2.21. Both editions retained 160 markers and needed no restart. The injected gap matches the earlier observation. The eight schedules are synthetic.

The other four trials add a second stall at a tempo change with a scene queued. Both releases retained all seven rendered notes across the transition from B in 3/8 to G in 4/4. The display reported G on bar 3. In the routed tests the seven note timestamps and clock events were checked separately using a simulated MIDI output. Both interruptions still required transport recovery.

A full-count recording can still fail alignment. The [2.20 study](results-2.20.md#mac-window-comparison) did not retain the index of the first mismatch. Reconstructing it from totals would be guesswork. New unmatched reports identify the first unmatched marker and its four-bar block, while withholding block peaks. A [displaced marker test](test_long.cjs) verifies this behavior at marker 61 in block 4 and checks that older reports still open.

### Same-host Chromium

[Paired evidence](intel-probes-2.21.json) · [Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701393056)

Both editors ran alternating dense and sustained scores in Chromium on the same Intel macOS 15 runner. Each comparison pairs Balanced with Live or Stage. Alignment, missed voice deadlines and clock speed describe different behavior.

| Engine | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Intel Chromium | 2.20 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 130.5 |
| Intel Chromium | 2.21 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 307 |

All 16 takes per version aligned with zero late voices and zero restarts. Both peaked at 0.295 ms absolute residual among aligned markers. The longest callback gap rose from 130.5 to 307 ms. In that sustained Live trial the 288 ms window was active at step 30 and 18.938 ms remained before the next deadline. The scheduler cannot guarantee that margin on another machine. The eight separate delayed-opening controls reported zero late voices.

<details>
<summary>Supplementary click checks with the older benchmark</summary>

Each entry is count / median ms / maximum ms. The separate cold study above has more attempts per button.

| Mode · control · clock · score | 2.20 | 2.21 |
| --- | --- | --- |
| live · Play · cold · sparse | 2 / 234.3 / 298.5 | 2 / 141.0 / 150.4 |
| live · Play · cold · dense | 2 / 196.3 / 200.5 | 2 / 222.8 / 279.2 |
| live · Play · warm · sparse | 2 / 31.1 / 31.1 | 2 / 31.1 / 31.1 |
| live · Play · warm · dense | 2 / 30.8 / 31.0 | 2 / 30.8 / 30.8 |
| live · Record · cold · dense | 2 / 213.7 / 298.1 | 2 / 142.2 / 178.1 |
| balanced · Play · cold · sparse | 4 / 398.0 / 609.1 | 4 / 456.1 / 570.0 |
| balanced · Play · cold · dense | 4 / 501.6 / 591.7 | 4 / 583.2 / 692.0 |
| balanced · Play · warm · sparse | 4 / 42.4 / 42.9 | 4 / 42.3 / 42.4 |
| balanced · Play · warm · dense | 4 / 135.0 / 135.1 | 4 / 135.0 / 135.0 |
| balanced · Record · cold · dense | 4 / 570.3 / 652.3 | 4 / 525.8 / 571.3 |

</details>

### Matched Intel applications

The [two verified Intel disk images](intel-apps-2.21.json) ran on the same host as both browser editors. The desktop short series contains ten Live takes per row. The browser short series contains two sustained Live takes per row. Each row also contains one continuous minute. Compare short trials within the same engine. First margin is the lowest first-voice margin among short sustained takes.

All 60 short desktop Live takes and eight browser Live takes aligned. The three desktop launches per edition recorded six late voices in 2.20 and zero in 2.21. Neither browser edition logged a late voice here. All ten minutes aligned with 160 markers each, no late voices and no restarts. The lowest desktop first margin declined from 44 to 38.195 ms. Other Intel machines in the build matrix still missed deadlines.

| Engine | Version | Short aligned | Short late | Short peak ms | First margin ms | Elapsed s | Attacks | Late | Restarts | Peak ms | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop | 2.20.0 | 10/10 | 3 | 0.295 | 44 | 60.24 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.21.0 | 10/10 | 0 | 0.295 | 44 | 60.86 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.21.0 | 10/10 | 0 | 0.295 | 41.098 | 60.30 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.20.0 | 10/10 | 0 | 0.295 | 44 | 60.35 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.20.0 | 10/10 | 3 | 0.295 | 44 | 60.24 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.21.0 | 10/10 | 0 | 0.295 | 38.195 | 60.16 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.21.0 | 2/2 | 0 | 0.295 | 38.195 | 60.33 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.20.0 | 2/2 | 0 | 0.295 | 44 | 60.32 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.20.0 | 2/2 | 0 | 0.295 | 38.195 | 60.13 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.21.0 | 2/2 | 0 | 0.295 | 44 | 60.13 | 160 | 0 | 0 | 0.295 | ok |

### Slow roll with and without warning

[Injected tests](stalls-2.21.json) insert two measured slow voice setups, after either a single long callback gap, two smaller gaps or no warning. A negative margin indicates a missed deadline. The 20 markers can align while musical voices run late.

Without a warning, both 2.20 runs had two late roll voices. Both 2.21 runs had zero. On Intel the minimum margin changed from −17.190 to +55.372 ms. On Windows it changed from −18.333 to +61.667 ms. The 288 ms preview precedes any long callback. The existing 400 ms response after a warning is separate.

In the 12 runs preceded by one or two warnings, the roll itself met its deadlines in both editions. The 2.20 Intel take with two warnings reported three late voices elsewhere. All 16 injected takes retained 20 attacks each and none needed a restart.

<details>
<summary>All injected roll measurements</summary>

| Host | Studio | Scenario | Warnings ms | Window ms | Entry ms | Min margin ms | Late on roll | Late in take | Restarts | Attacks | Capture |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Windows | 2.20 | single | 217.1 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.21 | single | 221.7 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.21 | single | 217.1 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.20 | single | 218.2 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.20 | single | 222.4 | 400 | 392.061 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.21 | single | 221.8 | 400 | 380.451 | 162.764 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.21 | single | 220.5 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.20 | single | 221.1 | 400 | 394.964 | 180.179 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.20 | pair | 105.8 + 101.8 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.21 | pair | 109.1 + 101.3 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.20 | pair | 107.5 + 101.8 | 400 | 392.061 | 177.277 | 0 | 3 | 0 | 20 | ok |
| Intel | 2.21 | pair | 114.1 + 101.5 | 400 | 394.964 | 180.179 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.20 | none | — | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Windows | 2.21 | none | — | 288 | 277.667 | 61.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.20 | none | — | 208 | 197.594 | -17.19 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.21 | none | — | 288 | 270.156 | 55.372 | 0 | 0 | 0 | 20 | ok |

</details>

## Hosted short takes

[Release comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.21/Hosted-2.20-vs-2.21.json) · [Independent comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.21/Repeat-2.20-vs-2.21.json)

Each comparison contains 96 matched records per edition. Each record covers two modes. The two build rounds together provide 384 short takes for each version. The 2.20 records are archived runs, with a matching platform, mode order and workload. The computers and their load can differ. Rows by mode overlap rows by engine.

The two 2.21 rounds recorded every attack and had no transport restarts. Alignment fell from 384/384 to 382/384. Late voices rose from 6 to 8. All four affected 2.21 takes were sustained Intel desktop tests. The largest residual fell from 46.429 ms to 0.295 ms **among aligned recordings**. Excluding the two misaligned runs means this is not an overall stability improvement.

- In Live, a consistent offset affected all 20 markers of one take. Another had nine unmatched markers, beginning at marker 1. That take included a 473.5 ms callback gap before step 9, with a reported 246.007 ms of audio margin. Neither reported late voices.
- In Balanced, three voices were late in one take and five in another. Their minimum margins were −82.799 and −46.926 ms. Both retained aligned markers.

Complete counts the benchmark's completed audio captures. Aligned adds the separate comparison against the scheduled timestamps. A marker-only recording cannot certify that all musical voices were ready on time. Peak is the largest absolute residual among aligned recordings. Gap measures time between callbacks.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2.20 | all | 384/384 | 384 | 3200/3200 | 6/72672 | 0 | 46.429 | 316.6 |
| 2.20 | electron | 228/228 | 228 | 1872/1872 | 0/41952 | 0 | 0.295 | 201.5 |
| 2.20 | chromium | 156/156 | 156 | 1328/1328 | 6/30720 | 0 | 46.429 | 316.6 |
| 2.20 | live | 152/152 | 152 | 1360/1360 | 6/29416 | 0 | 46.429 | 201.5 |
| 2.20 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.291 | 316.6 |
| 2.20 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 93.6 |
| 2.21 | all | 384/384 | 382 | 3200/3200 | 8/72672 | 0 | 0.295 | 473.5 |
| 2.21 | electron | 228/228 | 226 | 1872/1872 | 8/41952 | 0 | 0.295 | 473.5 |
| 2.21 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 154.7 |
| 2.21 | live | 152/152 | 150 | 1360/1360 | 0/29416 | 0 | 0.295 | 473.5 |
| 2.21 | balanced | 192/192 | 192 | 1600/1600 | 8/36336 | 0 | 0.295 | 397.2 |
| 2.21 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 92.3 |

## Continuous rehearsals

[Raw results](rehearsals-2.21.json) · [Local Live report](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.21/Rehearsal-2.21.json)

Each uninterrupted minute uses 448 steps and 160 markers. The full mix schedules 5,504 voices. Probes-only plays just the reference markers. Focus counts four-bar blocks marked focused. Frame jumps and timing alignment are recorded separately. The first pair is local, followed by the release build in Balanced and the independent build in Live.

All 18 runs in the table retained 160 markers each with zero transport restarts. Seventeen aligned. The Intel Live browser minute had a consistent timing offset. All its block peaks were withheld. The 0.295 ms whole-take residual after offset correction cannot establish absolute alignment. Nine voices entered late at step 277 after a 233.7 ms callback gap, with margins as low as −61.488 ms.

Two Intel desktop minutes aligned but had late musical voices. The Balanced run had nine at step 89. The Live run had three at step 187, where the step began with 108.904 ms to spare. The latest voice missed by 53.636 ms. The other 15 runs had no late voices. The Apple silicon Live browser repeat completed in 60.32 seconds on a fresh host. See the [earlier timeout](#interrupted-mac-build) below.

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Recorder jumps | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Local Windows x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 56.5 | 183 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 47.3 | 202 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 37.8 | 90 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 30.6 | 227 | ok |
| Apple silicon | balanced | 60.22 | 60.21 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 112.6 | 234 | ok |
| Apple silicon Electron | balanced | 60.21 | 60.21 | 100.0% | 0 | 160 | 0 | 0 | 0.285 | 82.8 | 328 | ok |
| Apple silicon probes only | balanced | 60.38 | 60.13 | 99.6% | 8 | 160 | 0 | 0 | 0.285 | 141.8 | 30 | ok |
| Intel Mac | balanced | 60.84 | 60.22 | 99.0% | 8 | 160 | 0 | 0 | 0.295 | 120.6 | 367 | ok |
| Intel Mac Electron | balanced | 60.68 | 60.22 | 99.2% | 0 | 160 | 9 | 0 | 0.295 | 310.7 | 514 | ok |
| Intel Mac probes only | balanced | 61.1 | 60.12 | 98.4% | 8 | 160 | 0 | 0 | 0.249 | 127.5 | 53 | ok |
| Ubuntu x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 26 | 123 | ok |
| Windows x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 29.7 | 108 | ok |
| Apple silicon | live | 60.32 | 60.13 | 99.7% | 8 | 160 | 0 | 0 | 0.285 | 98.3 | 431 | ok |
| Apple silicon Electron | live | 60.33 | 60.13 | 99.7% | 0 | 160 | 0 | 0 | 0.285 | 92 | 283 | ok |
| Apple silicon probes only | live | 60.6 | 60.11 | 99.2% | 8 | 160 | 0 | 0 | 0.285 | 73 | 48 | ok |
| Intel Mac | live | 63.89 | 60.14 | 94.1% | 8 | 160 | 9 | 0 | 0.295 | 294.2 | 760 | incomplete |
| Intel Mac Electron | live | 61.39 | 60.13 | 97.9% | 0 | 160 | 3 | 0 | 0.295 | 242.2 | 393 | ok |
| Intel Mac probes only | live | 61.18 | 60.11 | 98.3% | 8 | 160 | 0 | 0 | 0.295 | 129.3 | 46 | ok |

<details>
<summary>Mac clock rates in eight-bar windows</summary>

The slowest interval is a four-bar block. Frame difference is WAV frames minus recorder frames.

| Host | Mode | Bars 1–8 | 9–16 | 17–24 | 25–32 | Slowest bars | Speed | Gap ms | Frame difference |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon | balanced | 100.0% | 100.0% | 100.0% | 99.9% | 25–28 | 99.9% | 74.9 | 0 |
| Apple silicon Electron | balanced | 100.0% | 100.0% | 100.0% | 100.0% | 21–24 | 99.9% | 74 | 0 |
| Apple silicon probes only | balanced | 98.4% | 100.0% | 100.0% | 100.0% | 1–4 | 96.8% | 141.8 | 0 |
| Intel Mac | balanced | 99.7% | 97.5% | 99.8% | 98.9% | 13–16 | 96.2% | 120.6 | 0 |
| Intel Mac Electron | balanced | 99.5% | 98.6% | 99.4% | 99.5% | 13–16 | 97.6% | 154.1 | 0 |
| Intel Mac probes only | balanced | 99.7% | 100.0% | 97.3% | 96.7% | 25–28 | 95.9% | 108.7 | 0 |
| Apple silicon | live | 100.0% | 100.0% | 100.0% | 98.7% | 29–32 | 97.6% | 98.3 | 0 |
| Apple silicon Electron | live | 100.0% | 100.0% | 98.7% | 100.0% | 21–24 | 97.5% | 40.9 | 0 |
| Apple silicon probes only | live | 100.0% | 99.7% | 100.0% | 97.1% | 29–32 | 94.4% | 73 | 0 |
| Intel Mac | live | 89.1% | 95.8% | 95.2% | 96.8% | 1–4 | 85.3% | 294.2 | 0 |
| Intel Mac Electron | live | 96.8% | 97.5% | 97.6% | 99.9% | 1–4 | 94.7% | 118.3 | 0 |
| Intel Mac probes only | live | 99.8% | 98.7% | 97.3% | 97.3% | 29–32 | 95.9% | 107.6 | 0 |

</details>

### Interrupted Mac build

The [first independent macOS 26 build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701390842/job/156450849878) stopped at the original 150-second timeout. The [partial recording log](incomplete-rehearsals-2.21.json) retains 48.36 seconds of audio over 149.81 seconds of playback, including the unfinished interval. The first two blocks advanced in real time. Bars 13–16 took 37.09 seconds for 7.50 seconds of audio. The longest callback gap was 237.5 ms.

The same machine had already completed the desktop and browser marker-only minutes in 60.33 and 60.34 seconds with 160 attacks each and no late voices. The new build ran on another host with the same commit and time limit. The table above uses the completed build. The interrupted run remains separate.

## Windows file locks

[Windows preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50700042600/job/156446562853) · [40 fixture results](lock-controls-2.21.json) · [Earlier lock](results-2.19.md#a-conflict-during-real-package-rollback)

In the [disposable fixture](../desktop/install_check.md), a reader acquired the executable, editor or metadata after the initial inspection during upgrade, rollback or retry. Setup refused all nine attempts at the second check with exit 3. For the portable folder, three conflicts stopped retirement and six stopped promotion after retirement. All six restored the original folder. Each of the 18 cases preserved the original tree, external song, changed profile and separate snapshot. Each succeeded after release.

The reader injection exists only in the test fixture. The second check narrows the race. A different process can still take a lock after inspection. The fixture cannot identify what held the file in the [earlier actual rollback](results-2.19.md#a-conflict-during-real-package-rollback).

### Packaged Setup checks

[Windows probe records](windows-probes-2.21.json) include deliberate update refusals and post-exit checks in both installation rounds. All nine saved checkpoint logs in each job matched the corresponding prefix of the final receipt. Both deliberate conflicts preserved the installation, shortcut and profile. The original project reopened.

Setup checked the three file roles again during clean install, upgrade and retry. In both runs the deliberate busy executable was caught at the initial probe with exit 7. Its subsequent check succeeded. All 42 post-exit reads succeeded on the first sample. The largest observed upper bound was 134 ms in the release and 46 ms in the repeat. This is a measurement of availability by the sample time. It cannot exclude a shorter conflict.

<details>
<summary>Measured post-exit checks in milliseconds</summary>

Close is when Playwright's close promise resolved relative to the exit notification. Driver includes process return and proof checks. Delay measures observer start from the notification. Files lists the sample times for the executable, editor and metadata from observer start. Bound includes the delay. The first successful sample cannot identify the exact instant the file became free.

| Visit | Release close | Driver | Delay | Files | Bound | Repeat close | Driver | Delay | Files | Bound |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed | 1 | 24 | 24 | 110 / 110 / 110 | 134 | 1 | 29 | 15 | 31 / 31 / 31 | 46 |
| reopen | 2 | 28 | 8 | 0 / 0 / 0 | 8 | 1 | 29 | 3 | 0 / 0 / 0 | 3 |
| open | 1 | 24 | 4 | 0 / 0 / 0 | 4 | 1 | 35 | 11 | 0 / 0 / 0 | 11 |
| restart | 1 | 26 | 4 | 0 / 0 / 0 | 4 | 1 | 31 | 9 | 0 / 0 / 0 | 9 |
| rollback | 1 | 23 | 2 | 0 / 0 / 0 | 2 | 1 | 26 | 8 | 0 / 0 / 0 | 8 |
| retry | 1 | 26 | 3 | 0 / 0 / 0 | 3 | 2 | 30 | 4 | 16 / 16 / 16 | 20 |
| retry-restart | 1 | 29 | 7 | 0 / 0 / 0 | 7 | 2 | 30 | 8 | 15 / 15 / 15 | 23 |

</details>

## Installation and compatibility

The two rounds cover all six desktop downloads. [Installation receipts](installations-2.21.json) record installation on a clean runner, upgrade from 2.20, a stopped driver after close, restart, rollback with a separate verified profile copy, retry, restart and removal. The test retains an external song, three samples, a changed draft and a checkpoint. It simulates a process interruption. Power loss during a write is outside this test. [Test procedure](../desktop/install_check.md).

| Package | Release | Independent build |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701388356/job/156455442035) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701390842/job/156460539930) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701388356/job/156455442010) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701390842/job/156460539885) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701388356/job/156455442026) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701390842/job/156460539910) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701388356/job/156455442042) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701390842/job/156460539926) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701388356/job/156455441975) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701390842/job/156460539905) |

The [17-editor check](continuity-2.21.json) covers both 1.0 release candidates and versions 2.7 through 2.21. The new editor reopened all 16 prior Project MIDI exports. The fixture retained identical Project MIDI bytes and six sequence exports, 251 attacks and 32 loopback events. Pairwise renders differed by at most one 16-bit sample unit. [Compatibility history](rc-continuity.md).

## Bass and Keys recovery

The new [correction and withdrawal review](../recovery/range_sources.md#review-a-correction-or-withdrawal) keeps the original board pair and the source of each disagreement when someone revises a label. Its private history references the ordered session records and chains each decision to the previous one for that controller. Reusing a source label or evidence reference is rejected. Correcting a label cannot add an independent witness for a read. A withdrawn or corrected report stays visible with unresolved status.

[Tests with fictional records](../recovery/test_label_history.py) exercise corrections, conflicting histories and withdrawals across both controllers. The [research notes](../recovery/research.md) distinguish revision from independent evidence. A digest can check which inputs the review describes. It cannot prove the operator's identity, the physical board revision or the integrity of an editable history. No device access, firmware readout, erase or restore was performed.

## Provenance

The [first build](https://github.com/fantuz/KORG-VOLCA-revival/tree/beee7c8253ae9275e01db1baaa3992f37757f67b) ran the cold-click and cancellation studies. The [distribution commit](https://github.com/fantuz/KORG-VOLCA-revival/commit/fec7e98bceacb4e54eb19140a667368ff25e207d) updated a test that rejected 288 ms, a replay check that expected the 2.20 title, the web workflow and recovery evidence validation. The first distribution jobs stopped at the benchmark assertion. They produced no release and do not enter the two comparisons above. The intermediate web test compared the old worksheet with changed source validators. The [follow-up checks](https://github.com/fantuz/KORG-VOLCA-revival/commit/79b63a1a9f7666f4e051f59374d4cbeed817dfab) use the verified 2.20 HTML for that worksheet and add a rotated test order. All three commits contain the identical editor. The release uses the second commit.

[Distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/fec7e98bceacb4e54eb19140a667368ff25e207d) · [Release](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.21.0) · [Checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.21.0/SHA256SUMS.txt)

| File | SHA-256 |
| --- | --- |
| Studio HTML | `ef629e9152e8816180ef1fa791804604acbeb5a7e9beedb681b63cc015282ad6` |
| Portable ZIP | `8e2df6dfe3381625528dad2f4aac8137873fff7b71c8a3993c6447078fde512b` |
| Intel disk image | `0025463efe5c16f8aa7477512cc1054693c35f60863a65232e5e4a28e4a0569a` |

The desktop builds lack publisher signatures. Mac bundles use ad hoc signatures and have no notarization. [Distribution and upgrade instructions](distribution.md).

[Release build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701388356) · [Independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701390842) · [Web compatibility](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50702697889) · [Cold starts](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50700626916) · [Mac restarts](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50700624221) · [Intel pairing](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701393056) · [Recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50701388822) · [Intel applications](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50702651541)

## Remaining checks

The [2.22 priorities](../ROADMAP.md) include testing shorter retry waits, checking how long a healthy clock stays on time, isolating the Apple silicon cold-start delay and replaying Intel misses at the start and during the song. Repeat the [physical Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.21/intel.html) and check external MIDI and audio independently before relying on these numbers for a live set. Keep the original project, profile and an independent backup when upgrading.
