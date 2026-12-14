# Studio 1.7 timing under load

[Release source](https://github.com/fantuz/KORG-VOLCA-revival/commit/70b3a0870461c8bd50f41e1f654f47bbfbd0164d) · [Packaged apps and Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304718513) · [Web checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304822898) · [Raw results](results-1.7.jsonl) · [Method](benchmark.md)

Studio detected **984 of 984 timing markers in 164 recordings**. Live missed 0 of 1,148 step deadlines and Balanced missed 1 of 1,148. The largest deviation from the median within any Live take was 0.345 ms. All 120 hosted takes on Windows, Linux, Intel Mac and Apple silicon finished without a late step, late voice or restart. One local Chrome recording in Balanced had a large delay. It is included below.

**Try it on your own computer.** Stop playback and disconnect MIDI. In **MIDI → Timing** choose **Reference**, then **Compare timing** and **Save results**. Repeat with **Dense**. Check the number of attacks, late steps, restarts and setup margins before comparing deviation. Use the same audio output for both editions.

## What changed

[Studio 1.6](results-1.6.md) lengthened only the first Live start on a new audio clock. Studio 1.7 keeps that 24 ms lead and the 12 ms lead for later starts. Balanced keeps its 35 ms lead. A severe timer gap or a tight setup margin now [extends the scheduling window](latency.md#what-happens-during-a-busy-passage) to 112 ms for four on-time steps. Queuing earlier can delay an edit to a note that is already scheduled.

In a [controlled replay](test_latency.cjs) of two successive timer gaps of 55 and 86 ms, Live missed 26 steps across 201 gap placements, down from 42 with this extension disabled. Balanced missed zero across 81 placements, down from nine. With a single unexpected 86 ms gap the extension made no difference in either mode.

Both workloads use the same 14 steps and six isolated reference attacks. A second mixer in each of the 68 dense recordings prepared 167 additional voices over 23 parts on the same audio clock. The arrangement includes a sample with stutters, FM, Modular and a scene change. The load mixer produced a signal in all dense runs, with 11,356 extra voice starts in total. Only the isolated notes contribute to attack timing.

## Deadlines and margins

The minimum setup margin and worst deviation are in milliseconds. A pressure guard counts a new period of extended lookahead. An on-time setup can follow a missed deadline if Studio has already moved the transport forward.

| Test | Workload | Mode | Takes | Markers | Late steps | Late setups | Guards | Restarts | Min margin | Worst deviation |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Hosted | Reference | Live | 40 | 240 | 0/560 | 0/240 | 16 | 0 | 3.683 | 0.249 |
| Hosted | Reference | Balanced | 40 | 240 | 0/560 | 0/240 | 19 | 0 | 14.683 | 0.276 |
| Hosted | Dense | Live | 20 | 120 | 0/280 | 0/3,460 | 14 | 0 | 3.683 | 0.249 |
| Hosted | Dense | Balanced | 20 | 120 | 0/280 | 0/3,460 | 10 | 0 | 14.683 | 0.276 |
| Local | Reference | Live | 8 | 48 | 0/112 | 0/48 | 0 | 0 | 22.833 | 0.345 |
| Local | Reference | Balanced | 8 | 48 | 0/112 | 0/48 | 0 | 0 | 35.000 | 0.418 |
| Local | Dense | Live | 14 | 84 | 0/196 | 0/2,422 | 0 | 0 | 19.000 | 0.345 |
| Local | Dense | Balanced | 14 | 84 | 1/196 | 0/2,422 | 1 | 1 | 35.000 | 164.091 |

## Browser and packaged app on each host

Each row shows the **largest deviation in milliseconds** from an individual recording’s median attack offset. Each hosted job tested the desktop app and Playwright Chromium on the same runner. Windows and Linux each launched two packages, and each Mac launched one. Each launch and hosted browser ran four reference pairs and two dense pairs. Local Windows browsers ran two pairs per workload, followed by a separate Chrome retest. The starting mode alternates. Every probe uses a new audio clock.

| Host | App | Live reference | Live dense | Balanced reference | Balanced dense |
| --- | --- | ---: | ---: | ---: | ---: |
| [Ubuntu 22.04 x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304718513/job/151706000201) | Desktop 45 | 0.227 | 0.227 | 0.227 | 0.227 |
| [Ubuntu 22.04 x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304718513/job/151706000201) | Chromium 151 | 0.227 | 0.227 | 0.227 | 0.227 |
| [Windows Server 2025 x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304718513/job/151705999968) | Desktop 45 | 0.227 | 0.227 | 0.227 | 0.227 |
| [Windows Server 2025 x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304718513/job/151705999968) | Chromium 151 | 0.227 | 0.227 | 0.227 | 0.227 |
| [macOS 15 Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304718513/job/151705999663) | Desktop 45 | 0.249 | 0.249 | 0.227 | 0.227 |
| [macOS 15 Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304718513/job/151705999663) | Chromium 151 | 0.249 | 0.249 | 0.227 | 0.227 |
| [macOS 26 Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304718513/job/151706000402) | Desktop 45 | 0.053 | 0.053 | 0.276 | 0.268 |
| [macOS 26 Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49304718513/job/151706000402) | Chromium 151 | 0.053 | 0.056 | 0.276 | 0.276 |
| Windows local | Edge 159 | 0.056 | 0.053 | 0.268 | 0.276 |
| Windows local | Chrome 159 | 0.053 | 0.053 | 0.276 | 164.091 |
| Windows local | Chromium 151 | 0.056 | 0.056 | 0.268 | 0.268 |
| Windows local | Firefox 153 | 0.345 | 0.345 | 0.418 | 0.418 |
| Windows local repeat | Chrome 159 | — | 0.056 | — | 0.276 |

## A 326.8 ms gap in Chrome

In the first local dense pair on Chrome 159, Balanced had a 326.8 ms timer gap. A step was 128.833 ms late. Studio restarted scheduling with its 35 ms lead, moving the later markers by about 164 ms. All six notes were present. The 164.091 ms deviation in this take measures that timing shift. The second pair and six follow-up dense pairs had no late steps or restarts. The largest Balanced deviation in the six follow-ups was 0.276 ms. These trials leave the cause of the gap unresolved. See [issue #57](https://github.com/fantuz/KORG-VOLCA-revival/issues/57).

The silent probe measures software recordings against offline audio. These figures exclude external MIDI, interface buffering and the time for sound to reach a listener. The different machines and small number of trials limit comparisons. A short test cannot establish which browser will be most reliable on stage.

## Reproduce the tables

From the repository root, run the commands below. The [summary tool](timing_summary.cjs) separates the workloads, including when both occur in one file. Arm time, offset and timer p95 are medians across completed recordings. The separate local retest remains labeled in the data.

```console
node workstation/timing_summary.cjs workstation/results-1.7.jsonl reference
node workstation/timing_summary.cjs workstation/results-1.7.jsonl dense
```
