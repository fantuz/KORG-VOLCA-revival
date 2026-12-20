# Studio 2.20 measurements

[Play Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Interactive guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/) · [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/intel.html) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.20.0) · [Reproduce the tests](../DEVELOPMENT.md#studio-220-checks)

Studio can now recover the beat after a brief mid-song stall during local Live playback. Two replays kept 160/160 markers each and brought the final offset below 0.01 ms. The late events remain in the recording. Other tests distinguish a slow device clock, a missed scheduling deadline and the loss of timing evidence when a recording begins on an active frame.

All timing runs use software audio, synthetic patterns and either a local Windows PC or GitHub-hosted machines. These numbers exclude speaker and physical MIDI latency. A detected attack, a voice meeting its deadline, a recording aligned to its reference and a clock running at the expected speed describe four different things.

## Recovering the beat

After a single [eligible Live restart](phase-recovery.md), Studio shortens upcoming step intervals by a small amount. At 120 BPM a normal 125 ms step can shorten by 1.5625 ms, a 1.25% change. Studio stops correcting when the schedule rejoins the intended beat. It never skips steps or rewrites the saved tempo map. It leaves external clock, MIDI notes and Overdub alone. A second interruption during correction cancels the remaining adjustment. This can correct a schedule shift while the device clock is running. It cannot make a slow audio device run faster.

[Four local renders](phase-2.20.json) used the [2.19 observations](results-2.19.md#continuous-rehearsals) to inject one interruption. The Apple silicon recording identified step 373. The Intel recording identified only a four-bar interval. The Intel example uses its first step and a modeled delay. A [separate scheduler check](test_phase.cjs) exercised all 56 possible positions in that block.

| Case | Final offset in 2.19 | Final offset in 2.20 | Rejoined at step | Peak in 2.20 |
| --- | --- | --- | --- | --- |
| Apple silicon replay, 48 kHz | +98.325 ms | −0.008 ms | 428 | 123.670 ms |
| Intel model, 44.1 kHz | +105.691 ms | −0.001 ms | 340 | 105.442 ms |

These measurements show what changed **after** a stall. A player can still hear the initial delay. The two controlled replays do not establish its frequency on a particular computer.

### What happened at step 172?

A new Intel desktop run supplied a [specific restart](#continuous-rehearsals) at step 172, after a 315.7 ms gap. The [paired replay](step172-2.20.json) applied the observed 78.817 ms delay to the same marker score in each editor. This isolates the scheduler. It excludes the construction cost of the six late musical voices. Both renders preserved 160 attacks.

| Marker test at 44.1 kHz | 2.19 | 2.20 |
| --- | --- | --- |
| Last marker shift measured from the first | +90.952 ms | +0.135 ms |
| Final schedule shift | +90.817 ms | 0 ms |
| Step back on the original schedule | Never | 224 |
| Peak in bars 13–16 | 90.862 ms | 86.440 ms |

Most markers follow this early interruption. Subtracting a single median for the whole recording makes the final 2.19 marker look close to its reference even though the song stayed late. The first-to-last interval exposes the difference. In the actual 2.20 desktop take, the affected four-bar block peaked at 86.621 ms and the next at 0.295 ms.

## Scene changes

[Ten offline trials](scenes-2.20.json) changed the target several times and switched from chained to manual playback. Studio now retains the tempo, meter and position of a committed bar through repeated pauses. The [browser test](test_scene_transition220_ui.cjs) compares a rendered master recording with timestamped simulated MIDI notes and clock pulses. The master path includes the compressor and instrument attack, so timing is compared after measuring that fixed lead.

| Request | 2.19 | 2.20 |
| --- | --- | --- |
| Two pauses before a 3/16 bar with a tempo change | G at 675 ms, one note missing | G at 800 ms, three notes before it |
| Two short committed bars | G at 425 ms | G at 650 ms |
| Pause after a downbeat and before the next screen refresh | B could repeat | The next bar follows B |

Times are relative to these test arrangements. Check [the target bar](edit-feedback.md) in the editor. No physical MIDI interface participated.

## Opening notes

Studio shows the first, last and minimum voice setup margins in **MIDI → Timing**. A negative margin means construction finished late. The [recording test](test_onset220_ui.cjs) checks the WAV link and label for eight inputs, including silence, an active first frame, 127 and 128 quiet frames, an unavailable clock, interruption, recording during playback and MIDI Follow. In the last two cases monitoring is off. A review caught an incorrect silence label before release. Both modes now leave the reading blank. A short lead-in means the attack cannot be confirmed. The audio is retained. These readings concern the start of a recording, including intentional rests.

The [sparse comparison](sparse-probe-2.20.json) preserved six attacks in each of 14 cases across both versions. The [transport controls](opening-restart-2.20.json) check Stop, Pause, repeated notes, paired voices, scenes, Overdub and simulated MIDI. The narrowly scoped [2.19 protection](sparse-opening.md) remains intact.

### Cold and warm Live starts

These trials time a Play click to the first above-threshold sample on a fresh page with twelve opening voices. Cold uses a new audio context. Silent uses an already running clock. Preview requires a verified sounding note that finished before Play. The disabled condition skips voice preparation only in the 2.20 test harness. It is absent from the product controls.

Count only clicks with at least 128 quiet frames and an onset at or after arming. The observer now counts frames actually received by the worklet, including empty quanta, independently of changes in its audio-clock position. The same observer runs on both editions. The p95 uses nearest rank. The minimum is the least remaining construction time of any opening voice. Late counts in this table use the witnessed subset.

All [140 Windows trials](windows-starts-2.20.json) qualified with zero late voices. Cold medians were close. The fastest median was in the disabled control. Earlier runs of these tests sometimes shared the computer with other checks, so small differences are inconclusive.

| Host | Launch | Studio | Observed | Median ms | p95 ms | Max ms | Min margin ms | Late chords | Late voices |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Windows | cold | 2.19 | 20/20 | 150.09 | 224.242 | 244.442 | 33.333 | 0 | 0 |
| Windows | cold | 2.20 | 20/20 | 149.04 | 202.742 | 211.542 | 33.333 | 0 | 0 |
| Windows | cold | 2.20 disabled | 20/20 | 142.09 | 165.642 | 179.242 | 22.667 | 0 | 0 |
| Windows | silent | 2.19 | 20/20 | 31.19 | 31.642 | 31.742 | 13.333 | 0 | 0 |
| Windows | silent | 2.20 | 20/20 | 31.14 | 31.542 | 31.542 | 13.333 | 0 | 0 |
| Windows | preview | 2.19 | 20/20 | 31.19 | 31.342 | 32.142 | 13.333 | 0 | 0 |
| Windows | preview | 2.20 | 20/20 | 31.24 | 31.742 | 31.942 | 13.333 | 0 | 0 |

All 420 Mac attempts qualified and no opening voice was late. Across hosts the cold median moved from 181.98 to 180.43 ms and the cold p95 from 311.34 to 245.22 ms. The Intel cold median fell from 187.37 to 179.42 ms. The macOS 26 cold p95 rose from 213.04 to 227.74 ms on Apple silicon. With 20 attempts per host and condition, these differences are observations from this run.

[Mac trials](starts-2.20.json) use 20 attempts per condition per host. The rows labeled All pool the three Mac hosts only.

| Host | Launch | Studio | Observed | Median ms | p95 ms | Max ms | Min margin ms | Late chords | Late voices |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 15 | cold | 2.19 | 20/20 | 186.34 | 380.042 | 409.042 | 33.333 | 0 | 0 |
| Apple silicon 15 | cold | 2.20 | 20/20 | 186.64 | 219.142 | 323.742 | 38.667 | 0 | 0 |
| Apple silicon 15 | cold | 2.20 disabled | 20/20 | 186.64 | 207.842 | 380.942 | 28 | 0 | 0 |
| Apple silicon 15 | silent | 2.19 | 20/20 | 30.64 | 31.142 | 31.442 | 18.667 | 0 | 0 |
| Apple silicon 15 | silent | 2.20 | 20/20 | 30.64 | 31.042 | 31.742 | 18.667 | 0 | 0 |
| Apple silicon 15 | preview | 2.19 | 20/20 | 30.64 | 31.1 | 31.242 | 18.667 | 0 | 0 |
| Apple silicon 15 | preview | 2.20 | 20/20 | 30.64 | 31.042 | 32.342 | 18.667 | 0 | 0 |
| Apple silicon 26 | cold | 2.19 | 20/20 | 180.79 | 213.042 | 414.442 | 38.667 | 0 | 0 |
| Apple silicon 26 | cold | 2.20 | 20/20 | 179.84 | 227.742 | 260.942 | 38.667 | 0 | 0 |
| Apple silicon 26 | cold | 2.20 disabled | 20/20 | 196.49 | 214.942 | 397.542 | 33.333 | 0 | 0 |
| Apple silicon 26 | silent | 2.19 | 20/20 | 30.89 | 31.542 | 37.142 | 18.667 | 0 | 0 |
| Apple silicon 26 | silent | 2.20 | 20/20 | 30.74 | 31.842 | 31.842 | 13.333 | 0 | 0 |
| Apple silicon 26 | preview | 2.19 | 20/20 | 30.74 | 31.642 | 31.742 | 18.667 | 0 | 0 |
| Apple silicon 26 | preview | 2.20 | 20/20 | 30.69 | 31.442 | 31.542 | 18.667 | 0 | 0 |
| Intel 15 | cold | 2.19 | 20/20 | 187.37 | 268.823 | 290.923 | 32.39 | 0 | 0 |
| Intel 15 | cold | 2.20 | 20/20 | 179.42 | 245.223 | 263.223 | 32.39 | 0 | 0 |
| Intel 15 | cold | 2.20 disabled | 20/20 | 179.67 | 239.423 | 277.723 | 26.585 | 0 | 0 |
| Intel 15 | silent | 2.19 | 20/20 | 31.07 | 31.523 | 31.523 | 18.195 | 0 | 0 |
| Intel 15 | silent | 2.20 | 20/20 | 31.02 | 31.523 | 31.523 | 15.293 | 0 | 0 |
| Intel 15 | preview | 2.19 | 20/20 | 30.92 | 31.323 | 31.423 | 18.195 | 0 | 0 |
| Intel 15 | preview | 2.20 | 20/20 | 30.97 | 31.223 | 31.323 | 18.195 | 0 | 0 |
| All | cold | 2.19 | 60/60 | 181.98 | 311.342 | 414.442 | 32.39 | 0 | 0 |
| All | cold | 2.20 | 60/60 | 180.43 | 245.223 | 323.742 | 32.39 | 0 | 0 |
| All | cold | 2.20 disabled | 60/60 | 193.08 | 239.423 | 397.542 | 26.585 | 0 | 0 |
| All | silent | 2.19 | 60/60 | 30.82 | 31.523 | 37.142 | 18.195 | 0 | 0 |
| All | silent | 2.20 | 60/60 | 30.82 | 31.523 | 31.842 | 13.333 | 0 | 0 |
| All | preview | 2.19 | 60/60 | 30.78 | 31.542 | 31.742 | 18.195 | 0 | 0 |
| All | preview | 2.20 | 60/60 | 30.74 | 31.323 | 32.342 | 18.195 | 0 | 0 |

In the 240 trials using the 2.20 shipping settings across Windows and Mac, the last voice had less time left than the first on 70 clicks. The largest difference was 10.667 ms on Windows and 5.805 ms on Mac. The smallest last-voice margin was still positive at 13.333 ms. A first-voice measurement alone would miss that loss of time.

## Clock recovery after cancellation

[The direct and restart study](clock-restarts-2.20.json) compares unbroken playback with a new attempt immediately after cancellation on each host. Each run starts with its own browser. The two scores use reference notes alone or the full mix. Closing the old context and releasing the recorder remain required. No cooldown or timeout extension was added.

[Clock progress](long-rehearsal.md) is sampled after each four-bar block and at interruption. First and back are the bars after which accumulated delay first exceeded 125 ms and most recently returned to that tolerance. A partial block identifies only its starting bar. The peak and last lag compare elapsed time with audio progress. A negative value means audio ran ahead. Gap measures closure of the canceled context to the next context request. A dash means missing or inapplicable evidence.

All 12 uninterrupted trials finished. On Apple silicon 15, all four immediate restarts timed out. On Apple silicon 26, two timed out and the other two needed 105.23 and 140.21 seconds to play one minute. Both versions had three timeouts in six restarts. The old context had already closed in every case. The Intel host completed all eight trials. The 2.19 uninterrupted dense mix on Intel still registered seven late voices.

One 2.20 direct take on Apple silicon 15 crossed the 125 ms threshold at bar 24 and returned by bar 28 but was behind again at the end. These crossings help locate a problem even when all 160 attacks matched. They do not prove what changed in the host audio system.

### Does waiting after cancel help?

A [separate experiment](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50689555041) used only the dense 2.20 rehearsal and reversed trial order across the two Apple silicon hosts. Wait is the requested delay, Gap is the actual interval between contexts. All four delayed attempts finished, as did three of four immediate attempts. One immediate restart on macOS 26 reached just 53.26 audio seconds before timeout. Both immediate runs on macOS 15 finished here, despite four earlier timeouts on that image. The follow-up used fresh runners. Four trials per condition cannot isolate a reliable benefit, so Studio adds no delay to playback. [All eight records](clock-pauses-2.20.json).

| Mac | Wait ms | Gap ms | Elapsed s | Audio s | First | Back | Peak lag ms | Last lag ms | Attacks | Late | Restarts | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ARM 15 | 0 | 73.0 | 60.68 | 60.13 | 8 | — | 555.9 | 555.9 | 160 | 0 | 0 | ok |
| ARM 15 | 1500 | 1541.7 | 61.33 | 60.13 | 4 | — | 1201.0 | 1200.4 | 160 | 0 | 0 | ok |
| ARM 15 | 1500 | 1564.7 | 60.67 | 60.13 | 4 | — | 541.3 | 541.3 | 160 | 0 | 0 | ok |
| ARM 15 | 0 | 75.0 | 60.56 | 60.13 | 24 | — | 438.9 | 437.6 | 160 | 0 | 0 | ok |
| ARM 26 | 1500 | 1570.6 | 60.13 | 60.13 | — | — | 2.3 | 0.9 | 160 | 0 | 0 | ok |
| ARM 26 | 0 | 52.1 | 60.13 | 60.13 | — | — | 4.5 | 4.3 | 160 | 0 | 0 | ok |
| ARM 26 | 0 | 37.2 | 149.93 | 53.26 | 20 | — | 96671.3 | 96671.3 | — | — | — | timeout |
| ARM 26 | 1500 | 1568.1 | 60.12 | 60.13 | — | — | 2.8 | -1.2 | 160 | 0 | 0 | ok |

<details>
<summary>All 24 direct and restart tests</summary>

| Mac | Studio | Score | Mode | Gap ms | Elapsed s | Audio s | First | Back | Peak lag ms | Last lag ms | Attacks | Late | Restarts | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ARM 26 | 2.19 | dense | direct | — | 60.14 | 60.13 | — | — | 9.2 | 4.4 | 160 | 0 | 0 | ok |
| ARM 26 | 2.19 | dense | restart | 52.3 | 149.87 | 39.82 | 8 | — | 110046.7 | 110046.7 | — | — | — | timeout |
| ARM 26 | 2.20 | dense | restart | 56.7 | 140.21 | 60.13 | 8 | — | 80080.8 | 80080.8 | 160 | 0 | 0 | ok |
| ARM 26 | 2.20 | dense | direct | — | 60.63 | 60.13 | 16 | — | 494.3 | 494.3 | 160 | 0 | 0 | ok |
| ARM 26 | 2.20 | reference | direct | — | 61.18 | 60.12 | 8 | — | 1067.1 | 1067.1 | 160 | 0 | 0 | ok |
| ARM 26 | 2.20 | reference | restart | 46.4 | 149.77 | 56.78 | 20 | — | 92987.9 | 92987.9 | — | — | — | timeout |
| ARM 26 | 2.19 | reference | restart | 52.5 | 105.23 | 60.12 | 8 | — | 45109.5 | 45109.5 | 160 | 0 | 0 | ok |
| ARM 26 | 2.19 | reference | direct | — | 60.31 | 60.14 | 28 | — | 163.4 | 163.4 | 160 | 0 | 0 | ok |
| Intel 15 | 2.19 | reference | direct | — | 60.53 | 60.10 | 4 | — | 425.6 | 425.6 | 160 | 0 | 0 | ok |
| Intel 15 | 2.19 | reference | restart | 111.0 | 60.18 | 60.12 | — | — | 62.8 | 58.1 | 160 | 0 | 0 | ok |
| Intel 15 | 2.20 | reference | restart | 127.7 | 60.10 | 60.10 | — | — | 2.4 | -3.2 | 160 | 0 | 0 | ok |
| Intel 15 | 2.20 | reference | direct | — | 60.15 | 60.12 | — | — | 25.9 | 25.9 | 160 | 0 | 0 | ok |
| Intel 15 | 2.20 | dense | direct | — | 60.13 | 60.13 | — | — | 0.9 | -1.8 | 160 | 0 | 0 | ok |
| Intel 15 | 2.20 | dense | restart | 107.6 | 60.16 | 60.13 | — | — | 25.9 | 25.9 | 160 | 0 | 0 | ok |
| Intel 15 | 2.19 | dense | restart | 231.0 | 60.47 | 60.13 | 16 | — | 339.5 | 338.2 | 160 | 0 | 0 | ok |
| Intel 15 | 2.19 | dense | direct | — | 60.43 | 60.13 | 24 | — | 301.6 | 301.6 | 160 | 7 | 0 | ok |
| ARM 15 | 2.19 | reference | direct | — | 60.23 | 60.12 | — | — | 111.9 | 111.9 | 160 | 0 | 0 | ok |
| ARM 15 | 2.19 | reference | restart | 50.8 | 149.85 | 49.07 | 4 | — | 100774.7 | 100774.7 | — | — | — | timeout |
| ARM 15 | 2.20 | reference | restart | 48.5 | 149.85 | 33.48 | 4 | — | 116371.7 | 116371.7 | — | — | — | timeout |
| ARM 15 | 2.20 | reference | direct | — | 60.23 | 60.11 | — | — | 121.9 | 121.9 | 160 | 0 | 0 | ok |
| ARM 15 | 2.20 | dense | direct | — | 60.27 | 60.13 | 24 | 28 | 134.8 | 134.8 | 160 | 0 | 0 | ok |
| ARM 15 | 2.20 | dense | restart | 36.9 | 149.80 | 35.66 | 8 | — | 114137.0 | 114137.0 | — | — | — | timeout |
| ARM 15 | 2.19 | dense | restart | 57.7 | 149.93 | 38.38 | 8 | — | 111544.9 | 111544.9 | — | — | — | timeout |
| ARM 15 | 2.19 | dense | direct | — | 62.13 | 60.13 | 4 | — | 2004.2 | 2002.1 | 160 | 0 | 0 | ok |

</details>

## Mac window comparison

[The browser study](mac-browser-2.20.json) compares the Chromium headless shell with a visible window on each host. Each percentage is the ratio of audio time to elapsed time over eight bars. Only completed windows have a rate.

All 12 tests reached the end. The 2.20 window on Apple silicon 15 recorded 160 attacks against 160 expected and no late voices, yet the comparison could not align the sequence. It remains **incomplete**. The Intel shell went from four late voices in 2.19 to zero here. The 2.20 Apple silicon 26 shell slowed to 92.5% in bars 25–32. One trial per configuration cannot establish a preferred launch mode.

| Host | Launch | Studio | Bars 1–8 | 9–16 | 17–24 | 25–32 | Elapsed s | Attacks | Late voices | Restarts | Gap ms | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 15 | shell | 2.19 | 100.0% | 100.0% | 100.0% | 100.0% | 60.15 | 160 | 0 | 0 | 57.7 | ok |
| Apple silicon 15 | shell | 2.20 | 100.0% | 100.0% | 98.3% | 100.0% | 60.40 | 160 | 0 | 0 | 60.8 | ok |
| Apple silicon 15 | window | 2.20 | 99.2% | 99.9% | 100.0% | 100.0% | 60.26 | 160 | 0 | 0 | 59 | incomplete |
| Apple silicon 15 | window | 2.19 | 98.5% | 98.2% | 99.4% | 100.0% | 60.73 | 160 | 0 | 0 | 61.9 | ok |
| Apple silicon 26 | window | 2.19 | 100.0% | 100.0% | 99.4% | 100.0% | 60.22 | 160 | 0 | 0 | 94 | ok |
| Apple silicon 26 | window | 2.20 | 99.2% | 98.5% | 98.5% | 97.8% | 61.05 | 160 | 0 | 0 | 154.4 | ok |
| Apple silicon 26 | shell | 2.20 | 99.3% | 99.8% | 95.4% | 92.5% | 62.21 | 160 | 0 | 0 | 75.8 | ok |
| Apple silicon 26 | shell | 2.19 | 94.6% | 97.6% | 97.9% | 98.1% | 61.96 | 160 | 0 | 0 | 86.7 | ok |
| Intel 15 | window | 2.19 | 99.4% | 100.0% | 100.0% | 100.0% | 60.23 | 160 | 0 | 0 | 123.4 | ok |
| Intel 15 | window | 2.20 | 100.0% | 99.9% | 99.4% | 100.0% | 60.23 | 160 | 0 | 0 | 99.1 | ok |
| Intel 15 | shell | 2.20 | 99.8% | 99.8% | 99.2% | 98.6% | 60.52 | 160 | 0 | 0 | 105.1 | ok |
| Intel 15 | shell | 2.19 | 99.5% | 95.7% | 94.0% | 96.8% | 62.33 | 160 | 4 | 0 | 635.5 | ok |

## Intel timing

[Matched Chromium trials](intel-probes-2.20.json) alternate Studio 2.19 and 2.20 on one Intel macOS 15 host. The benchmark pairs Balanced with either Live or Stage. An aligned attack does not guarantee the voice was ready on time. Peak is the largest absolute residual among aligned takes. Gap measures time between scheduler callbacks.

| Engine | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Intel Chromium | 2.19 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 93.9 |
| Intel Chromium | 2.20 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 99.2 |

Both editions aligned all 16 takes. Neither lost an attack or scheduled a late voice. The largest callback gap rose from 93.9 to 99.2 ms. All eight delayed opening controls kept all six attacks and had zero late voices. Cold Live Play was quicker in this small sample, while the median for the two cold Live Record clicks rose from 145.2 to 256.2 ms. The shorter Play times do not establish an overall latency improvement.

The cells below show **count / median ms / maximum ms** from a real button click in a muted browser to the first above-threshold sample. Two Live and four Balanced attempts per condition per edition are too few to characterize the distribution.

| Mode · control · clock · score | 2.19 | 2.20 |
| --- | --- | --- |
| live · Play · cold · sparse | 2 / 262.7 / 298.8 | 2 / 191.3 / 218.0 |
| live · Play · cold · dense | 2 / 192.4 / 213.3 | 2 / 166.9 / 221.2 |
| live · Play · warm · sparse | 2 / 31.3 / 31.4 | 2 / 31.4 / 31.4 |
| live · Play · warm · dense | 2 / 31.0 / 31.0 | 2 / 31.0 / 31.0 |
| live · Record · cold · dense | 2 / 145.2 / 159.5 | 2 / 256.2 / 327.3 |
| balanced · Play · cold · sparse | 4 / 458.2 / 614.9 | 4 / 500.6 / 558.2 |
| balanced · Play · cold · dense | 4 / 526.3 / 612.5 | 4 / 521.4 / 651.5 |
| balanced · Play · warm · sparse | 4 / 42.6 / 42.8 | 4 / 42.5 / 43.1 |
| balanced · Play · warm · dense | 4 / 135.1 / 135.4 | 4 / 135.1 / 135.2 |
| balanced · Record · cold · dense | 4 / 557.1 / 632.9 | 4 / 531.3 / 652.6 |

### Matched desktop applications

The [two pinned disk images](intel-apps-2.20.json) ran on one Intel Mac, followed by the browser editors on that host. Every desktop row includes ten short Live takes and one continuous minute. Each Chromium row includes two short sustained Live takes and a minute. The different short workloads should be compared within each engine. First margin is the lowest among the short sustained openings.

The desktop versions each aligned 30/30 short Live takes with three late voices. All ten continuous runs retained 160 attacks each. In one 2.19 desktop minute, five ordinary voices were late at step 242. In the last 2.20 desktop minute a 262.2 ms callback gap coincided with four late voices at step 415, including a marker. The peak there was 21.519 ms versus 0.295 ms in the 2.19 minutes. There was no restart, so the recovery rule did not engage. All four browser minutes stayed within 0.295 ms and had zero late voices. These small samples do not establish that either platform is consistently faster.

| Engine | Version | Short aligned | Short late | Short peak ms | First margin ms | Elapsed s | Attacks | Late | Restarts | Peak ms | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop | 2.19.0 | 10/10 | 0 | 0.295 | 44 | 60.27 | 160 | 5 | 0 | 0.295 | ok |
| Desktop | 2.20.0 | 10/10 | 3 | 0.295 | 38.195 | 60.24 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.20.0 | 10/10 | 0 | 0.295 | 41.098 | 60.23 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.19.0 | 10/10 | 3 | 0.295 | 38.195 | 60.13 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.19.0 | 10/10 | 0 | 0.295 | 41.098 | 60.15 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.20.0 | 10/10 | 0 | 0.295 | 44 | 61.27 | 160 | 4 | 0 | 21.519 | ok |
| Chromium | 2.20.0 | 2/2 | 0 | 0.295 | 44 | 60.40 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.19.0 | 2/2 | 0 | 0.295 | 44 | 60.18 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.19.0 | 2/2 | 0 | 0.295 | 44 | 60.29 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.20.0 | 2/2 | 0 | 0.295 | 44 | 60.81 | 160 | 0 | 0 | 0.295 | ok |

An [earlier Intel comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50688630449) used the first 2.20 build before the recording label fix. [Those results](intel-checkpoint-2.20.json) cover 60 short Live desktop takes, eight short browser takes and ten minutes on another host. All 68 short takes aligned. Three voices were late in the final 2.20 browser pair. All ten full minutes retained 160 markers with zero late voices and no restarts. These measurements are separate from the final disk images above.

## Scheduling stalls

[32 deterministic trials](intel-stalls-2.20.json) repeat four previous incidents with and without an earlier setup warning and a wake delay. These are controls for the work already covered by the queue. Gradually returning to the original beat after an interruption does not create more time to prepare a note whose deadline has passed.

At step 110, three voices were late on each edition even with the modeled advance warning. In the real-time injection below a single long wake or two shorter ones expanded the preparation window to 400 ms. None of those 12 runs missed a roll voice. Without warning the window stayed at 208 ms. Two roll voices were late in each of four runs on both versions, even though all 20 markers remained present. The synthetic warnings are test inputs and cannot predict the next actual stall.

<details>
<summary>Injected slow roll on Windows and Intel Mac</summary>

[Real-time injection data](stalls-2.20.json) cover a single wake delay, two smaller delays and no warning before two artificially slow voice setups. Negative margins indicate a missed deadline. Each recording includes 20 reference attacks.

| Host | Studio | Scenario | Warnings ms | Window ms | Entry ms | Min margin ms | Late on roll | Late in take | Restarts | Attacks | Capture |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Windows | 2.19 | single | 220 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.20 | single | 216.6 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.20 | single | 217.3 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.19 | single | 216.3 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.19 | single | 226.5 | 400 | 383.354 | 168.569 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.20 | single | 222.6 | 400 | 394.964 | 180.179 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.20 | single | 223.3 | 400 | 389.159 | 174.374 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.19 | single | 220.9 | 400 | 374.646 | 159.862 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.19 | pair | 105.1 + 101.8 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.20 | pair | 104.3 + 101.8 | 400 | 397.667 | 181.667 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.19 | pair | 110.8 + 102 | 400 | 394.964 | 180.179 | 0 | 0 | 0 | 20 | ok |
| Intel | 2.20 | pair | 105.3 + 101.7 | 400 | 383.354 | 168.569 | 0 | 0 | 0 | 20 | ok |
| Windows | 2.19 | none | — | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Windows | 2.20 | none | — | 208 | 197.667 | -18.333 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.19 | none | — | 208 | 197.594 | -17.19 | 2 | 2 | 0 | 20 | ok |
| Intel | 2.20 | none | — | 208 | 197.594 | -17.19 | 2 | 2 | 0 | 20 | ok |

</details>

## Hosted short takes

[Release comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/Hosted-2.19-vs-2.20.json) · [Independent comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/Repeat-2.19-vs-2.20.json)

Each comparison contains 96 matched records per edition. Each record covers two modes. The two build rounds together provide 384 short takes for each version. The 2.19 records are archived runs, with a matching platform, mode order and workload. The computers and their load can differ. Rows by mode overlap rows by engine.

All 384 short takes on the corrected build aligned and retained 3,200 attacks. One dense Intel Chromium Live take in the [independent round](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690347373/job/156415954421) had six late voices. Its first voice had 44 ms left, the smallest margin in the take was −43.664 ms and the peak marker error was 46.429 ms. The archived set had zero late voices and peaked at 0.295 ms. This is a worse observed worst case. Different runner loads rule out attributing it to the version alone. The matched Intel results above and the elevated peak here both matter.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2.19 | all | 384/384 | 384 | 3200/3200 | 0/72672 | 0 | 0.295 | 122.7 |
| 2.19 | electron | 228/228 | 228 | 1872/1872 | 0/41952 | 0 | 0.295 | 117 |
| 2.19 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 122.7 |
| 2.19 | live | 152/152 | 152 | 1360/1360 | 0/29416 | 0 | 0.295 | 117 |
| 2.19 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.295 | 122.7 |
| 2.19 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 107.9 |
| 2.20 | all | 384/384 | 384 | 3200/3200 | 6/72672 | 0 | 46.429 | 316.6 |
| 2.20 | electron | 228/228 | 228 | 1872/1872 | 0/41952 | 0 | 0.295 | 201.5 |
| 2.20 | chromium | 156/156 | 156 | 1328/1328 | 6/30720 | 0 | 46.429 | 316.6 |
| 2.20 | live | 152/152 | 152 | 1360/1360 | 6/29416 | 0 | 46.429 | 201.5 |
| 2.20 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.291 | 316.6 |
| 2.20 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 93.6 |

## Continuous rehearsals

[Raw results](rehearsals-2.20.json) · [Local Live report](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/Rehearsal-2.20.json)

Each uninterrupted minute uses 448 steps and 160 markers. The full mix schedules 5,504 voices. Probes-only plays just the reference markers. Focus counts four-bar blocks marked focused. Frame jumps and timing alignment are recorded separately. The first pair is local, followed by the release build in Balanced and the independent build in Live.

All 18 listed runs completed and retained all 2,880 markers. These are the two local and 16 accepted build records. The interrupted attempts below count separately.

- On Intel Electron in Live a 315.7 ms callback gap coincided with a restart at step 172. Six ordinary voices missed their deadlines by 2.512–31.537 ms. The marker error peaked at 86.621 ms in bars 13–16. The next block peaked at 0.295 ms and every later block stayed at or below that level. This is a hosted example of recovery within the song.
- Intel Chromium Live had three ordinary voices 4.26 ms late at step 2 and no restart. The reference markers still aligned within 0.295 ms.
- In the Apple silicon Balanced probes-only run, the restart was in bars 13–16. Residuals are measured against one offset for the entire take, so earlier blocks can show large errors too. Peak error was 93.232 ms in the first block and 93.137 ms in the last. The Live recovery rule does not cover Balanced.

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Recorder jumps | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Local Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 37.4 | 259 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 51.3 | 179 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 37.5 | 209 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 36.1 | 80 | ok |
| Apple silicon | balanced | 60.74 | 60.21 | 99.1% | 8 | 160 | 0 | 0 | 0.285 | 147 | 352 | ok |
| Apple silicon Electron | balanced | 60.97 | 60.21 | 98.8% | 0 | 160 | 0 | 0 | 0.285 | 124.9 | 330 | ok |
| Apple silicon probes only | balanced | 60.43 | 60.32 | 99.8% | 8 | 160 | 0 | 1 | 93.232 | 322.4 | 54 | ok |
| Intel Mac | balanced | 60.4 | 60.22 | 99.7% | 8 | 160 | 0 | 0 | 0.295 | 114.2 | 373 | ok |
| Intel Mac Electron | balanced | 60.8 | 60.22 | 99.0% | 0 | 160 | 0 | 0 | 0.295 | 226.9 | 411 | ok |
| Intel Mac probes only | balanced | 60.51 | 60.16 | 99.4% | 8 | 160 | 0 | 0 | 0.249 | 168.2 | 36 | ok |
| Ubuntu x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 26.7 | 105 | ok |
| Windows x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 21.8 | 147 | ok |
| Apple silicon | live | 60.84 | 60.13 | 98.8% | 8 | 160 | 0 | 0 | 0.285 | 73.5 | 250 | ok |
| Apple silicon Electron | live | 60.57 | 60.13 | 99.3% | 0 | 160 | 0 | 0 | 0.285 | 47.9 | 237 | ok |
| Apple silicon probes only | live | 60.11 | 60.11 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 95.2 | 76 | ok |
| Intel Mac | live | 60.24 | 60.14 | 99.8% | 8 | 160 | 3 | 0 | 0.295 | 73.2 | 352 | ok |
| Intel Mac Electron | live | 60.98 | 60.13 | 98.6% | 0 | 160 | 6 | 1 | 86.621 | 315.7 | 342 | ok |
| Intel Mac probes only | live | 60.14 | 60.12 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 77.8 | 49 | ok |

<details>
<summary>Mac clock rates in eight-bar windows</summary>

The slowest interval is a four-bar block. Frame difference is WAV frames minus recorder frames.

| Host | Mode | Bars 1–8 | 9–16 | 17–24 | 25–32 | Slowest bars | Speed | Gap ms | Frame difference |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon | balanced | 96.6% | 100.0% | 100.0% | 100.0% | 5–8 | 96.2% | 132.2 | 0 |
| Apple silicon Electron | balanced | 97.0% | 100.0% | 99.7% | 98.4% | 29–32 | 96.8% | 88.4 | 0 |
| Apple silicon probes only | balanced | 99.9% | 99.7% | 99.7% | 99.9% | 9–12 | 99.4% | 92.3 | 0 |
| Intel Mac | balanced | 99.6% | 100.0% | 99.9% | 99.3% | 25–28 | 99.0% | 93 | 0 |
| Intel Mac Electron | balanced | 99.6% | 99.1% | 98.3% | 99.2% | 17–20 | 98.1% | 186.1 | 0 |
| Intel Mac probes only | balanced | 98.3% | 99.7% | 99.8% | 100.0% | 1–4 | 96.7% | 168.2 | 0 |
| Apple silicon | live | 98.3% | 97.1% | 100.0% | 100.0% | 9–12 | 95.3% | 62.6 | 0 |
| Apple silicon Electron | live | 97.2% | 100.0% | 100.0% | 100.0% | 1–4 | 96.8% | 47.9 | 0 |
| Apple silicon probes only | live | 100.0% | 100.0% | 100.0% | 100.0% | 25–28 | 100.0% | 75.8 | 0 |
| Intel Mac | live | 99.3% | 100.0% | 100.0% | 100.0% | 1–4 | 99.0% | 63.1 | 0 |
| Intel Mac Electron | live | 99.6% | 96.7% | 99.0% | 99.1% | 13–16 | 95.5% | 315.7 | 0 |
| Intel Mac probes only | live | 100.0% | 100.0% | 100.0% | 99.9% | 25–28 | 99.8% | 65.9 | 0 |

</details>

### Interrupted Mac attempts

[Raw job records](incomplete-rehearsals-2.20.json) · [Compare clock progress](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/#probes)

All three browser attempts below reached the original 150-second limit on hosted macOS 26. A partial report establishes elapsed and audio time only. It cannot confirm any attack count. The table pairs each attempt with the separately completed Electron minute on the same runner.

| Build and trial | Elapsed s | Audio s | Clock speed | Longest scheduler gap ms | Desktop elapsed s |
| --- | --- | --- | --- | --- | --- |
| [Initial · Live · full score](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/Partial-macOS-26-1.json) · [job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50687668687/job/156407399665) | 149.84 | 35.59 | 23.76% | 83.5 | 61.48 |
| [Initial · Live · probes](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/Partial-macOS-26-2.json) · [job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50687668687/job/156415051876) | 149.80 | 37.26 | 24.88% | 411.4 | 60.57 |
| [Corrected · Balanced · full score](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/Partial-macOS-26-3.json) · [job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690344799/job/156415946803) | 149.64 | 32.18 | 21.50% | 176.8 | 63.34 |

The first runner also took 129.93 seconds to play a [completed probes-only minute](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.20/Reference-macOS-26-1.json). On a new runner the probes-only trial itself timed out. The corrected Balanced job passed on a fresh runner under the same limit. No failed trace was included in the successful recording totals. The correction affects a label and gives no basis to expect a faster device clock.

## Windows file locks

[Windows preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50687051448/job/156405438651) · [22 recorded controls](lock-controls-2.20.json) · [Earlier lock](results-2.19.md#a-conflict-during-real-package-rollback)

Setup now holds each earlier read handle while checking the next file. In the disposable fixture, a second reader could not reclaim the executable or the editor while metadata remained locked. The install refused with exit 7. All three roles were available after release, and the originals were intact. This narrows the opportunity for a new conflict during inspection. The handles are released before installation and no reservation lasts through all writes.

The portable upgrade rehearsal now inspects the three file roles before retiring a folder. In the controlled replay the two-second check remained failed. The first reader was scheduled to release at 4,250 ms. The observer still saw a conflict then and first saw availability at 4,500 ms. A second reader held the file for all 41 attempts. The replacement refused without changing the original. A separate restored snapshot matched its digest, the working profile survived, and a new attempt after release succeeded. This is a controlled reproduction. It does not identify the holder of the older lock.

### Packaged Setup checks

[Windows probe records](windows-probes-2.20.json) include deliberate update refusals and post-exit checks in both accepted jobs. All nine saved checkpoint logs in each job matched the corresponding prefix of the final receipt. Both deliberate conflicts preserved the installation, shortcut and profile. The original project reopened.

All 42 post-exit reads succeeded at the first sample. During the first 2.19 close the latest upper bound was 251 ms for the release and 47 ms for the repeat. For rollback the bounds were 24 and 5 ms. A delayed observer or a slow first sample can increase the bound. None of these measurements establishes that a file remained locked for that duration.

<details>
<summary>Measured post-exit checks in milliseconds</summary>

Close is when Playwright's close promise resolved relative to the exit notification. Driver includes process return and proof checks. Delay measures observer start from the notification. Files lists the sample times for executable / editor / metadata from observer start. Bound includes the delay. The first successful sample cannot identify the exact instant the file became free.

| Visit | Release close | Driver | Delay | Files | Bound | Repeat close | Driver | Delay | Files | Bound |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed | 1 | 32 | 32 | 219 / 219 / 219 | 251 | 1 | 39 | 16 | 31 / 31 / 31 | 47 |
| reopen | 1 | 28 | 10 | 0 / 0 / 0 | 10 | 1 | 37 | 10 | 0 / 0 / 0 | 10 |
| open | 1 | 26 | 3 | 0 / 0 / 0 | 3 | 1 | 37 | 8 | 0 / 0 / 0 | 8 |
| restart | 1 | 28 | 7 | 0 / 0 / 0 | 7 | 1 | 38 | 9 | 0 / 0 / 0 | 9 |
| rollback | 2 | 26 | 8 | 16 / 16 / 16 | 24 | 1 | 36 | 5 | 0 / 0 / 0 | 5 |
| retry | 1 | 27 | 11 | 0 / 0 / 0 | 11 | 2 | 38 | 9 | 16 / 16 / 16 | 25 |
| retry-restart | 1 | 28 | 8 | 0 / 0 / 0 | 8 | 1 | 37 | 11 | 0 / 0 / 0 | 11 |

</details>

## Installation and compatibility

All six desktop packages were tested twice. The [receipts](installations-2.20.json) document clean installation, upgrade from 2.19, a driver interruption after the first close, restart, rollback to a separate verified profile copy, retry, restart and removal. The checks preserve an external song, three samples, changed draft and checkpoint. This simulates an interrupted process. It does not simulate power loss mid-write. [Test procedure](../desktop/install_check.md).

| Package | Release | Independent build |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690344799/job/156424231788) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690347373/job/156421665860) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690344799/job/156424231877) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690347373/job/156421665836) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690344799/job/156424231844) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690347373/job/156421665889) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690344799/job/156424231875) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690347373/job/156421665915) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690344799/job/156424231816) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690347373/job/156421665887) |

