# Studio 2.13 on Windows, macOS and Linux

[Interactive guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.13/) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.13.0) · [Tested source](https://github.com/fantuz/KORG-VOLCA-revival/tree/f5666a57ab82f73633022b3341f2a75c60e612fd) · [2.12 measurements](results-2.12.md)

## What changed after 30 seconds

The 2.13 desktop app's default **Interactive** request brought the silent minute much closer to real time on both hosted Macs. On the same Apple silicon machine, two runs took **116.21 and 109.83 seconds in 2.12** and **63.33 and 60.14 seconds in 2.13**. The second half improved from 35.9–38.2% to 98.1–99.9% of elapsed time. All four runs detected 160/160 markers and reported no late voices or restarts. Two [Chromium tests timed out](#incomplete-apple-silicon-attempts).

The earlier [2.12 comparison](results-2.12.md#comparing-the-installed-mac-apps-on-one-host-per-architecture) on Apple silicon took 115.89 seconds for 60.11 seconds of audio. The split across the minute matters. In that run, the clock progressed at roughly 100% for three blocks and at about 35% in each of the last four. A short test or a count of note attacks would have missed this.

Chromium's [output device implementation](https://github.com/chromium/chromium/blob/main/content/renderer/media/renderer_webaudiodevice_impl.cc) sets a 30-second threshold for silence. Its [destination handler](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/modules/webaudio/realtime_audio_destination_handler.cc) distinguishes the Playback request from Interactive and Balanced when a processor pulls audio independently. An [unconnected processor output](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/modules/webaudio/audio_worklet_handler.cc) is one way a processor enters this state. These implementation details motivated the experiment. They are not a browser guarantee.

The [timing recorder](recorder.js) now consumes its stereo input directly, with zero outputs. The separate monitor stays at zero gain. Normal song playback and recording keep their audio path. Studio does not change tempo or inject a signal into the speakers to keep a clock active. This fixes a measurement problem only to the extent shown in the tests below. **Audible output speed, physical MIDI latency, sleep recovery and a particular Mac interface require separate checks.**

### Same-host Mac apps

We verified [both disk images per architecture](mac-apps-2.13.json) against the public checksums, copied the apps, checked their local signatures and ran each app's own mixed-meter Live rehearsal twice. The [workflow](../.github/workflows/studio-macs-213.yml) used one machine per architecture and reversed the order on the second pass. Each launch included shorter checks first. In 2.13, the extra Playback buffer control followed the default request in the first pass and preceded it in the second. All rows used **Live** transport. “Playback” names an audio buffer request, independent of Studio's transport.

Each half is four groups of four bars. Speed is the audio time divided by elapsed time over the whole half. **100%** means the two clocks advanced equally. Each minute contains 160 markers among 5,504 voices. A restart means that the scheduler had to choose a new time origin. Peak is the largest absolute residual for the recorded markers after alignment.

| Host | App | Pass | Buffer | Bars 1–16 | Bars 17–32 | Elapsed s | Audio s | Attacks | Late | Restarts | Peak ms |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Intel Mac | 2.13 | 1 | interactive | 97.7% | 99.9% | 60.84 | 60.11 | 160 | 0 | 0 | 0.295 |
| Intel Mac | 2.13 | 1 | playback | 99.5% | 60.6% | 79.85 | 60.12 | 160 | 0 | 0 | 0.295 |
| Intel Mac | 2.12 | 1 | interactive | 99.9% | 42.7% | 100.56 | 60.1 | 160 | 0 | 0 | 0.295 |
| Intel Mac | 2.12 | 2 | interactive | 99.7% | 41.2% | 103.11 | 60.1 | 160 | 0 | 0 | 0.295 |
| Intel Mac | 2.13 | 2 | playback | 99.3% | 47.5% | 93.54 | 60.12 | 160 | 0 | 0 | 0.295 |
| Intel Mac | 2.13 | 2 | interactive | 99.6% | 99.9% | 60.26 | 60.1 | 160 | 0 | 0 | 0.295 |
| Apple silicon | 2.12 | 1 | interactive | 92.5% | 35.9% | 116.21 | 60.11 | 160 | 0 | 0 | 0.285 |
| Apple silicon | 2.13 | 1 | interactive | 91.9% | 98.1% | 63.33 | 60.11 | 160 | 0 | 0 | 0.285 |
| Apple silicon | 2.13 | 1 | playback | 99.7% | 46.8% | 94.38 | 60.11 | 160 | 0 | 0 | 0.285 |
| Apple silicon | 2.13 | 2 | playback | 99.2% | 42.2% | 101.58 | 60.12 | 160 | 0 | 0 | 0.285 |
| Apple silicon | 2.13 | 2 | interactive | 100% | 99.9% | 60.14 | 60.1 | 160 | 0 | 0 | 0.285 |
| Apple silicon | 2.12 | 2 | interactive | 96.7% | 38.2% | 109.83 | 60.11 | 160 | 0 | 0 | 0.285 |

The same Intel Mac went from 100.56 and 103.11 seconds in 2.12 to 60.84 and 60.26 seconds in 2.13. Changing just the 2.13 buffer request to **Playback** brought the second-half slowdown back on both architectures, in both orders. Leave Interactive selected initially. Test a whole minute before relying on the short buffer comparison.

These same-host launches also included 36 short measurements per version on Apple silicon and 48 per version on Intel. Every trace aligned. Two voices were late on Intel in 2.12. The Apple silicon median time to first internal audio across the short tests increased from 552.2 to 651.4 ms. A steadier sustained clock does not imply a faster first note.

[Compare the eight blocks](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.13/) · [Mac jobs](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50575507529) · [Unresolved hardware checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

### Short output controls on 2.12

Before changing the recorder, we used the [same 2.12 editor](test_output_study.cjs) for a four-bar Live score in muted Chromium. We requested three latency settings on the normal output and compared them with an explicitly silent output. Each ran twice in reverse orders. Entries are the percentages of elapsed time that the audio clock advanced on each pass. These short tests are separate from the 2.13 app's clock-only comparison.

| Host | Interactive | Balanced | Playback | Explicit silent output |
| --- | ---: | ---: | ---: | ---: |
| Windows | 100.0 / 100.0 | 100.0 / 99.9 | 99.9 / 99.9 | 100.0 / 99.7 |
| [macOS 15 · Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50571742842/job/156045045933) | 99.9 / 100.0 | 99.9 / 100.0 | 100.0 / 99.8 | 41.2 / 37.7 |
| [macOS 26 · Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50571742842/job/156045046114) | 97.5 / 100.0 | 99.8 / 99.9 | 92.8 / 99.8 | 50.4 / 51.4 |
| [macOS 15 · Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50571742842/job/156045046087) | 99.1 / 98.4 | 99.2 / 99.9 | 99.7 / 100.1 | 42.8 / 40.3 |

The explicitly silent output ran at 37.7–51.4% on the Macs and close to real time on Windows. That is consistent with a difference in how the host schedules silent audio. It does not prove which backend a browser selected during any other trial. [Original observations](output-study-2.13.json).

### Try it with your own device

Choose **MIDI → Timing → Audio buffer → Compare buffers**. Leave the window visible during the six checks. Interactive remains the default. Select another request and choose **Apply buffer** to try it for this window. If you changed the request while audio was open, choose **Restore audio** afterwards. Rehearse a full minute with your usual output and check both halves before using it on stage. [Step-by-step guide](output-check.md).

## Editing a playing loop

[Keys, Kick and Beats](queued-phrases.md) can replace the notes of a queued step before the first attack. In the [controlled browser test](test_queued_phrases_ui.cjs) the 2.12 queue kept the 16 original sounds. The 2.13 queue contained the 12 requested by the new chord, roll and stutter settings. Six transitions into or out of MIDI or Overdub left the original queue untouched. The test observed locally scheduled voices. No external instruments participated.

We also tested single-note edits in four two-minute Live sessions on Windows in muted Chromium, in the order below. Both versions played **137/140** additions on the first pass and silenced **140/140** removals. The three missed 2.13 additions arrived 14.7 ms before the beat, after the scheduler had read the step. They played on the next pass. The six missed attacks across both editions were all within 15 ms of the beat. This study shows no overall gain for single notes. The change above concerns multi-voice edits.

| Session | Same-pass additions | Already read, before beat | Removals silenced | Next pass | Controls |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2.13 · 1 | 67/70 | 13/16 | 70/70 | 70/70 | 31/31 |
| 2.12 · 1 | 69/70 | 17/18 | 70/70 | 70/70 | 31/31 |
| 2.12 · 2 | 68/70 | 18/20 | 70/70 | 70/70 | 31/31 |
| 2.13 · 2 | 70/70 | 15/15 | 70/70 | 70/70 | 31/31 |

The six-millisecond cutoff protects the time needed to prepare an attack. It does not guarantee the latest acceptable click. See [the raw observations](edits-2.13.json) and [the recording test](test_edit_latency_ui.cjs).

## Reconnect MIDI

While a driver is opening devices, **Apply routing** becomes **Cancel opening**. A port that disappears, changes reported identity or returns as a different object invalidates the attempt. A driver reply can arrive late. Studio checks ownership before closing a late port. Review and apply the route again before enabling Overdub or resuming external transport.

The [browser check](test_reconnect_ui.cjs) simulated three ports, a metadata change, a replacement, a brief loss and delayed driver responses. [Unit tests](test_multi.cjs) check partial acquisition and stale completion. Matching IDs and names are insufficient to establish physical identity. [Reconnection guide](reconnect.md).

## Extended rehearsals on build machines

Eighteen complete rehearsals detected all **2,880 markers**. The macOS 26 Balanced desktop run had seven late voices, one restart and a 349.1 ms scheduler gap. That did not recur in the matched desktop Live runs above. The third macOS 15 attempt completed both Chromium workloads, with 60.42 seconds elapsed for the full score. Its [two earlier timeouts](#incomplete-apple-silicon-attempts) remain part of the evidence.

Each row covers 32 bars with 160 probes. The standard workload uses 23 parts and 5,504 voices including the probes. **Electron** is the packaged desktop app. Other rows use Chromium. A **probes only** row omits the backing parts. The control ran after the main score on the Balanced hosts and before it on the Live hosts. **F/V** counts four-bar blocks with focus and visibility respectively, each out of eight. A complete recording can still have late voices, a long wake gap or slow clock progress. Measure those separately.

| Host and test | Mode | Elapsed s | Audio s | F/V | Attacks | Late voices | Restarts | Peak ms | Gap ms | Status |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Local Windows x64 | balanced | 60.22 | 60.22 | 8/8 | 160 | 0 | 0 | 0.285 | 64.2 | ok |
| Local Windows x64 | stage | 60.2 | 60.2 | 8/8 | 160 | 0 | 0 | 0.285 | 58.7 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 8/8 | 160 | 0 | 0 | 0.295 | 34.6 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 8/8 | 160 | 0 | 0 | 0.295 | 39.1 | ok |
| Apple silicon | balanced | 61.36 | 60.21 | 8/8 | 160 | 0 | 0 | 0.285 | 148.2 | ok |
| Apple silicon Electron | balanced | 62.19 | 60.31 | 0/8 | 160 | 7 | 1 | 98.157 | 349.1 | ok |
| Apple silicon probes only | balanced | 61.16 | 60.14 | 8/8 | 160 | 0 | 0 | 0.285 | 127.1 | ok |
| Intel Mac | balanced | 60.39 | 60.21 | 8/8 | 160 | 0 | 0 | 0.295 | 115.8 | ok |
| Intel Mac Electron | balanced | 62.29 | 60.22 | 0/8 | 160 | 0 | 0 | 0.295 | 320.3 | ok |
| Intel Mac probes only | balanced | 60.33 | 60.19 | 8/8 | 160 | 0 | 0 | 0.249 | 104.2 | ok |
| Ubuntu x64 | live | 60.11 | 60.11 | 8/8 | 160 | 0 | 0 | 0.295 | 25.7 | ok |
| Windows x64 | live | 60.11 | 60.11 | 8/8 | 160 | 0 | 0 | 0.295 | 27.4 | ok |
| Apple silicon | live | 60.42 | 60.11 | 8/8 | 160 | 0 | 0 | 0.285 | 72.7 | ok |
| Apple silicon Electron | live | 60.17 | 60.11 | 0/8 | 160 | 0 | 0 | 0.285 | 44.5 | ok |
| Apple silicon probes only | live | 61.59 | 60.14 | 8/8 | 160 | 0 | 0 | 0.285 | 84.6 | ok |
| Intel Mac | live | 60.52 | 60.1 | 8/8 | 160 | 0 | 0 | 0.295 | 304 | ok |
| Intel Mac Electron | live | 60.4 | 60.11 | 0/8 | 160 | 0 | 0 | 0.295 | 139.2 | ok |
| Intel Mac probes only | live | 60.57 | 60.11 | 8/8 | 160 | 0 | 0 | 0.295 | 72.7 | ok |

[Block measurements](rehearsals-2.13.json) · [Importable rehearsal](../docs/studio-2.13/Rehearsal-2.13.json) · [Open Mac investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

### Incomplete Apple silicon attempts

Two macOS 15 jobs reached the same 150-second Chromium timeout on different workloads. Both used the default buffer. Testing each load separately matters.

| Attempt | Desktop elapsed | Browser probes only | Browser 23 parts |
| --- | ---: | --- | --- |
| [First](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573025071/job/156049107261) | 61.11 s | Bars 16, 23 and 32 at 30, 60 and 150 s. Timed out. | Did not start |
| [Second](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573025071/job/156057569521) | 60.15 s | 61.08 s, 160/160 markers | Bars 7, 16 and 27 at 30, 60 and 150 s. Timed out. |

Neither timeout produced a finished recording. Each job's 36 shorter measurements aligned. [Partial observations and progress samples](timeout-2.13.json) are separate from the two complete rounds to avoid double counting reruns. We retained the original timeout and retried on the same revision. The [browser clock investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) remains open.

## Short timing tests

Both editions detected all 3,200 markers. Across 72,672 voices in each edition, late voices fell from **86 to 13** and scheduler restarts from **two to zero** in these short studies. Live's largest aligned residual fell from **128.073 to 0.295 ms**. The largest 2.13 residual was 22.39 ms in Balanced on the Apple silicon desktop. The remaining twelve late voices occurred on Intel in Live. The browser alone had six late voices compared with four previously. These observations vary with host load and exclude the extended rehearsals.

Each edition has two hosted rounds of 96 paired sets on four host types. The desktop and browser rows split the same observations by engine. The mode rows split them by scheduling choice. Peak is the largest absolute residual after removing the common offset of an aligned trace. Gap is the longest scheduler delay. Host loads and virtual audio devices vary between rounds. The 2.12 baseline retains its original timing data.

| Version | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.12 | all | 384/384 | 383 | 3200/3200 | 86/72672 | 2 | 160.544 | 929.4 |
| 2.12 | desktop | 228/228 | 227 | 1872/1872 | 82/41952 | 2 | 160.544 | 929.4 |
| 2.12 | browser | 156/156 | 156 | 1328/1328 | 4/30720 | 0 | 80.499 | 141.9 |
| 2.12 | Balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 1 | 160.544 | 423.6 |
| 2.12 | Live | 152/152 | 151 | 1360/1360 | 57/29416 | 1 | 128.073 | 929.4 |
| 2.12 | Stage | 40/40 | 40 | 240/240 | 29/6920 | 0 | 137.619 | 327.9 |
| 2.13 | all | 384/384 | 384 | 3200/3200 | 13/72672 | 0 | 22.39 | 204.8 |
| 2.13 | desktop | 228/228 | 228 | 1872/1872 | 7/41952 | 0 | 22.39 | 204.8 |
| 2.13 | browser | 156/156 | 156 | 1328/1328 | 6/30720 | 0 | 0.295 | 101.3 |
| 2.13 | Balanced | 192/192 | 192 | 1600/1600 | 1/36336 | 0 | 22.39 | 143.7 |
| 2.13 | Live | 152/152 | 152 | 1360/1360 | 12/29416 | 0 | 0.295 | 204.8 |
| 2.13 | Stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 134.1 |

## Same-machine comparisons

The three studies alternated 2.12, 2.13, 2.13 and 2.12 in Chromium. Intel tested dense and sustained music. Windows compared sustained playback. The separate button test used eight openings in counterbalanced order with four observations per edition and condition. These small samples describe specific runs. The button times include software setup and are measured at the first internal signal.

On the first Intel host 2.12 reported 59 late voices and two restarts in 16 captures, with a 1,114.1 ms scheduler gap. All three affected captures used the dense score. Studio 2.13 reported no late voices on that host. The second host reversed the comparison. There were none on 2.12 and four late voices on 2.13 during a sustained Balanced take with a 464 ms gap. A separate 2.13 Live take detected all 20 attacks but had an offset trace. Each edition detected 208/208 attacks per host. Peak residual on aligned 2.13 takes was 0.295 ms. These runs do not establish a general speedup.

| First signal, median ms, 2.12 → 2.13 | Windows | Intel Mac | Intel repeat |
| --- | ---: | ---: | ---: |
| Play · sparse · cold | 260.0 → 275.6 | 590.2 → 436.6 | 458.3 → 463.3 |
| Play · dense · cold | 326.1 → 350.1 | 604.8 → 592.1 | 555.6 → 550.6 |
| Play · sparse · pre-opened | 43.6 → 43.5 | 42.7 → 42.6 | 42.5 → 42.7 |
| Play · dense · pre-opened | 137.0 → 136.4 | 135.4 → 135.2 | 135.3 → 135.5 |
| Record · dense · cold | 394.6 → 330.1 | 574.7 → 512.2 | 656.1 → 626.1 |

All twelve trials with an injected 116.1 ms minimum first setup delay engaged the opening guard and detected six attacks apiece. No voice was late, the reported shift was zero and the largest residual was 0.283 ms. This test isolates a specific delay before playback. It does not cover gaps while the score is playing.

Under **MIDI → Timing → Compare saved timing**, load one comparison into A. Choose **Compare editions in A**. The separate click and fault files are for inspection.

| Comparison | Data |
| --- | --- |
| Hosted machines | [First round](../docs/studio-2.13/Hosted-2.12-vs-2.13.json) · [Repeat](../docs/studio-2.13/Repeat-2.12-vs-2.13.json) |
| Same-machine trials | [Intel](../docs/studio-2.13/Intel-2.12-vs-2.13.json) · [Intel repeat](../docs/studio-2.13/Intel-repeat-2.12-vs-2.13.json) · [Windows](../docs/studio-2.13/Windows-2.12-vs-2.13.json) |
| Clicks and injected delay | [Windows clicks](../docs/studio-2.13/First-note-Windows.json) · [Intel clicks and all injected trials](clicks-2.13.json) |


## Installation and rollback

Two builds each supplied six packages to five independent installation jobs. The Windows setup job now has six visible steps and saves progress before each subsequent visit. The portable ZIP still has its own required receipt. The installer check covers preparation, clean installation and removal, a saved 2.12 profile, upgrade and interruption of the test driver, rollback and retry. The release check requires all six steps, six confirmed application exits, matching profile digests and preserved project data.

| Platform | Exercise | Release | Repeat |
| --- | --- | --- | --- |
| Windows x64 setup | Upgrade the per-user copy | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573023232/job/156071325946) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573025071/job/156070208177) |
| Windows x64 portable | Replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573023232/job/156056822232) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573025071/job/156070208198) |
| macOS Intel | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573023232/job/156056822219) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573025071/job/156070208175) |
| macOS Apple silicon | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573023232/job/156056822208) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573025071/job/156070208176) |
| Ubuntu amd64 | Upgrade the DEB and replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573023232/job/156056822310) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573025071/job/156070208149) |

