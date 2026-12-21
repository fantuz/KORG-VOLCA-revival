# Studio 2.25 · Intel opening deadlines

[Use the Mac worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/intel.html) · [Paired data](intel-2.25.json) · [Hosted Intel run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857112744/job/156968878425) · [How to read the margins](phase-recovery.md#first-deadlines-in-225)

**Both editions aligned 31 of 32 takes on this Mac.** Each recorded 192 of 192 attacks with no restart. Studio 2.25 finished all voice setups on time. All eight Live reference starts used the six-node Bass reserve. The median margin for this group rose from 18.195 to 24 ms. Its smallest margin remained 18.195 ms. Neither edition reproduced the historical Intel desktop setup miss in these fresh browser trials.

## First probe ready margin

Each value is in milliseconds. The margin is the remaining audio time to the first probe's deadline when setup finished. More time gives the scheduler greater headroom. It can be positive even when a WAV trace cannot be aligned. Late voices count all voices in all steps, including the silent load. These tests do not measure speaker latency.

| Studio | Load | Mode | Lead | Minimum | Median | Aligned | Late voices |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 2.24 | Reference | Live | 24 | 18.195 | 18.195 | 8/8 | 0 |
| 2.25 | Reference | Live | 24 | 18.195 | 24.000 | 7/8 | 0 |
| 2.24 | Reference | Balanced | 35 | 3.073 | 30.647 | 8/8 | 0 |
| 2.25 | Reference | Balanced | 35 | 29.195 | 35.000 | 8/8 | 0 |
| 2.24 | Dense | Live | 44 | 14.975 | 44.000 | 7/8 | 10 |
| 2.25 | Dense | Live | 44 | 38.195 | 44.000 | 8/8 | 0 |
| 2.24 | Dense | Balanced | 128 | 119.293 | 123.647 | 8/8 | 0 |
| 2.25 | Dense | Balanced | 128 | 116.390 | 125.098 | 8/8 | 0 |

A zero duration between two audio-clock readings can mean both occurred within one clock update. Live reference setup took at most 5.805 ms in each edition. The sample is small, and complete editor versions changed between groups. Repeat on real outputs before attributing an improvement to a specific code change.

## Why two complete takes still have warnings

In **MIDI → Timing → Compare saved timing**, load the paired data and open **First attack & timer gaps → Unconfirmed starts**. Both exceptions were Live takes. Each reported six attacks outside all six original windows. The first detected signal in the WAV and its corresponding worklet time agreed. Neither trace was recentered. Both retain the alignment warning and omit per-step deviations.

| Check | 2.24 dense · 224a pair 2 | 2.25 reference · 225a pair 4 |
| --- | ---: | ---: |
| First worklet frame | 5,632 | 2,560 |
| Arm frame | 10,752 | 7,936 |
| WAV sample at first jump | 128 | 128 |
| Displacement before first attack, frames | +5,120 | +5,376 |
| WAV and graph onset, ms | 50.431 | 30.431 |
| Median scheduled time minus detection in WAV, ms | +109.686 | +115.511 |
| Same comparison on graph, ms | −6.414 | −6.394 |

The 2.24 take entered step 3 already 16.799 ms late after a 175.7 ms callback gap. The second probe was shifted 63.239 ms. All ten late voices in the study belong to that take. The 2.25 take had no late voice or restart. Its one 5,376-frame jump at sample 128 matches a pattern in the [archived 2.23 sustained take](phase-recovery.md#intel-alignment-in-224). Investigate the first worklet block and recorder arm together. The cause on the host remains unknown.

## Controlled replay

The [archived 2.24 desktop reference](results-2.24.md#exceptions) finished first voice setup 10.830 ms late. In a separate offline render at 44.1 kHz we held work before the first attack to 34.830 ms. Both editors produced the same results with the same six-note reference. Only the clock budget changed.

| Live budget | Clock target | Lead | First ready margin | First source shift | Peak deviation | Late voices |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Reference | 60 | 24 | −10.830 | +10.830 | 10.975 | 1 |
| Dense | 40 | 44 | +9.170 | 0 | 0.193 | 0 |

All four renders aligned. This model isolates the first deadline. It does not reproduce the original 13.356 ms peak exactly, predict how much work a real layered chord will need, or change the 24 ms lead for ordinary starts.

## Reproduce

The [comparison workflow](../.github/workflows/studio-intel-225.yml) used macOS 15 Intel, Chromium 151.0.7922.34, 44.1 kHz and muted output. The editor order was 2.24, 2.25, 2.25, 2.24. The last two blocks played dense first. Each block ran four pairs per workload in fresh pages and alternated which mode played first. The archived file adds job and edition labels to the collected rows. The block identifiers preserve the run order.

- [Studio 2.24](https://github.com/fantuz/KORG-VOLCA-revival/commit/1a509be870387a498df696bf9df1ea7bd09ca92c) used editor SHA-256 `1352def649e180d57949fa90dc1ca09d4c3b957f16bcf56ff7996bacdc137067`.
- [Studio 2.25](https://github.com/fantuz/KORG-VOLCA-revival/commit/a43d798246b1f812f00256e88c249d4db6449ed9) used editor SHA-256 `f340004b8aba2fe37d7b2544ebabae0e4f73b088dc1d07e3d26ef981f5a09466`.

Run `node workstation/intel225.cjs workstation/intel-2.25.json` and `node --test workstation/test_intel225.cjs workstation/test_intel_results225.cjs`. The [browser test](test_intel225_ui.cjs) also forces a timeout before the recorder is armed. Six deterministic timeout cases check the private timing path through the offline reference. A timeout keeps progress only and supplies no attack count. The original Mac timeout predates this feature.
