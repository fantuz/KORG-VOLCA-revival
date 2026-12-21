# Studio 2.23 · Mac clocks after bar 20

[Explore the traces](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/clocks.html) · [Full JSON](clock-restarts-2.23.json) · [Hosted comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716072640) · [Reproduce the study](long-rehearsal.md#check-the-clock-after-bar-20-in-studio-223)

**Start with Interactive.** On these three hosted Macs, Interactive took 60.13–62.05 seconds. All six Interactive retries finished in 60.13–60.49 seconds without a sustained slowdown warning. Two of six fresh Interactive starts triggered one. All twelve Playback requests took 70.93–94.92 seconds and triggered the warning. In each of those twelve, the clock was already slow in bars 17–20.

All 24 takes aligned with 3,840 of 3,840 reference markers, zero late voices and zero scheduler restarts. Clock progress and marker alignment answer different questions. A slow clock can preserve the spacing of every note in the recording.

| Buffer · start | Finished | Aligned | Shortest s | Longest s | Sustained slowdown / eligible | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Interactive · Fresh | 6/6 | 6 | 60.19 | 62.05 | 2/6 | 0 | 0 |
| Playback · Retry | 6/6 | 6 | 72.41 | 94.92 | 6/6 | 0 | 0 |
| Playback · Fresh | 6/6 | 6 | 70.93 | 92.72 | 6/6 | 0 | 0 |
| Interactive · Retry | 6/6 | 6 | 60.13 | 60.49 | 0/6 | 0 | 0 |

Each host used its default output. **Interactive** and **Playback** are requested audio buffers. The browser can ignore these hints. **Fresh** starts a rehearsal in a new page. **Retry** uses a new page, cancels a performance in its first bar and presses Run again as soon as the control returns. Studio waits out the remainder of 1.5 seconds since confirmed closure. The measured minute excludes this wait.

Each host used one muted Chromium browser, Live mode and the same 32-bar score with 23 parts. Each condition ran twice, first in one order and then in reverse. Apple silicon 26 started with the opposite order. This is a small comparison on three machines. It cannot determine the best buffer or estimate physical output latency.

## What the readings mean

**Gap** measures from the canceled clock's confirmed closure to the next request. **Base** is the browser's reported base latency. **First** measures audio progress as a percentage of elapsed time at the first observation after one second. **After 20** uses the ratio of total progress to elapsed time beyond the first five completed four-bar blocks, including an unfinished tail.

Starting at the observed boundary after bar 20, Studio tracks successive intervals of at least one elapsed second. **First sustained slowdown** identifies the first two consecutive intervals below 95% speed with more than 125 ms of combined loss. Times are relative to that boundary. The percentage is the pair's combined audio progress divided by elapsed time. The last fraction of a second only contributes to block totals. The 95% and 125 ms thresholds are diagnostic choices. They do not define note deadlines.

A dash indicates an unavailable measurement. For slowdown detection, at least two intervals must be observed. **None** means no qualifying pair was found. A take can finish with a slow clock or late voices even when all 160 markers align. Finished times, late voices and restarts in the overview use completed takes only. Partial results still contribute any eligible slowdown readings.

**The Intel Mac slowed before the new sampling window.** In all four Playback trials, audio progressed at 51.4–53.7% of elapsed time in bars 17–20. Beyond bar 20 it averaged 51.1–53.5% per take. The first two samples already qualified, so a warning starting at 0.00 seconds only identifies the start of observation. These clocks advanced at 97.3–100.6% in the first second. A healthy opening and all 160 markers did not establish a steady minute.

**Use Interactive first on this setup.** The four Intel Interactive takes finished in 60.15–60.52 seconds, compared with 86.32–89.21 seconds for Playback. The reported base latency was 5.805 ms for Interactive and 23.22 ms for Playback at 44.1 kHz. The ordering repeated with and without cancellation. Repeat the full minute on your own output before changing buffers. Test Balanced separately. The shortest buffer that stays steady for two seconds might still slow during a set.

On **Apple silicon 15**, Interactive finished in 60.13–62.05 seconds. A fresh Interactive start showed a qualifying pair 7.06–9.07 seconds after bar 20. The clock returned to 100.0% in bars 29–32, but over the whole take the music still lost 1.92 seconds. The four Playback requests took 72.41–92.72 seconds. This host reported 5.33 ms base latency for Interactive and 21.33 ms for Playback at 48 kHz.

On **Apple silicon 26**, Interactive finished in 60.17–61.31 seconds. A fresh Interactive start first triggered the warning 19.23–21.24 seconds after bar 20. Playback took 70.93–94.92 seconds. The slowest retry took 94.92 seconds for 60.14 seconds of audio. The base latencies matched those on the other Apple silicon machine.

### [Apple silicon 15](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716072640/job/156497431806)

| Trial | Buffer | Start | Gap ms | Base ms | First % | After 20 % | Elapsed s | Audio s | First sustained slowdown | Markers | Late voices | Restarts | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Interactive | Fresh | — | 5.33 | 99.9 | 99.9 | 60.19 | 60.13 | None | 160 | 0 | 0 | ok |
| 2 | Playback | Retry | 1508.5 | 21.33 | 99.8 | 69.1 | 72.41 | 60.13 | 0.00–2.02 s at 66.5% | 160 | 0 | 0 | ok |
| 3 | Playback | Fresh | — | 21.33 | 97.0 | 46.8 | 92.72 | 60.14 | 0.00–2.01 s at 46.8% | 160 | 0 | 0 | ok |
| 4 | Interactive | Retry | 1642.1 | 5.33 | 99.5 | 99.3 | 60.49 | 60.13 | None | 160 | 0 | 0 | ok |
| 5 | Interactive | Retry | 1580.4 | 5.33 | 99.8 | 100.0 | 60.13 | 60.13 | None | 160 | 0 | 0 | ok |
| 6 | Playback | Fresh | — | 21.33 | 92.1 | 50.9 | 90.69 | 60.13 | 0.00–2.04 s at 59.7% | 160 | 0 | 0 | ok |
| 7 | Playback | Retry | 1592.8 | 21.33 | 98.1 | 48.2 | 92.66 | 60.14 | 0.00–2.00 s at 46.9% | 160 | 0 | 0 | ok |
| 8 | Interactive | Fresh | — | 5.33 | 99.7 | 94.1 | 62.05 | 60.13 | 7.06–9.07 s at 87.3% | 160 | 0 | 0 | ok |

### [Apple silicon 26](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716072640/job/156497432025)

| Trial | Buffer | Start | Gap ms | Base ms | First % | After 20 % | Elapsed s | Audio s | First sustained slowdown | Markers | Late voices | Restarts | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Interactive | Retry | 1518.6 | 5.33 | 99.7 | 99.9 | 60.17 | 60.14 | None | 160 | 0 | 0 | ok |
| 2 | Playback | Fresh | — | 21.33 | 97.2 | 72.3 | 70.93 | 60.14 | 0.00–2.02 s at 66.7% | 160 | 0 | 0 | ok |
| 3 | Playback | Retry | 1509.4 | 21.33 | 98.8 | 47.5 | 89.63 | 60.14 | 0.00–2.01 s at 49.8% | 160 | 0 | 0 | ok |
| 4 | Interactive | Fresh | — | 5.33 | 98.5 | 99.4 | 60.41 | 60.13 | None | 160 | 0 | 0 | ok |
| 5 | Interactive | Fresh | — | 5.33 | 99.5 | 96.4 | 61.31 | 60.13 | 19.23–21.24 s at 85.6% | 160 | 0 | 0 | ok |
| 6 | Playback | Retry | 1614.6 | 21.33 | 85.6 | 46.4 | 94.92 | 60.14 | 0.00–2.02 s at 49.7% | 160 | 0 | 0 | ok |
| 7 | Playback | Fresh | — | 21.33 | 99.1 | 46.8 | 91.14 | 60.13 | 0.00–2.02 s at 46.4% | 160 | 0 | 0 | ok |
| 8 | Interactive | Retry | 1581.9 | 5.33 | 98.6 | 100.0 | 60.35 | 60.13 | None | 160 | 0 | 0 | ok |

### [Intel 15](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50716072640/job/156497432163)

| Trial | Buffer | Start | Gap ms | Base ms | First % | After 20 % | Elapsed s | Audio s | First sustained slowdown | Markers | Late voices | Restarts | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Interactive | Fresh | — | 5.80 | 99.9 | 99.5 | 60.32 | 60.13 | None | 160 | 0 | 0 | ok |
| 2 | Playback | Retry | 1544.9 | 23.22 | 99.5 | 53.5 | 86.85 | 60.13 | 0.00–2.01 s at 46.3% | 160 | 0 | 0 | ok |
| 3 | Playback | Fresh | — | 23.22 | 100.0 | 51.1 | 89.21 | 60.14 | 0.00–2.03 s at 51.5% | 160 | 0 | 0 | ok |
| 4 | Interactive | Retry | 1528.8 | 5.80 | 99.2 | 100.0 | 60.15 | 60.13 | None | 160 | 0 | 0 | ok |
| 5 | Interactive | Retry | 1554.1 | 5.80 | 99.7 | 99.6 | 60.29 | 60.13 | None | 160 | 0 | 0 | ok |
| 6 | Playback | Fresh | — | 23.22 | 97.3 | 53.4 | 86.32 | 60.14 | 0.00–2.03 s at 42.4% | 160 | 0 | 0 | ok |
| 7 | Playback | Retry | 1599.3 | 23.22 | 100.6 | 52.4 | 87.29 | 60.14 | 0.00–2.05 s at 46.5% | 160 | 0 | 0 | ok |
| 8 | Interactive | Fresh | — | 5.80 | 85.5 | 99.9 | 60.52 | 60.13 | None | 160 | 0 | 0 | ok |

## Check your own output

Use **MIDI → Timing → One-minute rehearsal**. Keep the same output, browser and score while comparing fresh starts with retries. **Save clock snapshot** downloads the latest partial readings during rehearsal. The download may affect scheduling, so record when you use it. Keep a separate final report. Studio opens JSON files up to 128 KiB, or up to 256 KiB for completed captures containing [restart diagnostics](phase-recovery.md#restart-diagnostics-in-223) in `restartLog`. Repeat with the [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/intel.html) for built-in audio and an external interface.

[Study code](test_clock_restarts223.cjs) · [Evidence checks](test_restarts223.cjs) · [2.22 baseline](results-2.22.md#mac-clock-recovery)
