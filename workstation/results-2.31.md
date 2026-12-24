# Studio 2.31 · Release measurements

**24 December 2026** · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Downloads and checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.31.0) · [Build source](https://github.com/fantuz/KORG-VOLCA-revival/tree/0e4268c1f58e1bd6137e4e19c2ca7c51f96f76b0) · [Previous release](results-2.30.md)

All 2,880 timing markers arrived in the [release run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238). **21 voices missed their deadlines and two browser trials restarted.** All three incidents in the short tests ran on Intel Mac. In the full minutes, Intel Chromium scheduled five voices late and Apple silicon Chromium restarted on the reference score. The earlier release run had no late voices or restarts. Different machines ran the two builds. See [the same-host comparison](#two-versions-on-the-same-macs) before interpreting the difference.

## Using this release

* **Live playback.** Before playing, choose MIDI → Timing → [Warm up Play](mac-timing-2.31.md) to prepare the local output in silence. Ready means Studio has seen the clock move. Release audio returns to the cold path. For WAV recording use Prepare recording. Watching the wall clock alongside the audio clock can reveal an interruption even after the latest speed reading returns to normal.
* **MONOTRIBE.** Try a [saved scene](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html#scenes) or [compare three recordings](guide-2.31.md). A port without cancellation can leave a sustained note sounding through a browser stall. See [the receiver results](#scene-playback-and-clock-loss).
* **Upgrading.** Export projects and a separate Librarian backup first. Close Studio before replacing files. If Windows reports a file in use, wait for the lock to clear, then retry. Keep the backup. Desktop packages lack publisher signing and Apple notarization.
* **Scope.** Muted software audio, test projects, simulated MIDI ports and hosted machines. A marker is a measured timing probe. Neither its arrival nor a small fitted residual guarantees timely setup of every backing voice. These tests cannot measure the delay at the speakers or verify a physical restore.

## Release timing

The [short trials and minutes](timing-2.31.json) use the release build. Live times are action to first signal for the indicated set of Live trials, in milliseconds. The start measurement includes transport arming and the frame distance from arming to audio. The peak residual covers all modes. Each row groups one runtime on one runner.

| Host and job | Trials | Markers | Late voices | Restarts | Peak residual, ms | Live median, ms | Live max, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Apple silicon · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159316820556) | 18 | 136/136 | 0 | 0 | 0.287 | 162.258 | 217.771 |
| [Apple silicon · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159316820556) | 18 | 136/136 | 0 | 0 | 0.289 | 192.05 | 389.058 |
| [Intel Mac · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159316821010) | 24 | 256/256 | 16 | 0 | 38.481 | 214.893 | 271.856 |
| [Intel Mac · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159316821010) | 24 | 256/256 | 0 | 1 | 287.574 | 201.054 | 302.654 |
| [Windows · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159316820829) | 36 | 272/272 | 0 | 0 | 0.295 | 69.154 | 78.761 |
| [Windows · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159316820829) | 18 | 136/136 | 0 | 0 | 0.295 | 70.831 | 76.854 |
| [Linux · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159316820999) | 36 | 272/272 | 0 | 0 | 0.295 | 66.854 | 73.554 |
| [Linux · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159316820999) | 18 | 136/136 | 0 | 0 | 0.295 | 69.454 | 78.454 |

The Intel desktop had two sustained trials with late voices. In Balanced, 15 voices ran late after a 749.6 ms gap, with a worst margin of −104.596 ms. In Live, one voice missed by 0.348 ms. In Chromium a Balanced reference trial restarted after a 379 ms gap. The 192 trials captured 1,600 markers.

| Host | Runtime | Workload | Markers | Late voices | Restarts | Peak residual, ms | Largest gap, ms | Wall minus audio, ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Apple silicon | Electron | dense | 160/160 | 0 | 0 | 0.285 | 137.5 | 2304.4 |
| Apple silicon | Chromium | dense | 160/160 | 0 | 0 | 0.285 | 165.4 | 3952.9 |
| Apple silicon | Chromium | reference | 160/160 | 0 | 1 | 288.115 | 419.3 | 3093.5 |
| Intel Mac | Electron | dense | 160/160 | 0 | 0 | 0.295 | 607.3 | 5255.9 |
| Intel Mac | Chromium | dense | 160/160 | 5 | 0 | 0.295 | 490.8 | 3479.7 |
| Intel Mac | Chromium | reference | 160/160 | 0 | 0 | 0.249 | 147.4 | 532.3 |
| Windows | Chromium | dense | 160/160 | 0 | 0 | 0.295 | 40.5 | 5.1 |
| Linux | Chromium | dense | 160/160 | 0 | 0 | 0.295 | 38.3 | -0.9 |

Eight full minutes captured the other 1,280 markers. A positive last column means playback took longer than the elapsed audio time. On Apple silicon the previous dense minutes measured 195.7 ms on desktop and 902.1 ms in Chromium. On Intel they measured 505.3 and 240 ms. All four differences grew in this release run.

* **Intel Chromium, step 336.** After 445.7 ms between callbacks, only 20.143 ms of lead remained. The eleventh of 23 voices was ready 23.220 ms after step entry. The last setup took the elapsed time to 37.732 ms. The five late roll voices coincided with a fitted peak residual of only 0.295 ms.
* **Apple silicon Chromium, step 58.** The reference run had a 112 ms window and 168.5 ms to the next step. The next callback came 419.3 ms later, with the step 252.833 ms overdue on the audio clock. Balanced restarted 35 ms ahead, shifting the grid 287.833 ms. The [restart investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/279) concerns an unloaded step, outside the dense roll policy. The offline verifier reconstructs the shift from the clocks.

## Intel cold starts

The [button test](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551047071/job/159323029995) used fresh processes and profiles on one Intel Mac, with two sparse and two dense Live launches per pass in each runtime. Cold, warm, warm, cold order allows pairing within the same runtime and opening in either order. The [records](mac-2.31.json) include 32 valid observations, no uncertain taps and no restarts. This is a separate test from the release benchmark.

| Runtime | Start | Context, ms | Mixer, ms | First clock progress, ms | Wait on Play, ms | Preparation, ms | Play to audio, ms | Worst Play, ms | Prep + Play, ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | cold | 9.85 | 8.85 | 185.6 | 220 | 0 | 294.456 | 765.555 | 294.456 |
| Desktop | warm | 9.6 | 8.65 | 163 | 0.15 | 248.9 | 52.293 | 82.77 | 309.751 |
| Chromium | cold | 5.9 | 7.5 | 121.35 | 159.4 | 0 | 218.927 | 299.754 | 218.927 |
| Chromium | warm | 5 | 7.15 | 74.45 | 0.1 | 196.8 | 31.731 | 32.431 | 228.781 |

Columns are medians of eight starts except the maximum. Preparation and Play exclude time spent navigating the dialog. Some setup overlaps. The first progress observation is an upper bound. The clock was the largest wait in the slowest cold desktop trial, 677.7 of 765.555 ms.

* **Desktop.** Warm Play reached audio earlier in all eight pairs, by a median 239.767 ms. Splitting by cold-first and warm-first order gave 252.472 and 239.767 ms. Including preparation, the paired median cost rose 21.275 ms.
* **Chromium.** All eight pairs improved after pressing Play, by a median 186.700 ms. The two orders gave 219.350 and 171.950 ms. Including preparation, the paired median cost fell 0.839 ms.
* **Dense openings.** In warmed Chromium pass 2, ordinal 1, one of twelve voices was 5.025 ms late despite a first signal at 31.845 ms. All other openings met their deadlines. [Compare dense leads](https://github.com/fantuz/KORG-VOLCA-revival/issues/281) before reducing the default. The cold dense path uses 44 ms of lead and a 40 ms minimum clock age. A warmed start and a cold sparse start use 24 ms and 60 ms.

Preparing early moves most of the wait ahead of Play. It has little value for someone who needs to press both buttons in succession. The study cannot establish a speedup in the default cold path.

## Apple silicon clock study

One [macOS 26 runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551047071/job/159323030348) ran Chromium through six consecutive Balanced minutes with fresh processes. All 960 markers were captured and no run restarted. **Short** suppresses only the 400 ms fill and 512 ms post-roll windows for this experiment. **Reserve** uses the shipped settings. The reference keeps the marker schedule and omits backing load.

| Order | Condition | Fill / tail steps | Late voices | Peak residual, ms | Largest gap, ms | Wall minus audio, ms |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | reference | — | 1 | 19.557 | 140.4 | 28.3 |
| 2 | short | 0 / 0 | 0 | 0.285 | 112.3 | 2.1 |
| 3 | reserve | 124 / 70 | 0 | 0.285 | 85.8 | 67.9 |
| 4 | reserve | 17 / 92 | 0 | 0.285 | 159.8 | 1216.1 |
| 5 | short | 0 / 0 | 0 | 0.285 | 98.4 | 61.3 |
| 6 | reference | — | 1 | 49.006 | 259.9 | 45.2 |

Both reference minutes had one late probe. On step 415 the callback entered with 79 ms left but the probe was ready 17 ms late. On step 104 of the last run the callback arrived 43.833 ms late and the probe was ready 49.167 ms late. These differ from the release run's step 58 restart.

All four dense minutes had clean marker timing. Moving to the shipped reserve increased wall time relative to the audio clock by 65.8 ms in one order and 1,154.8 ms in the other. Even the adjacent reserve runs differed by 1,148.2 ms. Two pairs on a hosted machine cannot isolate the cause. The short setting is a research control. The readings do not support a claim that the [clock problem](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) is fixed.

On [step 146](https://github.com/fantuz/KORG-VOLCA-revival/issues/276), the four dense runs entered with 362.167–399.5 ms to spare. The marker setup finished within 5.333 ms of entry. The Apple silicon release browser entered with 434.167 ms left and used 8 ms through marker setup. The earlier 2.29 failure did not recur on this step.

The [simulated edit](test_mac231.cjs) checks what that extra time can cost. At 300 ms remaining the reserve can read the fill while the short window waits. Once queued, both paths deferred an addition at 5 or 6 ms and admitted a safe single addition at 7 ms. Delivery of an actual click by that deadline depends on the host.

## Two versions on the same Macs

Each linked job runs both editions on one machine. One set puts [2.30 first](comparison-2.31.json) and the second puts [2.31 first](reversed-2.31.json) on fresh hosts where available. Each job runs the outer edition, the other edition twice, and the outer edition again. The second half also reverses which runtime and short mode start first. GitHub initially had no runner for the Intel test in the first set or the Apple silicon test in the second. Intel completed on retry. GitHub could not assign an Apple silicon runner on [the initial attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51556633733/job/159341421104) or [the retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51556633733/job/159353880630). The second Apple silicon job produced no timing observations. Both sets retain the other machine’s results.

Each row combines eight short trials and two full dense minutes for one runtime and edition. The two final columns list elapsed wall time minus elapsed audio time for those minutes, in execution order. The Live median covers four short trials, two reference and two sustained. The deliberate Warm up Play step was absent here.

| Host and order | Runtime | Studio | Markers | Late voices | Restarts | Peak residual, ms | Live median, ms | First lag, ms | Second lag, ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Apple silicon · 2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551494194/job/159324494173) | desktop | 2.30 | 424/424 | 0 | 0 | 0.291 | 186.714 | 77.9 | 106.6 |
| [Apple silicon · 2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551494194/job/159324494173) | desktop | 2.31 | 424/424 | 0 | 0 | 0.289 | 238.214 | 736.7 | 879.6 |
| [Apple silicon · 2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551494194/job/159324494173) | chromium | 2.30 | 424/424 | 0 | 0 | 0.295 | 154.964 | 171.5 | 276.4 |
| [Apple silicon · 2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551494194/job/159324494173) | chromium | 2.31 | 424/424 | 0 | 0 | 0.291 | 174.865 | 1656.1 | 932.7 |
| [Intel · 2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551494194/job/159344241980) | desktop | 2.30 | 424/424 | 0 | 0 | 0.295 | 272.842 | 1211 | 398 |
| [Intel · 2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551494194/job/159344241980) | desktop | 2.31 | 424/424 | 0 | 1 | 109.433 | 278.543 | 406.8 | 1981.3 |
| [Intel · 2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551494194/job/159344241980) | chromium | 2.30 | 424/424 | 0 | 1 | 343.741 | 216.604 | 463.9 | 945.3 |
| [Intel · 2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551494194/job/159344241980) | chromium | 2.31 | 424/424 | 4 | 0 | 0.295 | 225.004 | 1907.6 | 2036.1 |
| [Intel · 2.31 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51556633733/job/159341421093) | desktop | 2.30 | 424/424 | 0 | 0 | 0.295 | 269.804 | 358.1 | 340.3 |
| [Intel · 2.31 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51556633733/job/159341421093) | desktop | 2.31 | 424/424 | 0 | 1 | 278.617 | 232.442 | 1417.8 | 1290.7 |
| [Intel · 2.31 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51556633733/job/159341421093) | chromium | 2.30 | 424/424 | 0 | 0 | 0.295 | 241.454 | 1606.1 | 456.7 |
| [Intel · 2.31 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51556633733/job/159341421093) | chromium | 2.31 | 424/424 | 0 | 0 | 0.295 | 206.654 | 404 | 555.5 |

**Intel.** In the 2.30-first job, the 2.30 browser restarted at step 191 after a 1,052 ms gap. The 2.31 desktop restarted at step 114 after 768.2 ms. The 2.31 browser had four late roll voices on steps 167 and 168 despite a peak residual of 0.295 ms. The worst was 84.211 ms late. In the other order, the first 2.31 desktop minute saw a 1,495.2 ms gap on step 258. The margin went from 531.509 ms to −243.457 ms and the restart shifted the grid by 278.457 ms.

Across four dense Intel minutes per version and runtime, median wall time lost against audio grew from about **378 to 1,354 ms on desktop** and **705 to 1,232 ms in Chromium**. The four-run medians combine two hosts. The difference varied by order and even changed direction in individual pairs. Default Live startup also varied by order. On desktop, 2.31 was 5.701 ms slower in one set and 37.362 ms faster in the other by the short-trial medians. There is no consistent improvement in unprepared starts.

**Apple silicon.** Both 2.31 dense minutes in each runtime lost more wall time than either 2.30 minute on the same runner. In desktop the range went from 77.9–106.6 ms to 736.7–879.6 ms. In Chromium it went from 171.5–276.4 ms to 932.7–1,656.1 ms. All short trials and minutes on this host completed without a late voice or restart. The comparison used the same runtime versions. The missing second host limits what can be concluded about the effect of order.

**Interpretation.** The paired jobs captured 5,088 of 5,088 markers. These are additional measurements, separate from the release run. The observed drift is a regression worth investigating before changing scheduling policy. Shared load can vary during a single job. The data cannot identify a specific cause. For timing-critical performances, compare both releases on the intended machine before switching.

## Scene playback and clock loss

The [saved scene player](../monotribe/scenes.md) can schedule 2.25 seconds of local scene audio in advance and send corresponding MIDI ahead when the internal clock controls playback and the port can clear future events. A follower waits for incoming clock confirmation before launching another scene. [Public site observations](scenes-2.31.json) use a separate simulated receiver and an audio sampler in Chromium.

| Stall | Starts at pulse | Events due | Processed during pause | Worst receiver delay, ms |
| --- | ---: | ---: | ---: | ---: |
| 1.5 s | 167 | 118 | 118 | 14.022 |
| 2 s | 167 | 160 | 160 | 15.379 |
| 2 s toward the end | 285 | 86 | 86 | 14.149 |

All 364 messages were already queued. Each replay completed eight attacks and releases, 366 clocks, one Start and one Stop. The audio ended on time. A separate cancellation after two attacks left no later messages. No receiver test missed sampler frames or played the wrong pitch.

**Incoming clock loss.** In the change from 192 to 156 BPM only the five confirmed attacks played. Local audio fell silent 250–253 ms after the last pulse. Release times below are measured by the receiver from that pulse.

| Output behavior | Last pulse | MIDI release, ms |
| --- | ---: | ---: |
| Cancellation available, guarded release | 239 | 255.995 |
| No cancellation, one pulse from the boundary | 239 | 21.495 |
| No cancellation, earlier sustained note | 215 | 2,008.210 |

Without cancellation, sending a speculative early release can cut off a valid note. In the last case the receiver waited until the browser resumed. A hardware MIDI path could behave differently. Keep a stop or panic control accessible.

**Rehearsal under load.** The deployed player completed 128 live turns plus 128 recording and replay turns, with 465 load bursts in total. No sampled pitch errors, missed samples or echoed clocks were observed. A separate local development run under concurrent load missed 32,000 sampler frames and stopped after two follower attacks. The isolated final run passed. The task remains sensitive to competing workloads.

**Live overdubbing.** Another 160-turn run restarted outgoing transport twice during its 64-turn master pass. It produced 3,069 pulses against a lower bound of 3,072, with a maximum interval error of 52.054 ms. A repeat delivered 3,075 pulses with a 0.711 ms maximum error. Both runs retained all sampled audio. [Track this separately](https://github.com/fantuz/KORG-VOLCA-revival/issues/280) from [saved scene replay](https://github.com/fantuz/KORG-VOLCA-revival/issues/273).

## MONOTRIBE recovery research

The [recording timeline](guide-2.31.md) keeps up to 16 worksheet snapshots, including the original observations, time ranges and source labels. In [the example](ranges-2.31.json), the middle view hides the Hat. Comparing all three recordings still requires one Hat change on A3. Four settings remain possible on A2. At least one part changed on B3 without a unique explanation. Overlapping contradictory observations block a conclusion. Unknown light states remain unknown.

The [offline checks](test_ranges231.cjs) compare 8,192 full-mask triples and 160 partially observed cases against independent expectations. The [research notes](../recovery/research.md) describe the evidence from KORG and the limits on what the display can establish. Keep the worksheet files private. No hardware, firmware readout, flash image, writing procedure or restore has been tested here.

## Installation and file locks

[Installation receipts](installations-2.31.json) identify the original runner, build commit, package digest, launch, project retention and removal. The [release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238) tests Windows x64 Setup and portable separately, Intel macOS 15, Apple silicon macOS 26 and Linux amd64. A separate [Apple silicon macOS 15 install](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551066651/job/159323073922) checked the same DMG.

**Windows refused one attempt before the installer ran.** On the first [independent check](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551066651/job/159323073926), seed and launch-only passed. Reopening the project in 2.30 on a separate copy then left the executable unavailable. The editor and metadata were immediately readable. The executable returned sharing error 32 at all 21 checks through 1,985 ms. The two-second decision stayed failed. Follow-up observations still found it busy at 4,500 ms, then available at 4,750 ms. These sample times bound the release of the file.

The first resource snapshot counted one console entry outside the three verified test processes. It was absent at the free observation. No matching application process was found by the separate scan. A resource snapshot is a correlation. It cannot identify the cause. The test stopped before the second pair or the intentional reader and Setup checks. [Track temporary file locks](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

| Successful Setup job | Exit checks | Latest access, ms | Import minus launch, launch first, ms | Import minus launch, import first, ms |
| --- | ---: | ---: | ---: | ---: |
| [Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549210238/job/159322725917) | 12 | 23 | +12 | −7 |
| [Diagnostic](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51550216797/job/159320234232) | 12 | 25 | +1 | +14 |
| [Independent retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51551066651/job/159334228283) | 12 | 20 | +3 | +11 |

Every row used the same installer and checked application, editor and metadata. Each of the four comparison visits used its own copy of the previous profile. The sign of the difference varied. The first refusal followed an import, but three successful runs cannot attribute intermittent locks to importing a project.

In [62 controlled cases](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549227597/job/159316880002), the long reader stayed busy at the decision and at 2,250 ms. The first free reading was at 3,250 ms. One verified test process in the first measurement fell to zero. Separate cross-drive interrupted portable and Setup restores of 2.30 refused a busy target and recovered matching snapshot hashes. [Controlled evidence](windows-2.31.json) · [Check design](../desktop/install_check.md)

## Replaying older failures

The [review](https://github.com/fantuz/KORG-VOLCA-revival/pull/282) preserves distinct checks for three cases.

* [Intel capture alignment](test_alignment231.cjs) isolates the 5,376-frame jump at sample 128 from the 2.23 sustained recording. At 44.1 kHz the test reproduces all 20 marker and observation times. The 48 kHz case is a controlled replay. Both mode orders also exercise a middle gap, a late source and dropped markers 1 and 3. Removing two attacks leaves an incomplete 18/20 take with no fitted residual.
* [Dense opening edits](test_opening231.cjs) checks step 4 with the earlier 112 ms window and the 208 ms opening reserve. Both defer two of four additions. At 150 ms the earlier scheduler reads the edit on its next pass through the queue and the reserve can insert it into the queued step. Both land one addition with 7 ms left and defer at 6 or 5 ms, preserving the edit in the pattern. Sparse Live retains the 24 ms lead and 36 ms window.
* [The silent step before the next marker](reference231.md) reproduces the measured step 58 shift. A model that advances over just the rest still moves the next marker by 137.833 ms. Looking through the next marker covers this particular gap, at the cost of committing to that marker early. The model misses shorter warning gaps. The shipped scheduling policy is unchanged.

Run `node --test workstation/test_alignment231.cjs workstation/test_opening231.cjs workstation/test_reference231.cjs` to repeat the checks without rendering audio.

## Source repeatability

[Run 51564229175](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51564229175) used [one revision](https://github.com/fantuz/KORG-VOLCA-revival/tree/f5c90c839ad31319aaf9c3521c2b0f79f33f35c8) of the public [DAW fixture](hosts.md), Chromium 151.0.7922.34 and two fresh browser processes per runner. The [comparison](repeat.py) reads each original frame without realignment or trimming. The [saved report](repeat-2.31.json) contains numbers for every stem and for the unity-gain stereo sum.

| Pair | Changed mix samples out of 502,740 | Maximum absolute error in 16-bit units | Stems with changes and counts |
| --- | ---: | ---: | --- |
| Windows 2025, two starts | 39 | 1 | Bass VCO 1 (28), Keys Chords (11) |
| Ubuntu 24.04, two starts | 36 | 1 | Bass VCO 1 (24), Keys Chords (10), Monotribe A Synth (2) |
| Linux and Windows, first starts | 22 | 1 | Bass VCO 1 (13), Keys Chords (9) |

Each export contained the expected 23 stereo stems at 44.1 kHz. Their lengths remained 251,370 frames. First nonzero frames matched for every stem, including three silent stems with no onset. The sum started at frame 2. Cues, MIDI, REAPER project and arrangement metadata matched. The largest absolute difference in the peak before quantization was about 1.86 × 10⁻⁹, on Keys Chords across platforms.

The [initial Windows attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51563946167/job/159365730739) stopped at a manifest mismatch. It did not identify the differing field. The revised test records source peaks separately and still requires all other export fields to match. An independent host check rejects clipping, unexpected silence and wrong map points. Differences within a single OS rule out a change of platform as a necessary condition. They do not establish the cause. The [strict DAW check](test_host.py) still requires exact equality to each render’s own source sum. No new REAPER evaluation was used here.

To repeat, run the [source repeatability workflow](../.github/workflows/studio-repeat.yml). It uses the public example and retains the first set of inputs for one day for the cross-platform job. Only numerical observations enter this report.

## Reproduce the checks

1. Use the [build source](https://github.com/fantuz/KORG-VOLCA-revival/tree/0e4268c1f58e1bd6137e4e19c2ca7c51f96f76b0) for the shipped application. The [Mac comparison driver](https://github.com/fantuz/KORG-VOLCA-revival/blob/2f3655be26cbf2b0e2d4794d83b69a0c81f2dfeb/desktop/mac231.cjs) also supports the previous release. The studies download the two Mac packages from the same 2.31 build run. The version comparison checks published 2.30 images and the editor hash.
2. From this report's checkout, run `node workstation/check_release231.cjs` to check the saved data offline. It recalculates counts, paired timing differences, restart phase, timeline evidence, refusal and installation checks. Run `node --test workstation/test_mac231.cjs workstation/test_ranges231.cjs` for the controlled cases.
3. With Playwright and Chromium installed, follow [the playback protocol](mac-timing-2.31.md) or repeat the public-site checks below. The URLs follow the latest deployment. Use local copies from the release for version-specific tests.

```console
node workstation/test_warm231_ui.cjs https://fantuz.github.io/KORG-VOLCA-revival/
node monotribe/scene_receiver_ui.cjs https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html --extended
node monotribe/test_scenes_ui.cjs --long https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html
node monotribe/test_scene_take_ui.cjs --long https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html
node monotribe/test_rehearsal_ui.cjs --long https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html
```

The local suites passed 594 JavaScript tests and 119 Python tests. The [web tests](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549239627) and [recovery checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51549189213) passed separately. These checks exercise the editor and recovery models. Passing a workflow does not require zero timing outliers.
