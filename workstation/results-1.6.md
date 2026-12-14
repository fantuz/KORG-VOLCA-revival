# Studio 1.6 timing results

[Source](https://github.com/fantuz/KORG-VOLCA-revival/commit/49488c0136e7e75165d0a9035b513e9c1db9d955) · [Desktop and Chromium jobs](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49299783093) · [Web checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49299876323) · [Raw measurements](results-1.6.jsonl) · [Method](benchmark.md)

**All 672 expected attacks were present in 112 software recordings.** Live missed zero of 784 step deadlines. Balanced missed one of 784. That same step also accounted for the only late voice setup. Neither mode needed to restart during these runs.

## How the first note changed

The [1.5 study](results-1.5.md#a-longer-lead-for-the-first-note) found a first-note timing error on Ubuntu. In 1.6 the first internal start on a fresh audio clock reserves 24 ms in Live. Subsequent starts on the same clock use 12 ms. Balanced stays at 35 ms. An incoming MIDI clock controls its own start. The first internal downbeat in Live now arrives 12 ms later by design.

| Hosted Live test | Worst residual in 1.5 | Worst residual in 1.6 | Smallest 1.6 first-note margin |
| --- | ---: | ---: | ---: |
| Ubuntu, desktop | 7.959 ms | 0.227 ms | 3.683 ms |
| Ubuntu, Chromium | 7.959 ms | 0.227 ms | 3.683 ms |
| Windows, desktop | 0.249 ms | 0.227 ms | 24 ms |
| Windows, Chromium | 7.959 ms | 0.249 ms | 3.683 ms |
| Intel Mac, desktop and Chromium | 0.272 ms | 0.249 ms | 24 ms |
| Apple silicon, desktop and Chromium | 0.266 ms | 0.053 ms | 24 ms |

The first-note delay observed in 1.5 did not recur in the Live series. The two releases used different instances of the same runner types. The earlier controlled [lead experiment](results-1.5.md#a-longer-lead-for-the-first-note) isolates the lead change more directly. The smallest margin is the time left on the audio clock when Studio returned from setting up the first voice. That clock advances in blocks.

## Browser and desktop

Each hosted job tested the packaged app and then Playwright Chromium on the same machine. The Windows ZIP and installer and the Linux archive and Debian package each ran four pairs. Each Mac disk image ran four pairs. Each hosted browser ran four pairs. Local Windows browser tests added four pairs each in Edge, Chrome, Firefox and Chromium. We alternated the first mode. The browser ran headless and the desktop app ran hidden with a temporary profile. The isolated probe always creates a new audio clock. A separate [editor test](test_voices_ui.cjs) verified 24 ms on the first internal Live start and 12 ms on the second.

The packaged app and Chromium showed similar Live timing variation on each hosted system. Startup times varied. In Balanced on Apple silicon, desktop trial 4 reported a timer gap of 85.6 ms, one step 1 ms late and a minimum setup margin of −1 ms. The largest deviation in that recording was 1.058 ms. [Long callback delays](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) still warrant tests during rehearsal on physical machines.

Times are in milliseconds. Arm is the median time to prepare a fresh clock, mixer and recorder. Offset is the median of each take’s median attack offset relative to the offline render. Worst residual is the largest deviation around a take’s own median. Timer p95 is the median of per-take 95th percentiles of timer gaps. Longest gap is the maximum observation. An offset includes scheduled lead and recorder alignment. It cannot rank key-to-speaker latency.

| Host | App | Mode | Complete | Attacks | Late steps | Arm | Offset | Worst residual | Timer p95 | Longest gap |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ubuntu 22.04 x64 | Desktop | balanced | 8/8 | 48 | 0/112 | 389.3 | 34.989 | 0.227 | 20.1 | 20.2 |
| Ubuntu 22.04 x64 | Desktop | live | 8/8 | 48 | 0/112 | 47.05 | 23.968 | 0.227 | 8.1 | 9.2 |
| Ubuntu 22.04 x64 | chromium | balanced | 4/4 | 24 | 0/56 | 391.95 | 34.989 | 0.227 | 20.1 | 21 |
| Ubuntu 22.04 x64 | chromium | live | 4/4 | 24 | 0/56 | 50.1 | 23.968 | 0.227 | 8.1 | 8.2 |
| Windows 2025 x64 | Desktop | balanced | 8/8 | 48 | 0/112 | 405.65 | 34.989 | 0.227 | 21.05 | 22.1 |
| Windows 2025 x64 | Desktop | live | 8/8 | 48 | 0/112 | 51.65 | 23.968 | 0.227 | 9 | 15.1 |
| Windows 2025 x64 | chromium | balanced | 4/4 | 24 | 0/56 | 405.2 | 34.989 | 0.227 | 21 | 22.1 |
| Windows 2025 x64 | chromium | live | 4/4 | 24 | 0/56 | 53.55 | 23.968 | 0.249 | 9.1 | 10.1 |
| macOS 15 Intel | Desktop | balanced | 4/4 | 24 | 0/56 | 465.7 | 34.995 | 0.238 | 63.5 | 93.5 |
| macOS 15 Intel | Desktop | live | 4/4 | 24 | 0/56 | 141.75 | 23.968 | 0.249 | 30.2 | 55.7 |
| macOS 15 Intel | chromium | balanced | 4/4 | 24 | 0/56 | 503.45 | 34.989 | 0.227 | 72.95 | 92.6 |
| macOS 15 Intel | chromium | live | 4/4 | 24 | 0/56 | 92.65 | 23.968 | 0.249 | 30.2 | 38.7 |
| macOS 26 ARM64 | Desktop | balanced | 4/4 | 24 | 1/56 | 492.95 | 34.994 | 1.058 | 68.7 | 85.9 |
| macOS 26 ARM64 | Desktop | live | 4/4 | 24 | 0/56 | 172.65 | 24.003 | 0.053 | 34.45 | 42.5 |
| macOS 26 ARM64 | chromium | balanced | 4/4 | 24 | 0/56 | 496.35 | 34.994 | 0.276 | 69.05 | 87.4 |
| macOS 26 ARM64 | chromium | live | 4/4 | 24 | 0/56 | 88.05 | 24.003 | 0.053 | 35.95 | 51.4 |
| Windows local | chromium | balanced | 4/4 | 24 | 0/56 | 467.45 | 34.994 | 0.276 | 20.95 | 27.7 |
| Windows local | chromium | live | 4/4 | 24 | 0/56 | 110.1 | 24.003 | 0.056 | 8.95 | 11.9 |
| Windows local | chrome | balanced | 4/4 | 24 | 0/56 | 495.35 | 34.998 | 0.276 | 20.95 | 21.7 |
| Windows local | chrome | live | 4/4 | 24 | 0/56 | 130.65 | 24.003 | 0.056 | 9.05 | 10 |
| Windows local | msedge | balanced | 4/4 | 24 | 0/56 | 483.1 | 34.998 | 0.276 | 21.1 | 24.4 |
| Windows local | msedge | live | 4/4 | 24 | 0/56 | 159 | 24.003 | 0.056 | 8.9 | 16.7 |
| Windows local | firefox | balanced | 4/4 | 24 | 0/56 | 521.5 | 24.387 | 0.418 | 28.5 | 79 |
| Windows local | firefox | live | 4/4 | 24 | 0/56 | 157 | 16.001 | 0.345 | 9 | 14 |

Recreate the table with `node workstation/timing_summary.cjs workstation/results-1.6.jsonl`. Job IDs and launch order in the raw file distinguish repeated launches. Null job IDs identify the local series. Each object contains a pair and both voice setup margins. All software measurements exclude physical MIDI, converters, external synthesizers and speakers.

## Reproduce in the editor

Stop playback, disconnect hardware routes and choose **MIDI → Timing → Compare timing → Save results**. Repeat in each edition with the same output, power settings and workload. Check the six attacks and both deadline counters before comparing offsets. These short probes cannot characterize long concerts or heavily loaded systems. The [hardware test](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) remains open.
