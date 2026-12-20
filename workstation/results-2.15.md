# Studio 2.15 timing and installation results

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Intel Mac worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.15/intel.html) · [Field guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.15/) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.15.0) · [Tested source](https://github.com/fantuz/KORG-VOLCA-revival/tree/8d417fde79d3e6ea9b6bb4ff114cb9294e593c34) · [2.14 study](results-2.14.md)

## The first dense chord

The [Intel desktop observation in 2.14](results-2.14.md#the-intel-desktop-outlier) started the step on time. Its first voice had a margin of **−10.83 ms** against a 24 ms preparation lead. That implies 34.83 ms elapsed on the audio clock. [Studio 2.15](live-start.md) gives a first local Live step with eight or more attacks a 44 ms lead. It reduces the minimum clock age from 60 to 40 ms, leaving the nominal deadline at **84 ms** for a new clock.

There is a cost on a running clock. If a preview already warmed it up, the first dense Play can take an extra 20 ms. Subsequent internal Live starts use 12 ms. Sparse starts, assigned MIDI ports, armed Overdub, Balanced and Stage keep their prior settings.

### Replaying the observed delay

[This test](test_opening_ui.cjs) waits until the audio clock has advanced at least 34.83 ms from step entry before setting up the first Live probe. It runs a separate 116.1 ms delay in Balanced as a control. Files alternate 2.14, 2.15, 2.15, 2.14. Actual delays vary with the audio quantum. A shift counts how far the scheduler moved the probe. These trials deliberately delay the first probe and do not recreate all costs of the original chord.

The first marker shifted in **6 of 6** delayed 2.14 Live trials and **0 of 6** on 2.15. All 72 Live probes sounded. The twelve Balanced controls detected every probe without a shift.

| Mode | Studio | Trials | Elapsed range ms | Shifted first probes | Largest shift ms | Attacks | Late voices |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Live | 2.14 | 6 | 37.333–37.732 | 6 | 13.732 | 36 | 6 |
| Live | 2.15 | 6 | 37.333–37.732 | 0 | 0 | 36 | 0 |
| Balanced | 2.14 | 6 | 117.333–119.002 | 0 | 0 | 36 | 0 |
| Balanced | 2.15 | 6 | 117.333–119.002 | 0 | 0 | 36 | 0 |

### Time from Play or Record to audio

These are median milliseconds from the [real button](test_first_audio_ui.cjs) to the first signal on a silent internal audio branch. Each cell is **2.14 → 2.15**. Each Live condition has two samples per edition per host. Balanced has four. Cold includes opening the audio context. Warm means an audio context already running before its **first** transport start. It does not mean the second Play. Neither measure includes a cable or a speaker.

The two Intel jobs measured a lower median for cold dense Live Play in 2.15. Windows measured a higher one. The first dense Play on a warm clock took about 20 ms longer on all three hosts. Warm sparse Play changed by at most 1.6 ms in these samples. These are small samples and include host variation.

| Mode · action · context · chord | Windows | Intel Mac | Intel Mac repeat |
| --- | ---: | ---: | ---: |
| Live · Play · cold · sparse | 184.2 → 154.0 | 232.7 → 136.9 | 194.8 → 170.9 |
| Live · Play · cold · dense | 159.3 → 175.0 | 231.5 → 155.9 | 181.1 → 145.2 |
| Live · Play · warm · sparse | 31.8 → 33.4 | 31.1 → 32.0 | 31.1 → 31.5 |
| Live · Play · warm · dense | 31.3 → 51.6 | 30.9 → 51.3 | 30.7 → 51.3 |
| Live · Record · cold · dense | 153.0 → 154.8 | 218.2 → 174.6 | 175.4 → 168.2 |
| Balanced · Play · cold · sparse | 215.6 → 214.3 | 449.3 → 571.1 | 512.7 → 530.6 |
| Balanced · Play · cold · dense | 284.4 → 308.8 | 580.4 → 470.3 | 578.2 → 554.6 |
| Balanced · Play · warm · sparse | 42.8 → 42.8 | 42.6 → 42.4 | 42.4 → 42.6 |
| Balanced · Play · warm · dense | 135.5 → 135.5 | 135.3 → 135.3 | 135.2 → 135.2 |
| Balanced · Record · cold · dense | 321.7 → 319.5 | 575.1 → 528.8 | 531.6 → 533.6 |

[Balanced clicks on Windows](../docs/studio-2.15/First-note-Windows.json) · [Live clicks, Intel controls and injected trials](clicks-2.15.json)

## Intel Mac desktop and browser

[One macOS 15 Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50637743882) checked the published 2.14 disk image against the **independent 2.15 build** from the same source as the release. The packaged disk images from different builders can differ. The workflow checks their pinned SHA-256 values, installed versions and local code signatures. It runs six separate desktop launches, then four Chromium launches on that same host. The browser and app order, number of short takes and host load differ. A ranking of hardware latency cannot be inferred.

Each desktop launch has ten short Live takes including four sustained takes. Each browser launch has two sustained Live takes. **First margin** is the lowest first-voice preparation margin among sustained Live tests. A negative value means late. Short peak uses only aligned probes. The last six columns cover one full Live minute per launch.

| Engine | Version | Short aligned | Short late | Short peak ms | First margin ms | Elapsed s | Attacks | Late | Restarts | Peak ms | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Desktop | 2.14.0 | 9/10 | 3 | 0.295 | 18.195 | 60.14 | 160 | 3 | 0 | 0.295 | ok |
| Desktop | 2.15.0 | 10/10 | 0 | 0.295 | 38.195 | 60.18 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.15.0 | 10/10 | 0 | 0.295 | 38.195 | 60.13 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.14.0 | 10/10 | 0 | 0.295 | 18.195 | 60.16 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.14.0 | 10/10 | 0 | 0.295 | 18.195 | 60.26 | 160 | 0 | 0 | 0.295 | ok |
| Desktop | 2.15.0 | 10/10 | 0 | 0.295 | 38.195 | 60.13 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.15.0 | 2/2 | 0 | 0.295 | 44 | 60.36 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.14.0 | 2/2 | 0 | 0.295 | 18.195 | 60.13 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.14.0 | 2/2 | 0 | 0.295 | 18.195 | 60.18 | 160 | 0 | 0 | 0.295 | ok |
| Chromium | 2.15.0 | 2/2 | 0 | 0.295 | 44 | 60.14 | 160 | 0 | 0 | 0.295 | ok |

On this Intel Mac all 30 short desktop Live takes on 2.15 aligned with no late voices. The lowest sustained first-voice margin rose from 18.195 to 38.195 ms. In 2.14 one of the 30 short desktop takes failed alignment and three voices were late across those takes. The first 2.14 desktop minute had three late voices. All ten long rehearsals detected 160/160 attacks with no restart. These measurements do not establish a speed advantage for either engine.

[Raw app and browser observations](intel-apps-2.15.json) · [Repeat on a physical Intel Mac](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.15/intel.html)

## Mac browser clocks under load

A complete score has 32 bars and 160 probes. In each [first round](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636718843) and [repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50637306373) job, both editors use the same runner for the window and headless comparisons. macOS 15 on Apple silicon runs the headless shell first. Other hosts run the visible Chromium window first. Each job starts with 2.14, 2.15, then reverses the order for the second launch type.

The percentages divide audio time by elapsed time within each half. Each half has four blocks of four bars. At 100% the clocks advance together. A perfect attack count alone cannot detect a slow clock or a scheduler restart.

All 12 first-round minutes detected 160 probes each. The visible 2.15 Intel run had **one restart**, a 587.8 ms maximum wake gap and a 138.39 ms peak. Two backing voices on step 175 finished setup late. The report records that step separately from the maximum gap. On Apple silicon, the 2.15 headless run on macOS 15 reached 91.2% speed in the first half and 99% in the second. The first-round chart in the field guide shows these clock readings.

On the repeat all six 2.15 trials detected 160 probes without late voices or restarts. The macOS 15 Apple silicon window trial had an unmatched trace. The macOS 26 window trial in 2.14 had an offset trace. Both are marked incomplete. The second 2.15 Intel window completed in 60.27 s, with no restart and a 0.295 ms peak.

| Host | Launch | Studio | Bars 1–16 | Bars 17–32 | Blocks | Elapsed s | Audio s | Attacks | Late voices | Restarts | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| macOS 15 · Apple silicon | headless | 2.14 | 99.9% | 100% | 8 | 60.13 | 60.11 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | headless | 2.15 | 91.2% | 99% | 8 | 63.34 | 60.13 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | window | 2.15 | 98.1% | 99.7% | 8 | 60.81 | 60.13 | 160 | 3 | 0 | ok |
| macOS 15 · Apple silicon | window | 2.14 | 97.5% | 100% | 8 | 60.88 | 60.11 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | window | 2.14 | 99.6% | 98.5% | 8 | 60.68 | 60.11 | 160 | 1 | 0 | ok |
| macOS 26 · Apple silicon | window | 2.15 | 99.7% | 100% | 8 | 60.23 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.15 | 100% | 99.4% | 8 | 60.31 | 60.13 | 160 | 10 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.14 | 99.3% | 97.1% | 8 | 61.23 | 60.11 | 160 | 16 | 0 | ok |
| macOS 15 · Intel | window | 2.14 | 97% | 98.3% | 8 | 61.55 | 60.10 | 160 | 13 | 0 | ok |
| macOS 15 · Intel | window | 2.15 | 96.9% | 95.5% | 8 | 62.66 | 60.27 | 160 | 2 | 1 | ok |
| macOS 15 · Intel | headless | 2.15 | 98.9% | 99% | 8 | 60.76 | 60.13 | 160 | 0 | 0 | ok |
| macOS 15 · Intel | headless | 2.14 | 99.3% | 99.2% | 8 | 60.58 | 60.10 | 160 | 0 | 0 | ok |

### Fresh machines

| Host | Launch | Studio | Bars 1–16 | Bars 17–32 | Blocks | Elapsed s | Audio s | Attacks | Late voices | Restarts | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| macOS 15 · Apple silicon | headless | 2.14 | 100% | 100% | 8 | 60.12 | 60.11 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | headless | 2.15 | 98.3% | 98.4% | 8 | 61.13 | 60.14 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | window | 2.15 | 99.6% | 99.8% | 8 | 60.32 | 60.13 | 160 | 0 | 0 | incomplete |
| macOS 15 · Apple silicon | window | 2.14 | 100% | 96.6% | 8 | 61.17 | 60.11 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | window | 2.14 | 98.9% | 99.3% | 8 | 60.65 | 60.11 | 160 | 0 | 0 | incomplete |
| macOS 26 · Apple silicon | window | 2.15 | 100% | 98.7% | 8 | 60.52 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.15 | 99.5% | 98.1% | 8 | 60.87 | 60.13 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.14 | 96.5% | 98.4% | 8 | 61.70 | 60.11 | 160 | 0 | 0 | ok |
| macOS 15 · Intel | window | 2.14 | 100% | 98.6% | 8 | 60.54 | 60.11 | 160 | 8 | 0 | ok |
| macOS 15 · Intel | window | 2.15 | 99.6% | 100% | 8 | 60.27 | 60.14 | 160 | 0 | 0 | ok |
| macOS 15 · Intel | headless | 2.15 | 99.6% | 100% | 8 | 60.26 | 60.13 | 160 | 0 | 0 | ok |
| macOS 15 · Intel | headless | 2.14 | 99.2% | 99.9% | 8 | 60.38 | 60.10 | 160 | 0 | 0 | ok |

[Interactive first round](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.15/#clocks) · [First round data](mac-browser-2.15.json) · [Second round data](mac-repeat-2.15.json) · [Clock investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

## Live edit history

Open **Live edits** below the grid after playing. **Deferred only** shows which edits had to wait. The 32-entry history is kept in the current project session. The [history tests](test_edit_feedback.cjs) check ordering, eviction, filtering and changes of project. The [keyboard exercise](test_edit_feedback_ui.cjs) checks focus, accessibility labels, cue messages and five viewport sizes. The messages describe local scheduling decisions. External instrument playback remains unobserved.

Both editions sounded **139/140** additions on the first pass and silenced **140/140** removals. In both editions the missed addition was clicked 14.7 ms ahead according to the frame mapping, after the step had been read. It was heard on the four-second repeat. The test cannot infer the cause from that timestamp alone. The release changes the visibility of these decisions. The results give no evidence of an increase in the first-pass rate.

Each [two-minute muted Chromium test](test_edit_latency_ui.cjs) uses 70 additions and 70 removals. The third numeric column is the subset of early additions where the scheduler had already read the step. The last column counts discontinuities in audio worklet frames. They can occur even with an intact attack trace.

| Studio | Same pass | Click before beat | Already read | Removals silenced | Next pass | Controls | Frame jumps |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.15 | 70/70 | 70/70 | 19/19 | 70/70 | 70 | 31 | 94 |
| 2.14 | 70/70 | 70/70 | 19/19 | 70/70 | 70 | 31 | 121 |
| 2.14 | 69/70 | 69/70 | 20/21 | 70/70 | 70 | 31 | 141 |
| 2.15 | 69/70 | 69/70 | 22/23 | 70/70 | 70 | 31 | 101 |

[Recorded onsets](edits-2.15.json) · [How to read a decision](edit-feedback.md#review-a-busy-passage)

## MIDI after repeated sleep

[Four simulated cycles](test_midi_wake_ui.cjs) exercised Follow → Send → Internal → Follow, a different input, swapped output pairs, delayed opens, manual selection and forgotten routes. The browser check ignored 16 old messages. Each sending bus received one Start and one Stop. Playback and Overdub stayed off on wake. [Desktop power events](../desktop/test_power.cjs) were simulated too.

After each interruption, [refresh ports, review the devices and apply routing](midi-wake.md). Start playback or Overdub separately. Real clocks, driver queues, held keys and physical USB wake remain open in [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11). A driver can re-stamp a queued message.

## Short tests on four host types

**The hosted results are mixed.** Aligned Live takes peaked at 10.839 ms in 2.15, down from 13.356 ms. Across all modes late voices rose from 10 to 31 and detected attacks fell from 3,200 to 3,199. The peak excludes the incomplete take. It cannot be used to claim an overall improvement.

The [release Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070/job/156256098803) had two problematic sustained Chromium Live takes. Run 4, Live first, detected **19/20** probes. Marker 2 was unmatched. The first probe shifted by 153.37 ms despite a 44 ms lead. There were 16 late voices and 57 recorded frame discontinuities. The detector cannot tell us which signal would reach a physical listener. In another take the maximum wake gap was 885.4 ms with 13 late voices. That take detected all probes. The other two late voices came from sparse Intel desktop starts on the independent run. See the [follow-up investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/203).

The release and repeat each compare 96 pairs per edition. The 2.14 rows come from the corresponding [archived rounds](results-2.14.md). The machines were different. Rows by engine and mode describe overlapping groups. **Peak** is the maximum absolute residual after removing the common offset from aligned takes. **Gap** is the longest scheduler wake delay. Neither is a hardware latency measurement. A late voice can belong to the backing score while all probes align.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.14 | all | 384/384 | 383 | 3200/3200 | 10/72672 | 0 | 13.356 | 113.5 |
| 2.14 | electron | 228/228 | 227 | 1872/1872 | 10/41952 | 0 | 13.356 | 113.5 |
| 2.14 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 107.9 |
| 2.14 | live | 152/152 | 151 | 1360/1360 | 10/29416 | 0 | 13.356 | 113.5 |
| 2.14 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.295 | 107.9 |
| 2.14 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 96.4 |
| 2.15 | all | 383/384 | 383 | 3199/3200 | 31/72672 | 0 | 11.44 | 885.4 |
| 2.15 | electron | 228/228 | 228 | 1872/1872 | 2/41952 | 0 | 11.44 | 117.8 |
| 2.15 | chromium | 155/156 | 155 | 1327/1328 | 29/30720 | 0 | 0.295 | 885.4 |
| 2.15 | live | 151/152 | 151 | 1359/1360 | 30/29416 | 0 | 10.839 | 885.4 |
| 2.15 | balanced | 192/192 | 192 | 1600/1600 | 1/36336 | 0 | 11.44 | 469.9 |
| 2.15 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 97.2 |

## Short comparisons on the same machine

The local Windows Edge run alternated sustained trials in 2.14, 2.15, 2.15, 2.14 order. Two separate Intel Chromium jobs followed the same order with dense and sustained scores.

In the two Intel Chromium studies, both versions detected 416 of 416 expected probes. 2.15 had no late voices or restarts. On the first machine 2.14 had seven late voices and a peak of 13.356 ms. The second Intel comparison peaked at 0.295 ms in both editions. Edge restarted once in a 2.14 take on the Windows host. It did not restart during the 2.15 takes. This does not establish that the earlier stalls are fixed.

| Study | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Windows · Edge | 2.14 | 8/8 | 8 | 160/160 | 0/5504 | 1 | 449.478 | 684.1 |
| Windows · Edge | 2.15 | 8/8 | 8 | 160/160 | 0/5504 | 0 | 0.291 | 27 |
| Intel · Chromium | 2.14 | 16/16 | 16 | 208/208 | 7/6888 | 0 | 13.356 | 266.3 |
| Intel · Chromium | 2.15 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 107 |
| Intel repeat | 2.14 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 98.9 |
| Intel repeat | 2.15 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 98.7 |

Open a file in **MIDI → Timing → Compare saved timing**. Load it in A and select **Compare editions in A**. Use the separate [worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.15/intel.html) for your own Mac, with the same output, sample rate, power settings and requested buffer.

| Test | Data |
| --- | --- |
| Hosted | [Release](../docs/studio-2.15/Hosted-2.14-vs-2.15.json) · [Independent repeat](../docs/studio-2.15/Repeat-2.14-vs-2.15.json) |
| Intel | [First](../docs/studio-2.15/Intel-2.14-vs-2.15.json) · [Second](../docs/studio-2.15/Intel-repeat-2.14-vs-2.15.json) |
| Local Windows | [Edge](../docs/studio-2.15/Windows-2.14-vs-2.15.json) |

## One-minute rehearsals

All 18 continuous rehearsals in the two full installation rounds and local controls completed with 160/160 attacks each, no late voices and no restarts. The separate browser launch comparison above includes an Intel restart and two incomplete traces. Those observations remain outside this table.

The full score plays 5,504 voices including 160 probes. Controls omit the backing score. **Focus** is the number of four-bar blocks with page focus out of eight. Electron rows use the packaged desktop app. Other rows use Chromium. The first two observations are local. The release checks use Balanced. The independent repeat uses Live.

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Local Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 39.3 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 43.6 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 46.9 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 38.4 | ok |
| Apple silicon | balanced | 60.37 | 60.21 | 99.7% | 8 | 160 | 0 | 0 | 0.285 | 120 | ok |
| Apple silicon Electron | balanced | 60.36 | 60.21 | 99.8% | 0 | 160 | 0 | 0 | 0.285 | 96.6 | ok |
| Apple silicon probes only | balanced | 60.19 | 60.16 | 99.9% | 8 | 160 | 0 | 0 | 0.285 | 160.8 | ok |
| Intel Mac | balanced | 60.56 | 60.22 | 99.4% | 8 | 160 | 0 | 0 | 0.295 | 99.6 | ok |
| Intel Mac Electron | balanced | 61.54 | 60.22 | 97.8% | 0 | 160 | 0 | 0 | 0.295 | 262 | ok |
| Intel Mac probes only | balanced | 60.24 | 60.19 | 99.9% | 8 | 160 | 0 | 0 | 0.249 | 98.5 | ok |
| Ubuntu x64 | live | 60.14 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 39.8 | ok |
| Windows x64 | live | 60.13 | 60.13 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 25.2 | ok |
| Apple silicon | live | 60.56 | 60.13 | 99.3% | 8 | 160 | 0 | 0 | 0.285 | 69 | ok |
| Apple silicon Electron | live | 60.83 | 60.13 | 98.8% | 0 | 160 | 0 | 0 | 0.285 | 47.1 | ok |
| Apple silicon probes only | live | 60.98 | 60.15 | 98.6% | 8 | 160 | 0 | 0 | 0.285 | 79.2 | ok |
| Intel Mac | live | 60.25 | 60.13 | 99.8% | 8 | 160 | 0 | 0 | 0.295 | 74.1 | ok |
| Intel Mac Electron | live | 60.34 | 60.13 | 99.7% | 0 | 160 | 0 | 0 | 0.295 | 110.3 | ok |
| Intel Mac probes only | live | 60.15 | 60.12 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 72.9 | ok |

[Block readings](rehearsals-2.15.json) · [Local Live example](../docs/studio-2.15/Rehearsal-2.15.json) · [Archived timeout](../docs/studio-2.14/Partial-macOS-15.json)

## Windows file checks and six native packages

[The Inno Setup 6 fixture](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50635893250) ran eight cases. Holding the executable, editor or metadata caused Windows sharing error 32. A directory occupying the metadata path returned error 5. Two readers released after 78 and 312 ms. The probes succeeded on attempts two and three. A 906 ms hold triggered refusal on attempt five. The unlocked control passed on the first attempt. The wait remains bounded at four 150 ms sleeps. The [first fixture build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50635762895) rejected an unsupported handle type. The released guard uses the Inno Setup 6 declarations.

The [upgrade checks](../desktop/install_check.md) use the pinned 2.14 release. Each accepted package needs a clean install, an interrupted driver, a verified profile snapshot, rollback, retry, restart, six observed app exits and removal. Setup and portable use different Windows jobs. Intentionally blocking the executable must stop Setup with code 7 and five reports of sharing error 32. The application tree, shortcut and profile must match their prior digests.

| Package | Release | Independent repeat |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070/job/156270967652) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636716049/job/156250348425) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070/job/156263672207) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636716049/job/156250348371) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070/job/156263672238) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636716049/job/156250348457) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070/job/156263672167) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636716049/job/156250348418) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070/job/156263672212) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636716049/job/156250348392) |

