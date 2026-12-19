# Studio 2.8 timing and clean installation results

[Download Studio 2.8](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.8.0) · [Interactive guide and study files](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.8/) · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/)

The clearest improvement was at the first chord. On one Intel Mac, a deliberately delayed start shifted the first probe by 84 ms in 2.7. The same delay fit inside the new scheduling window in 2.8. In ordinary playback, both editions already kept the worst Balanced deviation below 0.3 ms on that Mac.

## What changed for players

On the first internal start with **Balanced** and at least eight audible events on the opening step, Studio schedules voices earlier. It moves 93 ms from warm-up into setup. For a new audio context, 400 + 35 ms becomes 307 + 128 ms. Both target 435 ms. If the clock is already warm, the first sound can take up to 93 ms longer. Subsequent starts, sparse openings, Live, Stage, armed note entry, connected MIDI and external clock retain their existing behavior. See [the scheduling policy](latency.md#balanced-starts-in-studio-28).

All timing here uses synthetic audio. A residual describes the location of a recorded probe after removing the typical offset. A small residual can coexist with a slow start. We report the wait to arm, scheduling lead and first sound separately. None of these measurements includes a physical MIDI round trip, an external instrument or speaker latency.

## Repeating the comparison on one Intel Mac

[One job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50526022570/job/155901736940) checked the editor hashes and ran 2.7, 2.8, 2.8, 2.7 on the same Intel Mac in muted Chromium 151.0.7922.34 at 44.1 kHz. Each block swapped mode order within the dense Balanced/Stage and sustained Balanced/Live comparisons. [Workflow](../.github/workflows/studio-intel.yml) · [Ordinary measurements and traces](../docs/studio-2.8/Intel-2.7-vs-2.8.json)

| Ordinary runs | 2.7 | 2.8 |
| --- | ---: | ---: |
| Complete takes | 16/16 | 16/16 |
| Detected attacks | 208/208 | 208/208 |
| Confirmed trace alignment | 15/16 | 16/16 |
| Worst Balanced residual, 8 takes | 0.249 ms | 0.283 ms |
| Median Balanced arm time | 643.6 ms | 502.8 ms |
| Median Balanced lead | 35 ms | 128 ms |
| Median Balanced arm plus first detection | 685.074 ms | 637.222 ms |
| Worst Stage residual, 4 takes | 0.272 ms | 0.272 ms |
| Worst Live residual, 4 takes | 65.601 ms | 0.295 ms |

A single 2.7 Live take with a 409.2 ms timer gap accounted for all 21 late voice setups in this comparison. Live policy did not change. The two small samples cannot establish a general speed improvement.

### Controlled delay

The [test](test_opening_ui.cjs) held the first Balanced marker until at least 116.1 ms had elapsed from the opening step. The audio clock advanced 119.002 ms in each Intel trial. All four trials included 167 load voices and detected six of six probes. [Reproduction instructions](intel.md#controlled-audio-experiment) · [Raw controlled trials](injected-2.8.json)

| Same Intel Mac | 2.7 | 2.8 |
| --- | ---: | ---: |
| Actual first shift, both trials | +84.002 ms | 0 ms |
| Remaining setup margin | −86.905 ms | +6.095 ms |
| Worst residual, trial one | 86.519 ms | 0.283 ms |
| Worst residual, trial two | 86.508 ms | 0.283 ms |

A separate local Windows Chromium test at 48 kHz reproduced the effect, with controlled peaks of 84.681 ms and 0.060 ms respectively. In [ordinary Windows playback](../docs/studio-2.8/Windows-2.7-vs-2.8.json) both editions detected 160/160 probes without late setups or restarts. Each peaked at 0.289 ms in Live and 0.295 ms in Balanced. Median Balanced arm plus first detection was 577.188 ms in 2.7 and 583.079 ms in 2.8.

## Desktop and browser runs on four architectures

Each edition had two sets of hosted measurements on separate machines. The versions, host loads and virtual audio clocks can differ across jobs. Use the same-machine trials above for the controlled comparison. The tables below link to the 2.8 build jobs. Sustained detections count the long pattern only. Totals include all workloads.

### Release builds

| Platform | Desktop complete | Chromium complete | Sustained detections | Worst desktop residual | Worst Chromium residual |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Linux x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895/job/155901149276) | 36/36 | 18/18 | 120/120 | 0.295 ms | 0.295 ms |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895/job/155901149224) | 36/36 | 18/18 | 120/120 | 0.295 ms | 0.295 ms |
| [macOS Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895/job/155901149290) | 18/18 | 18/18 | 80/80 | 0.289 ms | 0.289 ms |
| [macOS Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895/job/155901149003) | 24/24 | 24/24 | 320/320 | 0.295 ms | 0.295 ms |