The [16-editor check](continuity-2.20.json) covers both 1.0 release candidates and versions 2.7 through 2.20. The current editor reopened all 15 prior Project MIDI exports. The fixture retained identical Project MIDI bytes and six sequence exports, 251 attacks and 32 loopback events. Pairwise renders differed by at most one 16-bit sample unit. [Compatibility history](rc-continuity.md).

## Bass and Keys recovery

The [source review](../recovery/range_sources.md#trace-a-disagreement-to-its-source) can show which earlier sessions disagree on an exact range, including ranges omitted from the latest report. It numbers identifiers locally. Reusing one controller label for another board can no longer contribute a distinct witness. The [synthetic tests](../recovery/test_range_sources.py) and [research references](../recovery/research.md) describe the limits. No instrument or firmware was read, written or restored. Only physical verification could establish complete board coverage and restorability.

## Provenance

[First timing build](https://github.com/fantuz/KORG-VOLCA-revival/tree/c7d8a9b0b37c945fc3eb26559ec299f683674a5b) · [Display correction](https://github.com/fantuz/KORG-VOLCA-revival/commit/83ab0a82868c19a25a8f946267492178418a1dbc)

The independent clock, pause, start, stall, window and paired Chromium studies began on the first editor (`a2d8686965611644c4cfa640639cafd20e458d5e58a266e38a86c565ab5b585f`). The [comparison test](test_studies220.cjs) reverses only the change to the saved recording label in the final HTML and reproduces that original hash. Playback and scheduling are byte-identical. Both published package comparisons, installation rounds, the paired Intel disk images, the 16-editor check and the eight WAV label tests use the corrected editor.

[Distribution source](https://github.com/fantuz/KORG-VOLCA-revival/tree/83ab0a82868c19a25a8f946267492178418a1dbc) · [Release](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.20.0) · [Checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.20.0/SHA256SUMS.txt)

| File | SHA-256 |
| --- | --- |
| Studio HTML | `20d4cc4587bc9b02ad86e5dc773b2203a1369e80dee8df644fdc2b3beb32fc9f` |
| Portable ZIP | `8bc4c588cfae992155ab86ebe5681f8c4f8af040a5047f6783e50872fd2bf62c` |

The desktop builds lack publisher signatures. Mac app bundles use ad hoc signatures and have no notarization. [Distribution and upgrade instructions](distribution.md).

[Release build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690344799) · [Independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690347373) · [Web compatibility](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690574076) · [Cold and warm starts](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50687673916) · [Direct and restarted rehearsals](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50687671262) · [Mac windows](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50687676407) · [Intel pairing](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50687679107) · [Intel applications](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50693331438) · [Recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50690345230)
