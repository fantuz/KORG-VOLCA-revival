# Studio 2.25 · Mac scheduling and clock readings

[Compare takes](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/clocks.html) · [Rehearsal instructions](long-rehearsal.md#scheduling-stalls-in-studio-225) · [Full records](clock-restarts-2.25.json) · [Hosted jobs](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857106823)

To inspect a take, select it in the [clock explorer](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/clocks.html) and choose **Save rehearsal JSON**. In Studio, open **MIDI → Timing → One-minute rehearsal → Open rehearsal JSON**. The download contains that take’s original scheduling and clock report. The [full records](clock-restarts-2.25.json) also include host and launch observations.

## Results

All 24 rehearsals finished. **23 captured successfully, with 3,839 of 3,840 markers across all takes.** Two Interactive runs on the hosted Intel Mac accounted for all 39 late voices and the only restart. Each produced a live scheduling warning. For an Intel Mac, try Balanced first and compare Interactive on the same output. Balanced had no late voices here. Both requests showed sustained slowdowns, in 13 of 24 runs overall. Eleven ran slowly in the first 20 bars and six slowed later. Four had both warnings.

These runs used the [2.25 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/a43d798246b1f812f00256e88c249d4db6449ed9/studio.html) with SHA-256 `f340004b8aba2fe37d7b2544ebabae0e4f73b088dc1d07e3d26ef981f5a09466`. The maximum callback gap by itself did not predict a missed deadline. Intel take 5 had a 266.3 ms gap and no late voices.

| Condition | Finished | Captured | Elapsed s | Median s | Early | After 20 | Stall | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Interactive | 12/12 | 11 | 60.13–62.65 | 60.97 | 4 | 4 | 2 | 39 | 1 |
| Balanced | 12/12 | 12 | 60.14–62.31 | 60.76 | 7 | 2 | 0 | 0 | 0 |

**Finished** means a final report was saved. **Captured** requires aligned markers and a usable recording and backing signal. A capture can still contain late voices. Speed and deadlines are independent. Early and After 20 count runs with a sustained warning. A run can count in both columns. Stall counts runs with a delayed step following a callback gap of at least 125 ms. Elapsed times, voice counts and restarts cover finished rehearsals only.

### Two Intel stall warnings

Intel, macOS 15, take 1 had a 177.2 ms gap at step 102. Entry was 8.314 ms, minimum margin -23.613 ms and grid offset 0 ms. Step 103 had a 120.582 ms minimum margin and 0 ms grid offset.

Intel, macOS 15, take 6 had a 219.5 ms gap at step 368. Entry was -29.634 ms, minimum margin -52.854 ms and grid offset 0 ms. Step 369 had a 68.121 ms minimum margin and 0 ms grid offset.

The first warning covers the **first affected step** in each take. In take 1 the 177.2 ms gap preceded eight late backing voices. Later, a 464.8 ms gap preceded step 216. That step started with 67.316 ms to spare. Twenty roll voices and one marker missed their deadlines by up to 234.543 ms. Step 217 reported the same gap and arrived 97.043 ms late and restarted with a 109.043 ms shift. Two more roll voices were late. The scheduler finished with zero grid offset. Only 159 of 160 markers were detected. The report cannot determine which marker was missing or why. The longest gap of 655.8 ms occurred in the first four bars, separately from these misses.

The [offline replay](test_restarts225.cjs) models steps 216 and 217 in the same callback. It uses the 23 recorded late setup times and gives the other 21 voices the earliest possible setup time. The actual score and scheduler reproduce the restart, recover the original grid by step 279 in the model and finish with the recorded zero offset. No waveform is synthesized. The missing marker’s identity stays unknown.

Take 6 had eight late voices on step 368 and still aligned all 160 markers. Both stall warnings also appeared during playback. The first was visible about 16.0 seconds after the request to open audio, the second about 50.1 seconds into the retry. The [Intel run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857106823/job/156968864242) retains all eight reports. In the [explorer](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/clocks.html), choose **Review affected steps** for either take to see more than the first warning.

## Fresh starts and retries

| Condition | Finished | Captured | Elapsed s | Median s | Early | After 20 | Stall | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Interactive · Fresh | 6/6 | 5 | 60.15–62.65 | 61.10 | 3 | 2 | 1 | 31 | 1 |
| Interactive · Retry | 6/6 | 6 | 60.13–61.70 | 60.97 | 1 | 2 | 1 | 8 | 0 |
| Balanced · Fresh | 6/6 | 6 | 60.14–62.31 | 60.66 | 4 | 2 | 0 | 0 | 0 |
| Balanced · Retry | 6/6 | 6 | 60.18–61.13 | 60.85 | 3 | 0 | 0 | 0 | 0 |

Each Mac alternated the starting conditions, then repeated them in reverse order. A fresh start used a new page. For a retry the test driver canceled the first rehearsal in bar one and immediately requested another. Studio waited for release of the previous audio context. That wait is outside the timing measurements.

### [Apple silicon, macOS 15](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857106823/job/156968863580)

| Take | Buffer | Start | Result | Elapsed s | Slowdown | Max gap ms | Stall step | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Interactive | Fresh | ok | 60.15 | — | 43.2 | — | 0 | 0 |
| 2 | Balanced | Retry | ok | 60.72 | Early | 91.2 | — | 0 | 0 |
| 3 | Interactive | Retry | ok | 61.43 | After 20 | 56.3 | — | 0 | 0 |
| 4 | Balanced | Fresh | ok | 60.53 | Early | 60.5 | — | 0 | 0 |
| 5 | Balanced | Fresh | ok | 60.14 | — | 69.6 | — | 0 | 0 |
| 6 | Interactive | Retry | ok | 60.13 | — | 75.3 | — | 0 | 0 |
| 7 | Balanced | Retry | ok | 60.18 | — | 72.2 | — | 0 | 0 |
| 8 | Interactive | Fresh | ok | 60.68 | — | 161.5 | — | 0 | 0 |

### [Intel, macOS 15](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857106823/job/156968864242)

| Take | Buffer | Start | Result | Elapsed s | Slowdown | Max gap ms | Stall step | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Interactive | Fresh | incomplete | 62.65 | Both | 655.8 | 102 | 31 | 1 |
| 2 | Balanced | Retry | ok | 60.74 | — | 156.4 | — | 0 | 0 |
| 3 | Interactive | Retry | ok | 60.70 | — | 108.8 | — | 0 | 0 |
| 4 | Balanced | Fresh | ok | 60.79 | Early | 155.2 | — | 0 | 0 |
| 5 | Balanced | Fresh | ok | 62.31 | Both | 266.3 | — | 0 | 0 |
| 6 | Interactive | Retry | ok | 61.12 | After 20 | 257.1 | 368 | 8 | 0 |
| 7 | Balanced | Retry | ok | 61.13 | Early | 255.1 | — | 0 | 0 |
| 8 | Interactive | Fresh | ok | 60.22 | — | 115 | — | 0 | 0 |

### [Apple silicon, macOS 26](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857106823/job/156968864442)

| Take | Buffer | Start | Result | Elapsed s | Slowdown | Max gap ms | Stall step | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Balanced | Fresh | ok | 60.37 | — | 80.4 | — | 0 | 0 |
| 2 | Interactive | Retry | ok | 60.82 | — | 158.3 | — | 0 | 0 |
| 3 | Balanced | Retry | ok | 60.97 | Early | 48.6 | — | 0 | 0 |
| 4 | Interactive | Fresh | ok | 61.70 | Both | 74 | — | 0 | 0 |
| 5 | Interactive | Fresh | ok | 61.51 | Early | 75.1 | — | 0 | 0 |
| 6 | Balanced | Retry | ok | 60.96 | — | 84.3 | — | 0 | 0 |
| 7 | Interactive | Retry | ok | 61.70 | Early | 69.1 | — | 0 | 0 |
| 8 | Balanced | Fresh | ok | 61.87 | Both | 77.4 | — | 0 | 0 |

## Reproduce the missed beat

[Try the step 227 model](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/clocks.html#replay) or run [the deterministic replay](replay_clock225.cjs). In the [archived macOS 26 take](mac-clocks-2.24.md), the callback gap was 249.6 ms. Step 227 started with 3.5 ms to spare, yet six backing voices and a marker became late during setup. Their least margin was −28.5 ms. The next grid deadline remained 150 ms after the original one. No restart occurred.

Studio 2.25 identified all seven misses from the older file. Step 228’s original margin is unknown. Assuming an 8 ms setup and waits of 10 ms or 110 ms after the late marker leaves 103.5 ms or 3.5 ms respectively. Both models keep zero grid offset. Replaying the same gap with 32 ms of extra lead avoids all seven misses. A 124.999 ms gap with the original setup misses still produces late voices, without a combined stall warning. These modeled cases are separate from the new observations.

A second [synthetic check](test_restarts225.cjs) combined a late marker with a restart. The queued step was 92 ms behind its original grid. The next sounding step was about 85.44 ms behind while its setup had 20 ms to spare. A separate case filled the first 128 late rows before the first long gap. Grid offsets compare rounded times in milliseconds. After a restart, subtracting the original grid can leave extra digits in the editor or the file. Read these offsets to three decimal places. Both cases were explicitly marked incomplete because they generated no WAV.

## Scope

The [test driver](test_clock_restarts225.cjs) ran muted Chromium with the Live scheduling mode, a synthetic 23-part backing score and no physical MIDI. Interactive and Balanced refer to the requested audio buffer. A device may ignore the request. Each observer sampled two interval series. Two adjacent readings below 95% speed that jointly lose more than 125 ms trigger a sustained warning. A single scheduling stall requires both a gap of at least 125 ms and a late voice on a step scheduled in that callback.

Repeat on a physical Mac with the same device and sample rate. Keep external interfaces separate from built-in audio. These results do not establish live speaker or hardware MIDI latency. The [Studio 2.24 comparison](mac-clocks-2.24.md) used other machines and included Playback. The new test focuses on Interactive and Balanced.