The [first installed Setup job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070/job/156263672188) stopped during an ordinary retry. The intentional busy check had finished earlier. Update, downgrade and profile restoration had succeeded. On retry, Windows reported **sharing error 32 on the executable in all five attempts**. Setup returned code 7. [The saved event sequence](windows-retry-2.15.json) shows both refusals. It cannot tell us which process held the file or when it was released.

A fresh Windows runner passed the same checks without changing the guard or the wait. Each of the two completed Setup jobs reported all three files ready on the first probe at both upgrade and retry. For each accepted job, all nine saved checkpoints matched the corresponding prefix of the final journal. [Diagnostic events](windows-probes-2.15.json) include file roles and numeric errors without account names or paths.

The [first Intel build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070/job/156247507543) timed out in the Node suite after 345 reported passes and no assertion failure in the log. The [new runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070/job/156256098803) passed on the same revision. The [follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/202) adds separate deadlines to the test subprocess, Node runner and test step. No cause was established.

The diagnostics do not retroactively identify the [unexplained 2.14 refusal](https://github.com/fantuz/KORG-VOLCA-revival/issues/171). Power failure during writes, publisher signing and Apple notarization remain open. [Receipts](installations-2.15.json) · [Download and rollback](distribution.md)

## Provenance and compatibility

[The acquisition check](../recovery/acquisitions.md) compares declared input histories separately for main and panel. Two reports can share a source even if they name different exports. Missing links stay unknown. A documented pair of separate captures still needs independent verification, and a digest disagreement still counts as a conflict. [Twelve synthetic cases](../recovery/test_acquisitions.py) cover Bass and Keys. [Research notes](../recovery/research.md) distinguish events from the files they produced. No hardware was connected or restored.

The local regression suites passed 530 Python and 471 Node tests. The saved evidence has 13 separate [offline checks](test_studies215.cjs). [Eleven standalone editors](rc-continuity.md) include both original 1.0 candidates and all stable versions from 2.7. Every earlier Project MIDI file reopened in 2.15. [Reproduce the checks](../DEVELOPMENT.md#studio-215-checks).

[Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636713070) · [Independent repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636716049) · [Mac browsers](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636718843) · [Mac browser repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50637306373) · [Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636721827) · [Intel repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636724845) · [Desktop and browser](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50637743882) · [Web](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636850517) · [Recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50636711622)
