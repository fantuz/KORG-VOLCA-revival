# Studio 2.36 · Playback and recovery results

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Release and downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.36.0) · [Field guide](guide-2.36.md) · [2.35 results](results-2.35.md) · [Check the observations](check_release236.cjs)

**Before performing, use Warm up and rehearse a dense passage on the intended output.** Balanced can prepare selected scene steps earlier. A busy passage can still stall, and a disconnected MIDI receiver can still hold a note. Save the project and set before an upgrade. If Setup reports a lock, close the reader and retry from the intact installation.

## Release trials

[Tagged revision](https://github.com/fantuz/KORG-VOLCA-revival/commit/b203c053799223fef2687927b606bf8191c49933) · [Timing and package inventory](timing-2.36.json) · [Repeatability](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913373133)

Each build used 192 short trials and eight minute trials. The builds shared a source revision and used separate runners. All three exercised Intel Mac, Apple silicon, Windows and Linux. The release minutes used Balanced. The two further builds used Live. The macOS label identifies the Apple silicon runner. Intel used macOS 15 throughout. Results from different hosts or modes should be read separately.

| Build | Short markers | Late voices | Restarts | Minute markers | Late voices | Restarts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Release · macOS 26](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913568354) | 1,600 / 1,600 | 0 | 1 | 1,280 / 1,280 | 0 | 0 |
| [Independent · macOS 15](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913571792) | 1,600 / 1,600 | 9 | 0 | 1,280 / 1,280 | 0 | 0 |
| [Independent · macOS 26](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52916939635) | 1,600 / 1,600 | 16 | 0 | 1,280 / 1,280 | 0 | 0 |

These software probes delivered all 8,640 expected markers. They also identified 25 late voices and one restart, all in short Intel Mac trials. A reference marker can be on time while a backing part misses its deadline. The separate paired startup and minute measurements below use different fixtures. Keep their counts separate.

A [macOS 15 build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913571792/job/163816560498) and [installer recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52914815942/job/163820697001) were cancelled before runner assignment. GitHub reported a capacity constraint. Retrying reused three successful builds and a Windows installer result under new job IDs. The corresponding logs had identical measurement rows. The archive retains the original observations once and maps each duplicate ID to the original. The additional macOS 26 comparison was dispatched during the delay.

### Intel delays during playback

The [desktop release trial](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913568354/job/163816556713) had **76.080 ms** until step 3, just outside its 75 ms Live window. Nothing was queued ahead. The next callback arrived 147 ms later. The audio clock was 69.044 ms past the deadline. The 12 ms restart lead moved the grid by **81.044 ms**. All 20 reference markers arrived and the maximum residual reached 81.315 ms. The short release trials had maximum residuals of 0.289 ms in Balanced and 0.272 ms in Stage.

The [independent Intel build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913571792/job/163816560063) recorded a different failure in Live. At step 47 the last four margins were 393.461, 364.437, 352.827 and 114.822 ms. The 208 ms window allowed a read only at the last callback. All nine backing voices missed their deadlines. The worst missed by 39.010 ms. The audio clock advanced **153.832 ms** from the callback to the worst voice. All 20 reference markers arrived with a maximum residual of 0.295 ms. That trial's longest interval, 421.7 ms, occurred later at step 55.

The [offline check](check_release236.cjs) reconstructs the observed windows, verifies the step 3 restart and counts nine attacks on the fifth step of the scene at step 47. The trace cannot distinguish time spent preparing a voice from preemption or a jump in the audio clock. Widening every scheduling window would commit more edits early. The next test should vary the position of a stall and measure the cost to an edit just before each deadline.

A [third Intel runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52916939635/job/163827618287) hit a 518.6 ms callback gap before Live step 53. Audio advanced 325.079 ms. The 269.578 ms margin became a 55.501 ms deficit, within the 60 ms restart threshold. Ten voices ran late, the worst by 72.916 ms. This run also had an unrelated Chromium Stage opening that waited 916.5 ms for the clock and produced its first signal after 1,065.724 ms. Six voices missed the opening despite a 100 ms lead. The maximum residual was 12.812 ms. Treat the separate Stage benchmark and the paired Live opening probes below as different tests.

