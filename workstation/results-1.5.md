# Does Studio Desktop keep better time than the browser?

**Studio 1.5 · 14 December 2026** · [Tested source](https://github.com/fantuz/KORG-VOLCA-revival/commit/3edeaa4bfcc89db37f27c79514206e2155ee4a2f) · [Method](benchmark.md) · [Raw measurements](results-1.5.jsonl) · [Build jobs](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49199762670) · [Web checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49200128559)

**There was no consistent desktop advantage.** On the local Windows computer, the packaged preview and Chrome each captured 48 of 48 attacks without a late step. Their worst Live deviations were both 0.245 ms. Median Live setup took 99.15 ms on desktop and 95.9 ms in Chrome. Four runs per mode cannot establish a reliable speed difference.

Start with **Balanced** for a set. Try **Live** for faster changes and compare on the computer, browser and audio output you intend to use. In both editions, stop, disconnect MIDI and choose **MIDI → Timing → Compare timing**. Keep Studio visible. Repeat and choose **Save results** each time. Look for missing attacks, late steps and inconsistent spacing before comparing setup time. [Chrome or Edge](live.md) is a practical starting point for live Web MIDI.

## What the measurements show

All 120 recordings contained six attacks, giving **720 of 720 attacks** across 1,680 scheduled steps. Two steps missed their deadlines. Both were in Balanced, one in the Apple silicon preview and one in local Edge. Live had no late steps in this series. The counts alone hide real differences in the recorded sound.

- Both editions use Web Audio. Studio Desktop uses Electron 45.7.0 with Chromium 156. The automated browser uses Playwright Chromium 151. This compares delivered environments. Engine versions, process startup and headless audio can influence the result.
- The largest Live difference on Ubuntu came from the first note. Its offset was about 8 ms greater than the median of the phrase in eight of eight desktop takes and three of four Chromium takes. Both had zero late steps. The scheduler reads the clock before preparing the voice. That counter cannot establish when sound actually appears in a recording.
- On Apple silicon, [desktop Balanced trial 2](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) had a 271.3 ms timer gap. Studio missed a deadline by 73.333 ms and restarted with a fresh lead. The final attack landed 108.593 ms late relative to that take’s median. Its other three Balanced takes stayed within 0.268 ms. An isolated hosted runner outlier is a reason to test a physical Mac before drawing conclusions.
- In the local Windows tests, Edge had one late Balanced step after a long timer gap. Chrome also had a long gap without a late step. A gap between callbacks matters when it crosses a scheduling deadline. An earlier exploratory Chrome run during concurrent work had a late step and a 174.758 ms residual. The table covers the subsequent fixed series, including its outliers.
- Firefox's smaller offset includes a different alignment of the recorder and audio clock. It gives no evidence of faster physical response. The recorder now keeps silent blocks, which preserved the gaps between all six notes. [Firefox investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/55).

### Same-machine comparisons

Times below are milliseconds. **Arm** is the median time to prepare a fresh context, mixer and recorder, including clock warm-up. **Offset** is the median across takes of the median attack offset relative to an offline render. **Worst residual** is the largest absolute departure from a take’s own median across all its notes and all takes. **Timer p95** is the median of per-take 95th percentiles of timer gaps, including the requested interval. **Longest gap** is the maximum observed. Timing columns use complete takes. Counts include all reported events.

| Host | App | Mode | Complete | Attacks | Late steps | Arm | Offset | Worst residual | Timer p95 | Longest gap |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ubuntu 22.04 x64 | Desktop | balanced | 8/8 | 48 | 0/112 | 388.7 | 34.989 | 0.227 | 20.1 | 20.8 |
| Ubuntu 22.04 x64 | Desktop | live | 8/8 | 48 | 0/112 | 46.3 | 11.995 | 7.959 | 8.1 | 8.1 |
| Ubuntu 22.04 x64 | chromium | balanced | 4/4 | 24 | 0/56 | 390.7 | 34.989 | 0.227 | 20.1 | 21.6 |
| Ubuntu 22.04 x64 | chromium | live | 4/4 | 24 | 0/56 | 52.95 | 11.995 | 7.959 | 8.1 | 8.1 |
| Windows 2025 x64 | Desktop | balanced | 8/8 | 48 | 0/112 | 403.35 | 34.989 | 0.227 | 21 | 22.1 |
| Windows 2025 x64 | Desktop | live | 8/8 | 48 | 0/112 | 52.75 | 11.995 | 0.249 | 9.1 | 10.1 |
| Windows 2025 x64 | chromium | balanced | 4/4 | 24 | 0/56 | 404.6 | 34.989 | 0.227 | 21.05 | 23.2 |
| Windows 2025 x64 | chromium | live | 4/4 | 24 | 0/56 | 54.2 | 11.995 | 7.959 | 9.1 | 9.5 |
| macOS 15 Intel | Desktop | balanced | 4/4 | 24 | 0/56 | 522.65 | 34.989 | 0.227 | 90.8 | 113.9 |
| macOS 15 Intel | Desktop | live | 4/4 | 24 | 0/56 | 186.45 | 11.995 | 0.272 | 43.05 | 69.2 |
| macOS 15 Intel | chromium | balanced | 4/4 | 24 | 0/56 | 466.75 | 34.989 | 0.227 | 92.9 | 114.5 |
| macOS 15 Intel | chromium | live | 4/4 | 24 | 0/56 | 119.35 | 11.995 | 0.272 | 39.65 | 65.1 |
| macOS 26 ARM64 | Desktop | balanced | 4/4 | 24 | 1/56 | 501.8 | 34.994 | 108.593 | 76.65 | 271.3 |
| macOS 26 ARM64 | Desktop | live | 4/4 | 24 | 0/56 | 132.6 | 11.991 | 0.266 | 34.8 | 81.4 |
| macOS 26 ARM64 | chromium | balanced | 4/4 | 24 | 0/56 | 474.6 | 35.001 | 0.276 | 69.5 | 86.1 |
| macOS 26 ARM64 | chromium | live | 4/4 | 24 | 0/56 | 93.15 | 11.991 | 0.266 | 31.5 | 40.1 |
| Windows local | Desktop | balanced | 4/4 | 24 | 0/56 | 439.35 | 35.001 | 0.276 | 21.05 | 27 |
| Windows local | Desktop | live | 4/4 | 24 | 0/56 | 99.15 | 11.991 | 0.245 | 9 | 9.6 |
| Windows local | chromium | balanced | 4/4 | 24 | 0/56 | 432.8 | 34.994 | 0.268 | 21 | 22 |
| Windows local | chromium | live | 4/4 | 24 | 0/56 | 90.2 | 11.991 | 0.245 | 9 | 10.5 |
| Windows local | chrome | balanced | 4/4 | 24 | 0/56 | 449.05 | 35.001 | 0.276 | 20.9 | 153.4 |
| Windows local | chrome | live | 4/4 | 24 | 0/56 | 95.9 | 11.991 | 0.245 | 8.95 | 11 |
| Windows local | msedge | balanced | 4/4 | 24 | 1/56 | 443.65 | 34.998 | 0.276 | 20.95 | 172.2 |
| Windows local | msedge | live | 4/4 | 24 | 0/56 | 100 | 11.991 | 0.245 | 8.95 | 9.5 |
| Windows local | firefox | balanced | 4/4 | 24 | 0/56 | 480 | 24.387 | 0.418 | 21 | 27 |
| Windows local | firefox | live | 4/4 | 24 | 0/56 | 127.5 | 4.049 | 0.272 | 9 | 12 |

### How to read the sample

Each pair uses a changing-tempo 7/8 phrase, six attacks, fourteen scheduled steps per take, a fresh context per mode and silent monitoring. The first mode alternates. Each desktop launch and browser series contributes four pairs. Ubuntu tested the archive and Debian package. Windows tested the portable and installed builds. The two Mac jobs each tested a mounted disk image. Compare rows within a host. Each hosted job ran its desktop tests before its browser tests. The local Windows browser series ran first, followed by the same Windows ZIP that was built on GitHub. Runs were sequential and used temporary profiles. Results vary with system load.

The hosted Windows, Ubuntu and Intel Mac audio contexts used 44.1 kHz. Apple silicon and local Windows used 48 kHz. The local comparison also included Chrome 159, Edge 159 and Firefox 153. The desktop preview ran hidden with the test flag. The browser ran headless. The built-in **Compare timing** button uses the same phrase in a visible window.

The [raw file](results-1.5.jsonl) contains one JSON record per pair with the original mode order, runtime, rate, attack times and scheduler readings. For jobs with two desktop launches, launch 1 is the archive and launch 2 is the installed or extracted package. Local runs have a null job ID. Recreate the table with `node workstation/timing_summary.cjs`.

## What happens when the browser stalls?

The [timer simulation](timing_sweep.cjs) replays the same 14 deadlines with an ideal 8 ms timer. It moves each delay pattern across 201 positions from 0 to 1,600 ms. Both policies retain the response to a missed step. Studio 1.5 also widens its preparation window from 36 to 75 ms after seeing a timer gap of at least 24 ms. The 12 ms Live start lead stays fixed.

| Timer gaps | Missed steps before | Missed steps in 1.5 | Mean advance before | Mean advance in 1.5 |
| --- | ---: | ---: | ---: | ---: |
| Regular 8 ms | 0 | 0 | 30.25 ms | 30.25 ms |
| One 28 ms | 0 | 0 | 30.06 ms | 46.82 ms |
| One 56 ms | 31 | 31 | 32.46 ms | 46.39 ms |
| 28 then 56 ms | 29 | 0 | 32.05 ms | 46.70 ms |
| 56 then 56 ms | 62 | 31 | 34.58 ms | 46.30 ms |
| 28 then 80 ms | 65 | 7 | 34.90 ms | 46.02 ms |

The protection helps with consecutive slow wakes. The first unexpected stall can still cause a miss. In the 28 then 56 ms case the scheduler commits the average step about 15 ms earlier, reducing the time available for last-second edits. Mean advance uses zero for steps already due. These figures describe deliberately constructed timer traces. They do not measure how often such stalls occur. Run `node workstation/timing_sweep.cjs` to reproduce them.

## A longer lead for the first note

A [separate Chromium experiment](timing_lead.cjs) kept Live’s 60 ms warm-up, 8 ms poll and 36 ms preparation window. It alternated 12 and 24 ms leads across six pairs per host. Each row below contains all 36 expected attacks with zero late steps. Residual is the largest timing difference from that take’s median. Level is the largest absolute difference in attack-window RMS. Margin is the smallest time remaining until the scheduled start when the first call to `graph.hit()` returned, using the Web Audio clock.

| Host and raw results | Lead | Worst residual | Level | Minimum margin |
| --- | ---: | ---: | ---: | ---: |
| [Windows, 48 kHz](leads-windows-1.5.jsonl) | 12 ms | 0.245 ms | 1.293 dB | 12 ms |
| Windows | 24 ms | 0.056 ms | 0.716 dB | 24 ms |
| [Ubuntu, 44.1 kHz](leads-linux-1.5.jsonl) | 12 ms | 7.959 ms | 2.865 dB | −8.317 ms |
| Ubuntu | 24 ms | 0.227 ms | 1.745 dB | 3.683 ms |

In [the Linux run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49201211270), two of six 12 ms starts returned from first-voice preparation after the scheduled time. Those were the same takes with about 8 ms of additional first-note delay. At 24 ms every call finished before its target. The timer counter stayed at zero in both cases because Studio checked the deadline before creating the voice. The audio clock advances in blocks, so the margin estimates are coarse. The result supports testing earlier preparation or extra lead at startup. A fixed 24 ms lead would add 12 ms to every start. [Follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/56).

This small experiment changes only the isolated test page. Studio 1.5 keeps the 12 ms Live setting. Verify a candidate with full-editor recordings, busy sets and packaged clients before changing the default.

## Limits

The test measures synthetic audio inside the application. No physical MIDI device, microphone or external loop was involved. A real key-to-speaker comparison needs a shared time reference for the key action and recorded sound. Check [MIDI loopback](loopback.md) separately. [Physical verification remains open](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).