### Two interrupted Windows attempts

The [first 2.13 setup job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573023232/job/156056822278) stopped reporting progress at **Roll back Windows and verify the restored profile**. GitHub still showed the step running more than ten minutes after 03:26:24 UTC, beyond its eight-minute limit. No rollback checkpoint or downloadable job log was available then.

The four stored logs match, each extending the previous one. Preparation took 1.64 s, clean setup 15.58 s, seeding 10.11 s and upgrade 10.97 s. The exit log confirms 2.12 closed after seeding and 2.13 closed after both open and restart. This identifies the last completed operation. It cannot distinguish a runner loss from a fault inside rollback. The [portable job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573023232/job/156056822232) passed separately.

GitHub marked that job cancelled. The [second attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573023232/job/156064586918) completed rollback in 15.64 s, verified the restored profile and closed 2.12. We requested cancellation after ten minutes without a result from the last step, which covers retry, restart and removal. Neither incomplete attempt contributed a successful receipt. The [checkpoint and exit data](windows-2.13.json) preserve both attempts separately from the two complete rounds.

The accepted setup jobs each retained all five intermediate checkpoints. We verified each saved journal as an exact prefix of its own final log and checked all six exits in order for setup and portable in both rounds. These successful runs do not explain the two Windows stalls.

The [test protocol](../desktop/install_check.md) intentionally interrupts the driver after the first close. It does not simulate power loss during file writes or migrate a personal installation. Keep backups. The desktop packages lack publisher signatures and the Mac apps lack notarization. [Receipts](installations-2.13.json) · [Installation guide](distribution.md) · [Windows follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

## Preservation and reproducibility

Two fictional Bass reports each list 8,064 panel bytes as read. A position-by-position comparison finds only 7,936 in common, with 256 differing positions. The [offline comparison](../recovery/coverage_compare.md) handles both Bass and Keys and preserves unknown ranges and conflicts. It compares declarations without reading a chip or proving the contents of any backup. [Physical recovery remains open](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

The release checkpoint passed **537 Python and 430 Node tests** locally. [Nine archived and current editors](rc-continuity.md) passed continuity checks, including both 1.0 release candidates. [Run the evidence checks](../DEVELOPMENT.md#studio-213-checks) to review the measurements without installing anything.

[release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573023232) · [repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573025071) · [web](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573026911) · [recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573011936) · [Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573029013) · [Intel repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50573031084)