### Scene changes

[2.35 traces replayed in 2.36](test_scene236.cjs) · [Timing guide](guide-2.36.md#scene-changes) · [Open investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/57)

Balanced can prepare steps 4, 228 and 322 early under the conditions seen in 2.35. The tests reject the same early read when a launch is pending, a loop boundary intervenes, a MIDI route is active, recording is in progress or the passage is muted. At step 228 even an earlier read could still be too late if voice setup consumes the previous 121.904 ms.

In five controlled Studio transitions per version, each transition produced four MIDI notes and four rendered attacks. The five cases covered continuous play, one or two interruptions, a short bar and an edit between paints. Within each case, changes in the audio offset from the MIDI notes stayed below 1 ms. That measures relative placement in the rendered test. It excludes a physical MIDI interface and speaker delay.

## Intel cold starts

[Paired data](paired-2.36.json) · [First Intel host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52914812951/job/163820686624) · [Repeat host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52914812951/job/163820686634) · [Test order](../desktop/order236.cjs) · [Issue #286](https://github.com/fantuz/KORG-VOLCA-revival/issues/286)

**The median paired cold start was faster on both desktop hosts. Chromium moved in opposite directions.** Two runners alternated versions in fresh profiles, then reversed the order for the repeat. All 64 starts on 2.36 produced measurable signals, with four late opening voices out of 680. On 2.35, 63 of 64 starts were measurable, with eight late voices out of 680. One 2.35 Chromium cold start had no quiet block before the first signal. Its five late voices remain in the counts. It is excluded from latency comparisons.

The table reports median milliseconds from Play to the first observed audio signal, with usable starts in parentheses. It excludes application launch and the time spent warming up a prepared start. Two inputs observe the master and output. Four inputs add the compressor and meter. Prepared dense starts are grouped by actual lead.

| Opening | Chromium 2.35 | Chromium 2.36 | Desktop 2.35 | Desktop 2.36 |
| --- | ---: | ---: | ---: | ---: |
| Cold, two inputs | 253.1 (3/4) | 204.7 (4) | 264.6 (4) | 251.7 (4) |
| Cold, four inputs | 259.8 (8) | 257.3 (8) | 313.4 (8) | 293.7 (8) |
| Prepared dense, 36 ms | 45.6 (1) | 44.8 (2) | 44.0 (13) | 43.8 (11) |
| Prepared dense, 44 ms | 52.1 (15) | 52.3 (14) | 54.0 (3) | 52.7 (5) |
| Prepared sparse, 24 ms | 33.3 (4) | 32.6 (4) | 31.9 (4) | 31.7 (4) |

### Comparing consecutive launches

For each pair, subtract the 2.35 time from the 2.36 time, then take the median of those differences. Negative means faster. An uncertain measurement removes only its own pair.

| Runtime | First host | Repeat host | Both hosts | Faster on 2.36 |
| --- | ---: | ---: | ---: | ---: |
| Desktop | −30.45 ms (6) | −19.6 ms (6) | **−24.1 ms** | 9 of 12 |
| Chromium | −66.3 ms (5) | +64.0 ms (6) | **+19.7 ms** | 5 of 11 |

The pooled desktop medians were 302.5 and 267.7 ms. The pooled browser medians were 253.1 and 246.7 ms. The latter comparison gives a different direction from the paired differences because the runs have different baselines. The two browser delays above 770 ms seen in the [previous study](results-2.35.md#intel-cold-starts) did not recur. The slowest measurable 2.36 browser start took 450.823 ms, including 382.8 ms waiting for the clock.

### Where the time went

Medians below include all twelve cold attempts per version and runtime, including the uncertain one where the setup stages were still observable. Times are milliseconds. The clock wait overlaps the arrival of the first observed audio block. First-block receipt includes delivery to the page. The last column measures elapsed time inside call 12, excluding time already spent on earlier voices.

| Runtime | Audio graph | Clock wait | First block received | Twelfth voice |
| --- | ---: | ---: | ---: | ---: |
| Desktop 2.35 | 8.5 | 213.8 | 187.15 | 0.60 |
| Desktop 2.36 | 8.8 | 194.3 | 169.65 | 0.45 |
| Chromium 2.35 | 6.8 | 181.75 | 222.40 | 0.50 |
| Chromium 2.36 | 8.2 | 168.70 | 225.55 | 0.40 |

Moving the drive curve out of Play did not produce a consistent reduction in graph time. A cold desktop chord on 2.36 shows why the first signal can conceal an incomplete opening. After voice 10 the margin was 26.585 ms. Voice 11, a drum, took **164.9 ms** of elapsed time while the audio clock advanced 104.490 ms. Its median across the twelve starts was 0.45 ms. The final two voices missed by 77.905 and 83.710 ms. The measurement includes any pause inside the call. The other two late voices were in a prepared Chromium start with the full 44 ms lead. The worst missed by 8.245 ms.

Frame counters jumped 49 times on 2.35 and 49 times on 2.36. Four jumps on the latter occurred after the first dry signal, all in the delayed desktop chord. The largest absolute jump fell from 8,448 to 3,328 frames. These are observer readings. They cannot prove a physical output glitch.

On [Windows Chromium](local-2.36.json), all 32 starts were measurable, every opening voice met its deadline and each version delivered 640 of 640 markers in four minutes without a restart. The median paired cold difference was −1.55 ms across six pairs. The Windows observations are separate from the Intel Mac estimates.

## Mac clocks

[Paired playback study](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52914812951) · [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52914812951/job/163820686553) · [Clock issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

All 5,120 markers arrived over 32 Balanced minutes, with zero late voices and zero restarts on both versions. The clock comparison uses elapsed time minus observed audio progress in milliseconds. Each cell summarizes two reference minutes and two dense minutes with the versions played in opposite orders. A flat poll is a callback interval with positive elapsed time and no observed audio advance. Polls can fall within the same audio block. These counts do not measure lost sound.

| Runtime | 2.35 median / maximum | 2.36 median / maximum | Flat polls 2.35 / 2.36 |
| --- | ---: | ---: | ---: |
| Intel Chromium | 394 / 547 | 475 / 700 | 111 / 111 |
| Intel desktop | 299 / 1,161 | 465 / 1,510 | 111 / 147 |
| Apple silicon Chromium | 67 / 606 | 100 / 854 | 77 / 77 |
| Apple silicon desktop | 235 / 1,687 | 19 / 562 | 77 / 63 |

The Apple silicon desktop result improved on this runner. Both Intel medians and the Apple silicon browser median grew. An independent reference minute in the release build on macOS 26 Chromium showed a 3,479 ms difference even though its largest callback interval was 167.1 ms. A single largest interval cannot explain the whole-minute discrepancy.

* In the longest paired 2.36 Intel desktop minute the audio clock advanced 150.930 ms during the largest 158.6 ms callback interval. The largest single loss of progress occurred earlier at step 220, where a 147.5 ms interval yielded 63.855 ms of audio progress. This minute had 68 flat intervals.
* In an Apple silicon Chromium dense minute, the clock appeared stationary across a 150.7 ms interval at step 222. Later at step 433, one voice took 94.9 ms while audio advanced 96 ms. That voice retained 237.667 ms of margin. A delayed callback, a stalled clock and an expensive voice call have different implications for the next note.
* Across the 16 new paired minutes, the counters recorded 12 early fourth-step reads and eight early dense-roll reads. No early sparse opening was needed in this sample. The opening case is covered by a controlled trace. The previous release also completed these paired minutes cleanly, so the counts alone do not demonstrate that any particular restart was prevented.

## Windows and installation recovery

[Installation receipts](installations-2.36.json) · [Controlled readers](windows-2.36.json) · [Windows issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) · [Previous refusals](results-2.35.md#windows-and-installed-applications)

The release workflow used four build hosts and five new installation hosts. The Linux host checked both packages and the Windows jobs checked Setup and portable separately. Each of the six desktop packages passed installation, upgrade from 2.35, an interruption after the first close, rollback, profile restoration, retry, restart and removal. This interrupts the test driver at a checkpoint. A power failure during a write remains untested.

Both further builds also passed all six upgrade rehearsals. A separate [macOS 15 recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52914815942/job/163829542136) used the Apple silicon DMG built on macOS 26. Including the two additional Windows runs below, all 21 package checks recovered the same project, draft, checkpoint and three-sample digest.

Three fresh Windows runners tested the same Setup bytes. Each observed 12 exits, including separate launches and project imports, the first upgrade restart and the final restart after retry. All 108 checks of the executable, editor and metadata returned clear on the first read. Setup checked access again before replacing files.

| Setup run | Interval from last clear read to rollback | Interval to retry |
| --- | ---: | ---: |
| [Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913568354/job/163820477330) | 2,750 ms | 2,828 ms |
| [Independent recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52914815942/job/163820696924) | 2,391 ms | 2,437 ms |
| [Windows only](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52915245180/job/163822104625) | 2,578 ms | 2,578 ms |

The [first independent Setup](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913571792/job/163830118003) and [second independent Setup](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52916939635/job/163833293816) used separately built installers. They added 72 clear first reads, bringing the total to **180 of 180** across five hosts. The three refusals in 2.35 did not recur. This sample cannot rule out an intermittent conflict.

Those intervals include the work between independent steps. Files were not continuously observed. In the [controlled reader test](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913575248/job/163816570217), the two-second check correctly refused the executable. The first later clear read was at 3,016 ms. After three clear reads the fixture acquired the file again at 3,266 ms, so a new read immediately before replacement matters.

The [separate recovery job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913575248/job/163816569944) held the 2.35 Setup executable across a launch-only exit and a project import. All 21 reads at each exit returned sharing violation 32. The later check passed after the reader closed. These two intentional refusals are separate from the upgrade attempts. They cannot identify what held the executable in 2.35.

Setup and portable recovery on different volumes kept the working files and snapshot intact. Both refused to reuse partial project and profile copies. A fresh restored copy matched the saved project, draft, checkpoint and sample digest. These tests used hosted Windows 2025 machines. No Studio installation or user library on a personal computer was changed.

## MONOTRIBE MIDI

[Clock, disconnect and scene receipts](clock-2.36.json) · [Hosted replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913534418/job/163816426362) · [Queued Note Off tests](../monotribe/test_disconnect236.cjs) · [Open MIDI issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/289#issuecomment-8246417484)

**If the output disappears, check for held notes at the destination and reselect the route before starting.** A queued release has a timestamp. A pending note has no release scheduled yet. Even a request to clear the queue cannot establish what an unplugged instrument heard.

* In six simulated disconnects, both clock directions encountered each outcome of cancellation. The fake receiver removed the queued release when it accepted the request and drained retained events when cancellation failed or was unavailable. A separate overdub test tracked an open sustain and a queued release together.
* Four local and four hosted browser tests reselected the route and started again. Neither follower echoed clock or transport. The long local and [published](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) rehearsals each completed 64 master, 64 follower and 32 Continue turns, with no wrong turns, missed sample blocks or clock echoes.
* All 19 hosted cases and 15 Pages cases ended with paired attacks and releases, 108 and 85 respectively, and no pending events. This includes a local-only case in each set. One hosted cancellation removed an already due message. During a two-second Pages stall on an output without cancellation, the local observer responded at 257.11 ms after the last pulse, while the simulated receiver recorded Note Off at 2,006.41 ms. Final counts cannot tell us how long a gate stayed open.

### Edits during a stall

At 192 BPM the local browser saved the overdub in all 16 runs, with no missed sample block. Each cell counts runs that needed resynchronization out of two. The target queue length differs from the actual time left at the pause.

| Queue target | 55 ms pause | 65 ms | 75 ms | 85 ms |
| --- | ---: | ---: | ---: | ---: |
| 25 ms | 2 | 2 | 2 | 2 |
| 50 ms | 0 | 1 | 2 | 2 |

At 65 ms with a 50 ms target, the successful run had 46.230 ms queued and the resynchronized run had 43.900 ms. Two observations cannot establish a safe cut-off. Repeat at different pulse positions and measure receipt on an independent destination before recommending a minimum queue.

## Pages and browser coverage

[Web matrix](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913578566) · [Deployment](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52913532629) · [Timing data](timing-2.36.json)

Both Pages files matched the local release files by SHA-256. The Windows ZIP and both Linux packages contained those exact pages. The offline ZIP reproduced byte for byte and all 209 listed files passed their checksums. The only differences in its MONOTRIBE page were four links to the local Studio editor and calibration guide. Chromium, Firefox and WebKit opened Evening set and passed mobile editing, undo, reload, MIDI exchange and stereo WAV export on Pages. The timeline passed the four-width, import and reopen checks on the local and published editors.

The separate Linux Firefox 153.0 timing probe timed out in both modes. On Windows, Firefox 153.0 and Chromium 151 each delivered 24 of 24 markers across two alternating Balanced/Live pairs with no late voice or restart. Firefox required a temporary browser profile outside the restricted test environment. Windows WebKit 26.5 lacked a required Web Audio capability in this test. Unavailable measurements are included under `web` and excluded from the native build totals. A successful WAV export does not establish live timing.

## Preservation

[Source review](../recovery/research.md) · [#80 follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/80#issuecomment-8246041510) · [Timeline evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/15#issuecomment-8246345420)

Two readers agreed on the Bass 1.02 transfer and trailer. The published component digest matches the last 8,192 decoded bytes only. The full Bass WAV remains uncorroborated. The NuBass 1.07 stock WAV matches a separately published value. Both readers agreed on the 114,688-byte image and trailer from the same input. Separate acquisition histories are unknown. No firmware is distributed, and no original-board backup or restoration was attempted.

MONOTRIBE timelines can record a stopped REC tap as **Record ready only**. The software preserves uncertain saves, independent A/B observations and camera cuts. The [offline demo](../recovery/source_review.py) also flags missing extension data even when basic playback appears normal. These synthetic examples apply only to the named modifications.

## Reproduce

1. With Node 24 run `node workstation/check_release236.cjs` against the archived observations. Run `node --test workstation/test_scene236.cjs monotribe/test_disconnect236.cjs` for controlled cases. The checks retain uncertain onsets, clock changes and later releases.
2. With Playwright 1.62.1, run `node workstation/browser_pair236.cjs path/to/2.35/studio.html studio.html` from the release checkout. It verifies both editor hashes. Compare controlled transitions with `node workstation/test_scene_transition220_ui.cjs path/to/2.35/studio.html studio.html`.
3. Run `node workstation/compare_clock232.cjs --edits`, `node monotribe/test_reconnect235_ui.cjs` and `node monotribe/test_rehearsal_ui.cjs --long`. Append the published MONOTRIBE URL to the last command to repeat on Pages. Use [the receiver harness](../monotribe/scene_receiver_ui.cjs) with the extended, guard and drain options separately.
4. The [Mac study](../.github/workflows/studio-mac-236.yml) compares the actual desktop builds and matching browser editors. The [release workflow](../.github/workflows/studio.yml) and [independent installer checks](../.github/workflows/studio-install-recheck.yml) verify upgrades. Windows and Linux builds are unsigned. The ad hoc signed Mac applications lack notarization.
