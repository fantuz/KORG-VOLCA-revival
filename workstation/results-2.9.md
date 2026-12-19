# Studio 2.9 upgrade and timing results

[Download 2.9](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.9.0) · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Try the exercises and download the studies](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.9/)

## What survived an update?

The [release run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998) and [independent rebuild](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689) each installed and removed the six packages on fresh hosts. Each host then installed its corresponding public 2.8 downloads and upgraded them at the same path. The checks used an explicit temporary profile for each pair. The installer and the portable copy had separate tests.

| System | Method | Release | Repeat |
| --- | --- | --- | --- |
| Windows x64 | Install over the per-user copy and replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998/job/155935202950) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155936732103) |
| macOS Intel | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998/job/155935202636) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155936731844) |
| macOS Apple silicon | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998/job/155935202780) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155936731955) |
| Ubuntu amd64 | Upgrade the DEB and replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998/job/155935202770) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155936731948) |

The [test driver](../desktop/upgrade.cjs) created a draft named **Earlier rehearsal**, stored a checkpoint and saved a different song named **Saved performance** as Project MIDI. On 2.9 it checked the earlier draft byte for byte before importing the separate song. All three embedded samples, the checkpoint digest and the exported Project MIDI still matched on restart. The separate project survived removal.

The same Windows and Linux builds also passed an [independent upgrade check](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50535577367) while the Mac builds queued. Use the **release** section of the [installation and upgrade receipts](installations-2.9.json) to match actual downloads against their tested hashes. Each source digest matches a [2.8 receipt](installations-2.8.json). The repeat tested a second build of the same source. The [stage check](../desktop/stage.py) requires clean and upgrade results.

