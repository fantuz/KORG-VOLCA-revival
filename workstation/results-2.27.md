# Studio 2.27 · Scene launches, MONOTRIBE preservation and timing

[Try Ribbon Relay](https://fantuz.github.io/KORG-VOLCA-revival/#ribbon) · [Illustrated walkthrough](guide-2.27.md) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.27.0) · [Timing data](timing-2.27.json) · [Installation receipts](installations-2.27.json)

## Hear and recover the original set

Choose **Load**, then **Play**. Stop and open **Monotribes → Live original** to compare the Studio arrangement with the saved Live performance. Select a single pattern or the 12-second chain. The original preserves both units, including sounds that happen to be silent. Studio edits stay separate. Save a Live set before detaching the original.

![Studio preview of the original two-unit performance](original-2.27.png)

The public site exported a Live set, a Studio project, a Project MIDI file and a WAV. The [offline checker](../recovery/monotribe_original.md) verified the original data and pattern playback from both project formats. Opening the saved original in Live reproduced the same 39,218-byte set byte for byte. A separate [browser test](test_tribe_original_ui.cjs) compared WAV bytes with a reference driven by the virtual sequencer. Both paths share a sound renderer. Ordinary MIDI tracks alone cannot recover that source.

The [hardware evidence review](../recovery/research.md) adds external audio, clock polarity, noise-driven sample and hold and startup settings to the information worth keeping for each physical unit. Neither MONOTRIBE was read, written or restored. A matching simulator render cannot prove independent recovery of an instrument.

## Change scenes under clock

In [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html), use **Turn** for eight steps or **Pattern** for 32. A launch may wait for an active overdub or for the next safe boundary. It preserves the saved order. See the [recording and timing rules](../monotribe/scenes.md).

The local and published runs covered **256 turns** in total. Both used simulated MIDI and a muted audio graph. The two public passes produced these results under competing main-thread work.

| Clock on Pages | Turns | Cue requests | Wrong pitches | Missed samples | Attack error p95 / peak, ms | Longest near-silence, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Internal | 64 | 33 | 0 | 0 | 4.901 / 5.055 | 0.042 |
| Incoming | 64 | 33 | 0 | 0 | 8.635 / 10.964 | 0.042 |

Internal clock interval error was 0.335 ms at the 95th percentile and 0.672 ms at peak. Incoming clock produced no clock echoes. These numbers describe requested MIDI times in a test browser. They cannot measure a physical interface, analogue sync or speaker output.

## Read input timing

The [jitter panel](../monotribe/calibration.md#measure-input-jitter) distinguishes variation between clock timestamps, browser dispatch delay and the displacement of notes relative to the clock. In **Try example**, the notes are 4 ms late. The separate 6 ms dispatch figure should not be applied as an input correction. The meter leaves calibration alone.

The public panel passed simulated input, replacement, summary privacy and three display widths in Chromium and Firefox. Local Playwright WebKit on Windows lacked `AudioContext`. Its example worked, and the full panel test passed with a mock audio context. That extra check establishes UI behavior only. The separate [hosted Studio web run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342705604) exercised the deployed Studio app with audio in Chromium, Firefox and WebKit on Linux. No test here establishes physical Web MIDI support.

## Short Studio trials

All **1,600 attacks** appeared in **192 trials** across the four hosts. No voice missed its scheduling deadline. No transport restarted. The same job tested each desktop package and Chromium. Linux and Windows each ran two package formats. Counts combine Live, Balanced and Stage. The last column estimates the median time from action to recorded audio for Live alone. It includes startup work. A microphone or loopback cable would measure a different path.

| Host and log | Trials | Attacks / expected | Late voices | Restarts | Peak residual, ms | Live median to audio, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Apple silicon · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158617770791) | 18 | 136 / 136 | 0 | 0 | 0.287 | 217.34 |
| [Apple silicon · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158617770791) | 18 | 136 / 136 | 0 | 0 | 0.289 | 148.16 |
| [Intel Mac · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158617770804) | 24 | 256 / 256 | 0 | 0 | 0.295 | 194.53 |
| [Intel Mac · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158617770804) | 24 | 256 / 256 | 0 | 0 | 0.295 | 280.73 |
| [Windows · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158617770737) | 36 | 272 / 272 | 0 | 0 | 0.295 | 69.6 |
| [Windows · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158617770737) | 18 | 136 / 136 | 0 | 0 | 0.295 | 71.55 |
| [Linux · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158617770128) | 36 | 272 / 272 | 0 | 0 | 0.295 | 67 |
| [Linux · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158617770128) | 18 | 136 / 136 | 0 | 0 | 0.295 | 69.15 |

In [2.26](results-2.26.md), Intel Chromium reported 20 late voices and one restart in the short trials. This run was cleaner, but the Intel Chromium median to audio increased from 165.20 to 280.73 ms. Hosted runs vary. No short Intel trial needed the new roll protection. The count was four protected steps on Apple silicon desktop. A single successful run cannot establish the effect of the code change.

The [controlled replay](mac-timing-2.27.md) kept the original 2.26 Intel incident and varied scheduler phase. The model went from 19 to two late voices and from one restart to zero. The two remaining misses exceed the 400 ms queue limit. Reading further ahead also means a late edit can wait until the following pass.

## One-minute rehearsals

All eight runs captured every marker, **1,280 in total**. Each dense arrangement schedules 5,504 voices. Reference runs play only the 160 markers. Residual measures the largest timing displacement after accounting for a common offset. The last column measures a different problem. Positive values indicate that less audio time elapsed than wall time.

| Host | App | Load | Attacks / expected | Late voices | Restarts | Largest gap, ms | Peak residual, ms | Wall minus audio, ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Apple silicon | Electron | dense | 160 / 160 | 0 | 0 | 93.2 | 0.285 | 137.6 |
| Apple silicon | Chromium | dense | 160 / 160 | 0 | 0 | 150.2 | 0.285 | 1347.9 |
| Apple silicon | Chromium | reference | 160 / 160 | 1 | 1 | 355.6 | 249.068 | 684.2 |
| Intel Mac | Electron | dense | 160 / 160 | 0 | 0 | 215.6 | 0.295 | 1841.7 |
| Intel Mac | Chromium | dense | 160 / 160 | 0 | 1 | 576.3 | 97.098 | 2897.6 |
| Intel Mac | Chromium | reference | 160 / 160 | 0 | 0 | 295.9 | 0.249 | 1350.7 |
| Windows | Chromium | dense | 160 / 160 | 0 | 0 | 37.8 | 0.295 | 0.2 |
| Linux | Chromium | dense | 160 / 160 | 0 | 0 | 44.3 | 0.295 | -0.8 |

- **Apple silicon Chromium, reference.** At step 183 a 355.6 ms gap left playback 214 ms late. The scheduler shifted the remaining score by 249 ms. One probe missed that revised deadline by 61 ms. All markers were present, with a peak residual of 249.068 ms.
- **Intel Chromium, dense.** At step 416 the callback gap was 409.9 ms and entry was 61.966 ms late. The 96.966 ms shift left enough time for the voices. The largest observed gap, 576.3 ms, was a different callback. Counting only late voices would hide the restart.
- **Desktop.** Neither Mac application restarted. The Apple silicon dense clock difference fell from 524.9 ms in 2.26 to 137.6 ms here. Intel desktop still lagged by 1,841.7 ms, up from 1,806.6 ms. Both Mac browsers lost more time under dense load than in 2.26. For a Mac rehearsal, start with the desktop app and measure your own setup before relying on external sync.

Keep [callback stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/57#issuecomment-7994614730) and [audio clock stability](https://github.com/fantuz/KORG-VOLCA-revival/issues/170#issuecomment-7994616658) under review. The next comparison should repeat both engines under the same input schedule and capture the active lookahead at each restart. Neither wall-clock loss nor a callback delay alone explains a specific voice miss.

## Windows Setup

The [first job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158626229074) correctly refused to overwrite a busy app. After the old version exited, the installed executable remained busy through the two-second test limit. Follow-up samples returned Windows sharing code 32 through 5,000 ms. The first successful exclusive read was at 5,250 ms. The editor and metadata were available immediately. The [recorded observations](windows-lock-2.27.json) start 13 ms after the reported exit and cannot identify the process responsible.

The job failed. Later reads cannot turn that failure into a passing installation receipt. The [independent Windows run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51346632336/job/158631364773) repeated the ten Setup phases with the original installer. All seven observed exits released the three files within 46 ms of exit on that host. The [Windows investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/171#issuecomment-7994817315) remains open.

## Builds and installation evidence

[Build revision](https://github.com/fantuz/KORG-VOLCA-revival/commit/9e6ebb08e193a97c93cffad81d5beab70aee2ae8) · [Release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198) · [Browser checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342705604) · [Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342700221)

Each build host ran 83 Python and 536 JavaScript tests. The four builds agreed on the offline ZIP. A separate local extraction verified all 190 internal hashes and exercised playback, file exchange, scene changes and the input meter.

[macOS 26 · ARM64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158645826272) · [macOS 15 · Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158626229921) · [Linux](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158626229128) · [Windows setup](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158643622973) · [Windows portable](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158626229054)

The [first macOS 26 job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198/job/158626229114) expired in the GitHub queue without a runner. Its retry used the same Apple silicon image. Five successful installation jobs cover six native packages. Windows Setup passed on a fresh runner after the failed check above. The same runner performed the full upgrade sequence, including the busy-file refusal. Installation checks used disposable projects, then upgraded from 2.26, interrupted the driver after closing the application, rolled back, retried, restarted and removed the app. They checked project, recovery draft, checkpoint, sample and Project MIDI data. An interrupted test driver does not simulate a power failure during a disk write.

The [supplementary run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51346632336) tested the same Apple silicon DMG on macOS 15 and repeated Windows Setup. The [receipts](installations-2.27.json) keep these results separate. Their dispatch commit identifies the independent workflow. Their tested revision and package hashes match the release. The [read-only staging job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51342699198) matched the primary receipts with all six packages and the browser ZIP. The [maintainer handoff](../desktop/RELEASE.md#verified-handoff-in-227) reproduced the inventory and checked the upload against the original bytes. GitHub initially omitted the new draft from the list. After confirming the draft ID, the second invocation resumed that draft. The helper on main now retries delayed reads automatically.

Keep the source set and project before upgrading. Windows and Linux packages lack publisher signatures. Mac builds use ad hoc signing without notarization. Keep system protections enabled and consult the [installation guide](distribution.md). No instrument firmware was included or installed.