### Independent repeat

| Platform | Desktop complete | Chromium complete | Sustained detections | Worst desktop residual | Worst Chromium residual |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Linux x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155901187514) | 36/36 | 18/18 | 120/120 | 0.295 ms | 0.295 ms |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155901187186) | 36/36 | 18/18 | 120/120 | 0.295 ms | 0.295 ms |
| [macOS Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155901187422) | 18/18 | 18/18 | 80/80 | 0.289 ms | 0.289 ms |
| [macOS Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155901187606) | 24/24 | 24/24 | 320/320 | 0.295 ms | 0.295 ms |

| Across both hosted runs | [2.7 release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50522111760) and [repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50522246833) | [2.8 release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895) and [repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369) |
| --- | ---: | ---: |
| Complete takes | 384/384 | 384/384 |
| Detected attacks | 3,200/3,200 | 3,200/3,200 |
| Worst residual | 83.617 ms | 0.295 ms |
| Confirmed trace alignment | 370/384 | 378/384 |
| Late voice setups | 19/72,672 | 6/72,672 |
| Late roll voices | 0/35,776 | 5/35,776 |
| Transport restarts | 0 | 0 |

In 2.8 all 96 Intel Mac takes completed, with 1,024/1,024 probes detected. The [Intel Mac desktop repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155901187606) had two sustained Balanced takes with late setups. Run 2 had a 351.2 ms timer gap and five late roll voices at step 56, with the least margin at −136.365 ms. Run 4 had a 236.3 ms gap and one late voice. The probes stayed on time. [Stalls remain under investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/57).

Four traces had an offset and two could not be matched. Five warnings came from Intel Macs and one from Apple silicon. A recording can have the expected attack count without a reliable link between each marker and its detected sound. Keep those warnings separate from missed attacks. [Trace tracking](https://github.com/fantuz/KORG-VOLCA-revival/issues/118)

To inspect the [release](../docs/studio-2.8/Hosted-2.7-vs-2.8.json) or [repeat](../docs/studio-2.8/Repeat-2.7-vs-2.8.json), use **MIDI → Timing → Compare saved timing**. The [guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.8/) includes all four study files. The deployed editor reproduced the comparison, roll, matched roll and start CSVs for each study byte for byte. See [how to read the reports](timing_compare.md).

## Clean installations

The [release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895) and [independent rebuild](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369) each sent six packages to four fresh GitHub-hosted machines. Each installation job started separately from the build. The SHA-256 recorded in each release installation job matched the corresponding download on GitHub. Use **release** in [the receipt file](installations-2.8.json) for those hashes. The repeat checked a second build of the same source and may have different file hashes.

| System | Coverage | Release | Repeat |
| --- | --- | --- | --- |
| Windows x64 | Per-user setup, Start menu and uninstall, then portable ZIP | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895/job/155902837904) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155903840390) |
| macOS Intel | Copy from DMG, eject, check signature, launch and remove | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895/job/155902837976) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155903840439) |
| macOS Apple silicon | Copy from DMG, eject, check signature, launch and remove | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895/job/155902837890) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155903840451) |
| Ubuntu amd64 | Install and purge DEB, then extract and remove portable tar.gz | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525830895/job/155902837996) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155903840489) |

All twelve launches exercised the real app in muted test mode with a fresh profile. Each reopened Project MIDI, completed the 32-event internal loopback, rendered WAV and stems and checked 13 virtual restores and 10 rollbacks. After removal, the separately saved [Prism Circuit](../docs/Prism-Circuit.mid) project and original download were byte-for-byte intact. See [installation procedure and scope](../desktop/install_check.md).

These hosts come with development dependencies. Interactive prompts, browser quarantine, upgrades of existing profiles and minimal Linux systems remain untested. Windows and Linux downloads lack publisher signatures. Both Mac apps have ad hoc signatures without Developer ID or notarization. Keep system protections enabled. [Signing follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/13)

## Compatibility and recovery

- [Browser checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525833619) covered standalone Studio and Pages. The [continuity run](continuity-2.8.json) compared both original 1.0 candidates with 2.7 and 2.8. Project MIDI with 251 attacks and all six sequence exports matched. Studio 2.8 reopened all three prior copies. Group and part renders differed by at most one 16-bit sample unit. [How to repeat](rc-continuity.md)
- [Recovery checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525811945) used synthetic records. The new [Bass and Keys review](../recovery/cold_starts.md) distinguishes a reset from documented power removal on both boards. Neither a controller flag nor recalled patterns can establish a complete hardware restore. [Physical verification](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) remains open.