**Before updating**, save your own project, recordings and set separately. These tests cover specific hosted images, synthetic data and explicitly selected profiles. Profile discovery, interrupted upgrades, real user collections, interactive prompts, browser quarantine and minimal Linux distributions are outside this check. Windows and Linux packages lack publisher signatures. Both Mac apps have ad hoc signatures without Developer ID or notarization. Keep OS protections enabled. [Upgrade instructions](distribution.md#browser-support-and-upgrades) · [Test procedure](../desktop/install_check.md) · [Signing issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/13)

## How soon did the first note arrive?

The [independent check](test_first_audio_ui.cjs) clicked **Play** or **Record set** on fresh pages in muted Chromium. A parallel worklet detected the first signal on the stereo master. A warm trial ran the audio clock for at least 550 ms before the first transport start. A cold trial created the clock after the click. Each computer ran the versions in order 2.8, 2.9, 2.9, 2.8, giving two observations per cell. The table reports the midpoint of those two readings in milliseconds. [Raw clicks](actions-2.9.json) · [Same Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50534008599/job/155926687932)

| Button · opening · audio clock | Intel Mac 2.8 | Intel Mac 2.9 | Windows 2.8 | Windows 2.9 |
| --- | ---: | ---: | ---: | ---: |
| Play · sparse · cold | 797.67 | 588.82 | 566.14 | 524.29 |
| Play · dense · cold | 592.79 | 617.79 | 536.59 | 522.54 |
| Play · sparse · warm | 42.62 | 42.77 | 42.64 | 42.84 |
| Play · dense · warm | 135.24 | 135.64 | 135.64 | 135.64 |
| Record · dense · cold | 639.04 | 632.24 | 549.59 | 517.29 |

Two trials per condition can show variation but cannot establish a general speed change. Studio now prepares the recording worklet during warm-up. Play still uses the same opening lead as 2.8. Dense first steps can take up to 93 ms longer than sparse ones on a warmed Balanced clock.

The new [first-signal reading](first-audio.md) anchors the recording request to the audio clock. The separate **notification** field includes time waiting for the message to run. Rendering ahead can put this notification before the estimated signal time. Neither reading includes a MIDI cable, instrument or speakers. The silent timing check begins at the start of each synthetic trial and measures the probe bus. The real button study above measures the master after a click. Keep those experiments separate.

On the first Intel Mac the 2.8 sparse cold starts ranged from 536 to 1,059 ms. The 2.9 dense cold starts were slower at the midpoint than 2.8 on that machine. With a warmed clock the dense opening was about 136 ms on both systems and in both editions. The Windows dense recording midpoint fell from about 550 to 517 ms, with overlapping individual readings. The [Windows sustained study](../docs/studio-2.9/Windows-2.8-vs-2.9.json) recorded all 160 probes in each edition without late setups or restarts.

## Could Studio still play the delayed roll?

In the [controlled experiment](stalls-2.9.json) the test delayed two callbacks and imposed a minimum of 319.274 ms for the setup of sustained step 56. This reproduces the pressure seen in an earlier [Intel Mac trace](stalls-2.9.md). Both versions played all 20 probes and scheduled all 668 extra voices in each trial.

| Machine and setup duration | 2.8 late voices per trial | 2.9 late voices per trial | 2.8 minimum margins in ms | 2.9 minimum margins in ms |
| --- | ---: | ---: | --- | --- |
| Intel Mac, 319.274 ms | 5, 5 | 0, 0 | −130.560, −124.755 | +55.200, +55.200 |
| Windows, 320 ms | 5, 5 | 0, 0 | −126.333, −118.333 | +63, +63 |

When the timer slows twice in quick succession, **Balanced** can queue busy local steps up to 400 ms ahead for one second. A last-second edit can miss a queued note. Live, Stage, external MIDI and armed note entry keep their previous behavior. This protection depends on seeing earlier delays. It cannot anticipate every isolated stall.

A [separate diagnostic](late-voices.md) checked all 688 voice setups in each mode. Injecting one late Beats Crash on step 47 produced a −70.167 ms setup margin while every probe and roll stayed on time. The [trace](voice-trace-2.9.json) demonstrates how to locate a future problem. The original untraced 2.8 event remains unidentified. Instrumented and controlled trials are excluded from ordinary counts.

## Ordinary playback on the same Intel Mac

In the [first comparison](../docs/studio-2.9/Intel-2.8-vs-2.9.json) both editions completed 16/16 takes with 208/208 detected attacks. Balanced peaked at 0.283 ms in both. Stage peaked at 0.272 ms in both. In Live, 2.8 peaked at 0.295 ms and 2.9 at 7.551 ms. The third sustained pair in 2.9 recorded eight late voice setups. Its opening took 29.025 ms against the 24 ms Live lead, shifting the probe by 5.025 ms. The new scheduling rule was inactive.

The [independent repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50535068825/job/155930002465) also recorded 208/208 attacks per version. Live peaked at 0.295 ms in both. One 2.9 Live voice was late at step 41 with −21.828 ms remaining. It was outside the new Balanced rule. Five voices ran late in one 2.8 Live trial. The [repeat timing data](../docs/studio-2.9/Intel-repeat-2.8-vs-2.9.json) keeps all takes, including two 2.8 trace warnings.

The controlled roll result repeated. Both 2.8 trials had five late voices and neither 2.9 trial had a late voice. Across both Intel experiments, the median cold dense Play estimate was 592.8 ms in 2.8 and 621.6 ms in 2.9. Warm medians were 135.4 ms in both, with four clicks per edition and condition. The cold difference deserves a larger study. [Repeat clicks and controlled trials](intel-repeat-2.9.json)

## Hosted desktop and browser tests

These two sets of four build jobs ran on independent machines. They exclude the separate same-host comparisons above, intentionally delayed runs and installation launches. The sustained column shows probes in the long score only. All workload totals are below.

### Release build

| Platform | Desktop complete | Chromium complete | Sustained detections | Worst desktop residual | Worst Chromium residual |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Linux x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998/job/155926437744) | 36/36 | 18/18 | 120/120 | 0.295 ms | 0.295 ms |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998/job/155926437942) | 36/36 | 18/18 | 120/120 | 0.295 ms | 0.295 ms |
| [macOS Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998/job/155926438027) | 18/18 | 18/18 | 80/80 | 0.289 ms | 0.291 ms |
| [macOS Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998/job/155926438157) | 24/24 | 24/24 | 320/320 | 0.295 ms | 0.295 ms |

