# Studio 2.24 · Mac clocks before and after bar 20

[Explore the traces](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/clocks.html) · [Full JSON](clock-restarts-2.24.json) · [Hosted comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803051470) · [Repeat the checks](long-rehearsal.md#check-both-sides-of-bar-20-in-studio-224)

**Try Interactive first, then compare Balanced on the same output.** Interactive had no late voices. Balanced gave the narrowest elapsed range, but one retry missed seven voice deadlines. Playback slowed in both sections on all 12 attempts.

The early check caught **16** sustained slowdowns in bars 1–20. **17** runs slowed after bar 20 and **15** slowed in both sections. [Intel take 1](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803051470/job/156804467497) illustrates the benefit. Its clock advanced at 88.8% of elapsed time between 35.31 and 37.33 seconds. Checking only the final section would have missed that slowdown.

All 36 rehearsals passed the alignment and signal checks, with 5,760 of 5,760 markers and no scheduler restarts. [Apple silicon macOS 26 take 5](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803051470/job/156804464592) finished in 60.39 seconds with neither warning. During this Balanced retry, six ordinary voices and one probe missed the deadline at step 227 in bar 17. The scheduler woke after 249.6 ms. The probe was ready 28.5 ms late and the largest marker deviation was 28.639 ms. A complete capture can still contain a delayed beat.

| Buffer | Finished | Passed | Elapsed s | Early | After 20 | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Interactive | 12/12 | 12 | 60.13–63.36 | 4/12 | 4/12 | 0 | 0 |
| Balanced | 12/12 | 12 | 60.14–60.84 | 0/12 | 1/12 | 7 | 0 |
| Playback | 12/12 | 12 | 68.77–96.11 | 12/12 | 12/12 | 0 | 0 |

**Early** and **After 20** give warnings per eligible take. Each section needs at least two full readings. The elapsed range covers finished takes only. **Passed** requires aligned markers, a usable reference and load signal in every block. Clock speed and missed voice deadlines are assessed separately.

## Fresh starts compared with retries

| Buffer · start | Finished | Passed | Elapsed s | Early | After 20 | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Interactive · Fresh | 6/6 | 6 | 60.13–63.36 | 2/6 | 1/6 | 0 | 0 |
| Interactive · Retry | 6/6 | 6 | 60.16–61.68 | 2/6 | 3/6 | 0 | 0 |
| Balanced · Fresh | 6/6 | 6 | 60.15–60.63 | 0/6 | 1/6 | 0 | 0 |
| Balanced · Retry | 6/6 | 6 | 60.14–60.84 | 0/6 | 0/6 | 7 | 0 |
| Playback · Fresh | 6/6 | 6 | 68.77–94.93 | 6/6 | 6/6 | 0 | 0 |
| Playback · Retry | 6/6 | 6 | 84.32–96.11 | 6/6 | 6/6 | 0 | 0 |

Each Mac ran muted Chromium, Live scheduling and the same 32 bars with 23 parts on its default output. **Fresh** uses a new page. **Retry** opens a new page, cancels a first run in bar one and runs again as soon as the button returns. Studio waits out the remainder of 1.5 seconds after the previous clock closes. This wait falls outside the measured minute. Each host repeated its first six trials in reverse. Apple silicon on macOS 26 started in the opposite order. Its first job did not receive a runner. Only that job was retried. The 36 measurements exclude the unassigned job.

Interactive, Balanced and Playback are buffer requests. The browser can ignore them. These two passes per condition on three hosted Macs cannot establish the best buffer for a particular interface or measure physical latency. Repeat with a foreground browser and the [desktop worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/intel.html) on the same output.

## Read individual takes

**Gap** runs from confirmed closure to the new audio request. **Base** is reported base latency in milliseconds. Each **speed** divides audio progress by elapsed time in the indicated section, including any unfinished tail. **First warning** gives elapsed seconds from recorder arm for bars 1–20 and from the observed start of bar 21 for the final section. Two consecutive intervals of at least one second both below 95% with combined loss above 125 ms qualify. The sections never share intervals. The final fraction contributes only to the block totals. A dash means unavailable.

### Apple silicon · macOS 15

[Run log](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803051470/job/156804468603)

| Take | Buffer | Start | Gap ms | Base ms | Elapsed s | 1–20 speed | First warning s | 21–32 speed | First warning s | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Interactive | Fresh | — | 5.33 | 60.24 | 99.8% | None | 99.8% | None | ok |
| 2 | Balanced | Retry | 1536.20 | 10.00 | 60.84 | 98.3% | None | 99.7% | None | ok |
| 3 | Playback | Fresh | — | 21.33 | 68.77 | 92.1% | 30.23–32.25 | 80.6% | 0.00–2.02 | ok |
| 4 | Interactive | Retry | 1571.70 | 5.33 | 61.13 | 98.4% | 10.05–12.06 | 98.3% | 12.14–14.14 | ok |
| 5 | Balanced | Fresh | — | 10.00 | 60.52 | 100.0% | None | 98.3% | None | ok |
| 6 | Playback | Retry | 1581.90 | 21.33 | 93.79 | 78.0% | 24.21–26.23 | 49.4% | 0.00–2.05 | ok |
| 7 | Playback | Retry | 1587.90 | 21.33 | 86.92 | 86.5% | 29.22–31.28 | 51.9% | 0.00–2.03 | ok |
| 8 | Balanced | Fresh | — | 10.00 | 60.63 | 98.7% | None | 100.0% | None | ok |
| 9 | Interactive | Retry | 1583.20 | 5.33 | 60.48 | 100.0% | None | 98.5% | 20.19–22.25 | ok |
| 10 | Playback | Fresh | — | 21.33 | 92.76 | 80.0% | 4.02–6.05 | 49.3% | 0.00–2.02 | ok |
| 11 | Balanced | Retry | 1648.90 | 10.00 | 60.17 | 99.9% | None | 99.9% | None | ok |
| 12 | Interactive | Fresh | — | 5.33 | 63.36 | 96.6% | 18.22–20.24 | 92.3% | 0.00–2.02 | ok |

### Apple silicon · macOS 26

[Run log](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803051470/job/156804464592)

| Take | Buffer | Start | Gap ms | Base ms | Elapsed s | 1–20 speed | First warning s | 21–32 speed | First warning s | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Playback | Retry | 1532.00 | 21.33 | 84.32 | 85.0% | 29.24–31.25 | 56.3% | 0.00–2.01 | ok |
| 2 | Balanced | Fresh | — | 10.00 | 60.15 | 100.0% | None | 100.0% | None | ok |
| 3 | Interactive | Retry | 1512.80 | 5.33 | 61.68 | 97.9% | 33.25–35.27 | 96.8% | 7.06–9.08 | ok |
| 4 | Playback | Fresh | — | 21.33 | 94.28 | 79.6% | 29.20–31.23 | 48.0% | 0.00–2.02 | ok |
| 5 | Balanced | Retry | 1528.40 | 10.00 | 60.39 | 99.3% | None | 100.0% | None | ok · 7 late voices |
| 6 | Interactive | Fresh | — | 5.33 | 60.13 | 100.0% | None | 100.0% | None | ok |
| 7 | Interactive | Fresh | — | 5.33 | 60.72 | 98.4% | None | 100.0% | None | ok |
| 8 | Balanced | Retry | 1535.90 | 10.00 | 60.31 | 99.5% | None | 100.0% | None | ok |
| 9 | Playback | Fresh | — | 21.33 | 94.93 | 82.4% | 29.25–31.27 | 45.8% | 0.00–2.04 | ok |
| 10 | Interactive | Retry | 1525.20 | 5.33 | 60.39 | 100.0% | None | 98.9% | None | ok |
| 11 | Balanced | Fresh | — | 10.00 | 60.36 | 100.0% | None | 99.0% | 14.16–16.18 | ok |
| 12 | Playback | Retry | 1564.50 | 21.33 | 96.11 | 79.5% | 29.37–31.43 | 46.2% | 0.00–2.02 | ok |

### Intel · macOS 15

[Run log](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803051470/job/156804467497)

| Take | Buffer | Start | Gap ms | Base ms | Elapsed s | 1–20 speed | First warning s | 21–32 speed | First warning s | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Interactive | Fresh | — | 5.80 | 60.93 | 98.1% | 35.31–37.33 | 99.6% | None | ok |
| 2 | Balanced | Retry | 1505.60 | 10.00 | 60.79 | 98.5% | None | 99.5% | None | ok |
| 3 | Playback | Fresh | — | 23.22 | 88.23 | 84.5% | 29.24–31.28 | 51.6% | 0.00–2.04 | ok |
| 4 | Interactive | Retry | 1501.80 | 5.80 | 60.26 | 100.0% | None | 99.4% | None | ok |
| 5 | Balanced | Fresh | — | 10.00 | 60.26 | 99.9% | None | 99.6% | None | ok |
| 6 | Playback | Retry | 1576.00 | 23.22 | 87.34 | 84.5% | 29.28–31.29 | 52.7% | 0.00–2.04 | ok |
| 7 | Playback | Retry | 1527.00 | 23.22 | 85.07 | 84.9% | 29.31–31.34 | 55.4% | 0.00–2.02 | ok |
| 8 | Balanced | Fresh | — | 10.00 | 60.21 | 99.8% | None | 100.0% | None | ok |
| 9 | Interactive | Retry | 1526.40 | 5.80 | 60.16 | 99.9% | None | 100.0% | None | ok |
| 10 | Playback | Fresh | — | 23.22 | 87.36 | 84.4% | 29.31–31.35 | 52.7% | 0.00–2.01 | ok |
| 11 | Balanced | Retry | 1502.70 | 10.00 | 60.14 | 100.0% | None | 100.0% | None | ok |
| 12 | Interactive | Fresh | — | 5.80 | 60.20 | 100.0% | None | 99.7% | None | ok |