### Independent rebuild

| Platform | Desktop complete | Chromium complete | Sustained detections | Worst desktop residual | Worst Chromium residual |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Linux x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155926447133) | 36/36 | 18/18 | 120/120 | 0.295 ms | 0.295 ms |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155926446856) | 36/36 | 18/18 | 120/120 | 0.295 ms | 0.295 ms |
| [macOS Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155926447149) | 18/18 | 18/18 | 80/80 | 6.906 ms | 0.289 ms |
| [macOS Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155926447087) | 24/24 | 24/24 | 320/320 | 0.295 ms | 0.295 ms |

| Both hosted runs combined | [2.8](results-2.8.md) | 2.9 |
| --- | ---: | ---: |
| Complete takes | 384/384 | 384/384 |
| Detected attacks | 3,200/3,200 | 3,200/3,200 |
| Confirmed trace alignment | 378/384 | 384/384 |
| Worst recorded residual | 0.295 ms | 6.906 ms |
| Late voice setups | 6/72,672 | 4/72,672 |
| Late roll voices | 5/35,776 | 0/35,776 |
| Transport restarts | 0 | 0 |

The first set of release jobs had no late voices. The second set accounted for all four late setups. In [Apple silicon desktop reference take 3](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155926447149), Balanced reached step 14 with −1.667 ms left after an 84.9 ms wake gap. Its last probe finished setup 7 ms late and recorded a 6.906 ms deviation. In [Intel Mac Chromium dense take 2](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533932689/job/155926447087), Live had three late setups outside the roll and marker trace. Neither case activated the new rule. The different host loads prevent attributing every difference to the release. See [open stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and [alignment tracking](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).

### From starting a test to the first recorded probe

| Internal timing test | Takes | Median in ms | 95th percentile in ms | Longest in ms |
| --- | ---: | ---: | ---: | ---: |
| Balanced reference | 80 | 456.324 | 792.774 | 1,692.974 |
| Balanced dense | 80 | 446.373 | 729.422 | 939.122 |
| Balanced sustained | 32 | 602.329 | 826.024 | 1,353.322 |
| Live, all workloads | 152 | 72.254 | 313.631 | 467.631 |
| Stage, all workloads | 40 | 492.667 | 759.817 | 798.217 |

The 95th percentile uses the nearest rank. All tests start a fresh context. The modes and hosts have different workload mixes. The new window was used on 728 steps in 44 Balanced takes. The [slowest first probe](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533929998/job/155926438157) came in the first Intel desktop reference trial. Arming took 1,651.7 ms. An otherwise well-spaced recording can hide a long initial wait. [Cold-start follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/165)

Use **MIDI → Timing → Compare saved timing** to inspect the [release](../docs/studio-2.9/Hosted-2.8-vs-2.9.json) and [repeat](../docs/studio-2.9/Repeat-2.8-vs-2.9.json) studies. The deployed editor reproduced all 20 comparison, start, roll and matched roll CSVs from the five guide files byte for byte. The 2.8 files have no action-to-signal measurement. [Reading the timing columns](timing_compare.md)

## Project continuity and recovery

- [Five released editors](continuity-2.9.json) produced identical Project MIDI and six matching sequence exports with 251 attacks. Studio 2.9 reopened the four earlier projects, including both original 1.0 release candidates. The 32-event loopback matched. Six-group and 23-part renders differed by at most one 16-bit unit. [Reproduction steps](rc-continuity.md)
- Local suites passed 481 Python and 368 Node tests. The [browser checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533983843) exercised standalone Studio and Pages. The illustrated guide was checked at seven widths.
- [Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50533912455) includes [the new service history review](../recovery/service_history.md). It records uncertain or inconsistent ordering across nine event pairs for the main and panel controllers of Bass and Keys. An orderly history alone cannot show that a device has been restored. [Physical evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) remains outstanding.
