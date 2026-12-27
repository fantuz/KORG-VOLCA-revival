# Studio 2.35 measurements

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Field guide](guide-2.35.md) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.35.0) · [2.34 baseline](results-2.34.md) · [Roadmap](roadmap-2.40.md)

All timing signals and MIDI devices were simulated. Test machines ran the real editor and packaged clients. Audio timestamps indicate a software signal crossing a threshold. Timing at a speaker, physical MIDI delivery and hardware recovery remain unmeasured.

## Release checks

[Build observations](timing-2.35.json) · [Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048774861) · [Independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048791730) · [Browser matrix](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048812945) · [Repeatability](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048415756)

| Group | Markers received | Late voices | Restarts |
| --- | ---: | ---: | ---: |
| Release · 192 short trials | 1,600 / 1,600 | 0 | 0 |
| Release · 8 minute trials | 1,280 / 1,280 | 0 | 1 |
| Independent · 192 short trials | 1,600 / 1,600 | 3 | 0 |
| Independent · 8 minute trials | 1,280 / 1,280 | 2 | 0 |

Marker counts measure delivery. A delayed voice or a shifted transport can still deliver every marker. The largest Live residual among the short release tests was 0.295 ms, the same as 2.34. In the independent Intel Chromium sustained Live trial a 317.1 ms maximum gap coincided with a 13.628 ms maximum residual and three late voices.

### Two different delays

* In [Apple silicon Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048774861/job/160934595474) the Balanced reference run had 184.5 ms available and one future step before a 299 ms callback gap. Step 4 was 114.167 ms late. A restart shifted the timeline by 149.167 ms. The maximum residual reached 149.439 ms. The new sparse guard applies at steps 9 to 16, after this interruption.
* In [independent Intel Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048791730/job/160934644671) the last four margins before dense step 228 were 98.189, 98.189, 80.774 and 63.359 ms. Two backing voices missed by 3.398 and 58.545 ms. From the last callback to the last voice, the audio clock advanced 121.904 ms. None of those four callbacks alone offered that much time. This was the fourth step of a scene, just outside the third-step reserve. The trace cannot isolate CPU time from clock jumps or a pause inside the callback.

The [evidence checks](check_release235.cjs) replay these observations. Investigate the sparse opening and instrument the setup of each voice separately before committing more editable steps.

## Intel cold starts

[Paired starts and minutes](paired-2.35.json) · [First Intel runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52054101655/job/160951762135) · [Second Intel runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52054101655/job/160951762152) · [Probe order](../desktop/order235.cjs) · [Investigation #286](https://github.com/fantuz/KORG-VOLCA-revival/issues/286)

**Warm up before a performance.** All 64 starts on 2.35 produced usable measurements with zero late opening voices. On 2.34, 62 of 64 starts produced usable measurements. Two Chromium cold starts had no silent block before the first signal. Those starts recorded 16 late voices in total. A prepared desktop start accounted for six more late voices. The minimum dense opening margins on 2.35 were 20.780 ms cold and 24.390 ms prepared in each runtime. This is a reliability result on these hosts. It does not demonstrate lower latency.

The table shows the median time in milliseconds from Play to the first measurable signal, with the number of usable starts in parentheses. Both versions ran in alternating order in fresh profiles. The two-input measurement observes the master and output. The four-input test also observes the compressor and meter. Prepared measurements exclude warm-up. The actual 36 and 44 ms setup leads are compared separately.

| Opening and measurement | Intel Chromium 2.34 | Intel Chromium 2.35 | Intel desktop 2.34 | Intel desktop 2.35 |
| --- | ---: | ---: | ---: | ---: |
| Cold · two inputs | 205.273 (4) | 219.173 (4) | 310.223 (4) | 268.573 (4) |
| Cold · four inputs | 208.073 (6 of 8) | 242.273 (8) | 301.673 (8) | 287.373 (8) |
| Prepared · 36 ms · both configurations | 43.841 (5) | 44.141 (5) | 43.841 (12) | 43.541 (13) |
| Prepared · 44 ms · both configurations | 51.923 (11) | 52.123 (11) | 53.073 (4) | 52.123 (3) |
| Prepared sparse · 24 ms | 32.181 (4) | 32.281 (4) | 31.781 (4) | 31.781 (4) |

### What changed in the slow starts

* Across all usable Chromium cold starts, the median rose from 207.823 to 231.773 ms. The ten complete pairs had medians of 207.823 and 222.123 ms. The median of the individual paired differences was **8.8 ms slower**, with four of ten faster. Matching excludes the two slowest 2.35 launches because their 2.34 counterparts had uncertain readings.
* Desktop cold medians fell from 301.673 to 277.923 ms. Within the twelve pairs, six were faster. The median of the paired differences was **2.8 ms slower**. A difference of pooled medians and the median of paired differences answer different questions.
* Two of twelve 2.35 browser cold starts and three of twelve desktop starts qualified for the shorter clock wait. The browser outliers differed. At 779.023 ms, Studio waited 698.4 ms for the audio clock. At 777.923 ms, graph setup took 415.2 ms and the clock wait took 286.4 ms. The second qualified for early scheduling. A threshold change cannot eliminate costs that have already occurred.
* Across Intel probes, 2.34 had 46 frame-counter jumps across 21 starts, two after the dry crossing. In 2.35 there were 21 across 18 starts, none after the dry crossing. The largest absolute jump grew from 2,048 to 6,144 frames. The latter occurred during a prepared Chromium trial with a 52.823 ms action-to-signal estimate. Every jump fit the eight-entry per-start trace. No counter reading covers time before the observer starts.

## Mac clocks

[Apple silicon runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52054101655/job/160951762148) · [Intel runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52054101655/job/160951762135) · [Clock issue #170](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

In each engine and architecture, each version played two reference and two dense minutes in opposite version orders. All 5,120 markers arrived. The table shows elapsed time minus audio progress, rounded to milliseconds. A separate column counts scheduler intervals with positive elapsed time and no observed audio advance. Short plateaus are possible when polling a block clock. These counts do not measure dropped audio.

| Runtime | 2.34 median / maximum | 2.35 median / maximum | Flat polls 2.34 / 2.35 |
| --- | ---: | ---: | ---: |
| Intel Chromium | 277 / 1,753 | 324 / 1,856 | 117 / 102 |
| Intel desktop | 446 / 768 | 585 / 1,628 | 129 / 127 |
| Apple silicon Chromium | 419 / 877 | 409 / 862 | 105 / 99 |
| Apple silicon desktop | 128 / 2,796 | 36 / 48 | 102 / 56 |

The paired 2.35 Intel desktop dense run restarted at step 322. The scheduler saw 403.283 ms left with a 400 ms scheduling window and three future steps. The next callback came 498.5 ms later. Audio progressed 499.229 ms in that interval. Step 322 was 95.946 ms late and the transport moved 130.946 ms. This is a delayed callback with advancing audio. The largest elapsed-time differences across a whole minute need a separate explanation.

The paired Apple silicon desktop result improved on this host. A separate macOS 15 dense Chromium minute still took 2,383 ms longer than its audio clock despite a maximum callback gap of just 76.5 ms. Test both clocks over the full set before drawing conclusions about a platform.

Across all 16 minutes per version, 2.34 scheduled 180 steps early after scene changes, and 2.35 scheduled 294, including 112 in the longer Balanced window. No manual edits were injected into these minutes. The early-read totals show how often a later change might encounter an already scheduled step.

## Windows browser

[Local Windows observations](local-2.35.json) · [Paired checks](browser_pair235.cjs)

Both editors delivered all 640 markers in four Balanced minutes apiece without a late voice or restart. In Chromium, the median across six dense cold starts went from 267.642 to 257.442 ms. The slowest went from 313.642 to 529.542 ms. That outlier spent 479.5 ms reaching the scheduling stage and left 14.667 ms of margin on the first chord. The old minimum was 33.333 ms. The shorter gate applied on four of six new starts. Eight prepared dense starts per version gave identical pooled medians of 45.292 ms. Separate warm-up costs and different 36 and 44 ms leads appear in the raw records. Other tasks on this PC varied during the run.

## Scene transitions

[Scene tests](test_scene235.cjs) · [Stall histories](timing-2.34.json) · [Browser observations](clock-2.35.json)

The scheduling test replays the last usable opportunities for Live step 171 and Balanced step 269. Both are the third step of a new backing scene. Live now accepts a busy step at 284.924 ms. Balanced accepts 609.752 ms only with a deep queue and the callback warning. A queued or replaced launch, external routing, armed recording, a loop edge and Stop block the extra read. The test establishes that Studio would have read those steps. It cannot establish whether every voice would have reached the output through the following stall.

Both browser versions completed the five transition cases, including replacement, a short bar and a change between paints. Each produced four attacks and distinct increasing clock ticks. The change in delay relative to the first attack reached at most 0.167 ms within each case on both versions. An early commitment is counted separately from a later edit that was deferred on it. The paired minutes do not include a human editing the grid.

## MONOTRIBE

[Reconnection cases](../monotribe/test_reconnect235_ui.cjs) · [Receiver and clock data](clock-2.35.json) · [Hosted replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048715421/job/160934397901) · [Pending releases](https://github.com/fantuz/KORG-VOLCA-revival/issues/289)

The local and hosted browsers each ran four disconnect and reconnect cases during overdubs. They covered both clock directions on cancellable and ordinary ports. A returned route waited for explicit selection and a new start. Followers sent no clock or transport back. The long rehearsals on Pages and offline each completed 160 turns across internal, external and Continue passes with no missed sample blocks, wrong turns or clock echo. The longest internal gaps were 23 ms on Pages and 31 ms offline.

All 18 hosted receiver checks paired attacks with releases. Across the 14 corresponding local receiver checks, the same held true. The four ordinary-port dropout cases still showed a pending release at the pause. The checks distinguish pending requests, releases sent to a queue and releases observed at a simulated receiver. None proves delivery on disconnected hardware.

| Injected pause | Resyncs at 25 ms | Resyncs at 50 ms | Largest pulse interval at 25 / 50 ms |
| --- | ---: | ---: | ---: |
| 45 ms | 4 of 4 | 0 of 4 | 104.269 / 13.599 ms |
| 52 ms | 4 of 4 | 0 of 4 | 104.521 / 13.718 ms |
| 85 ms | 4 of 4 | 4 of 4 | 104.435 / 104.074 ms |

The [gap test](compare_clock232.cjs) blocks just after pulse 113, twice in each order of the queue settings over two runs. At a 52 ms pause the last pulse was already scheduled 41.508 to 48.632 ms ahead with the 50 ms setting. The next clock send occurred 53.7 to 57.5 ms after the pause began. At 25 ms, only 16.010 to 24.725 ms were queued. The next send followed resynchronization at 107 to 108.5 ms. The 50 ms setting applies to cancellable internal-clock overdubs. At 85 ms neither queue was sufficient.

## Preservation

[REC evidence notes](../recovery/research.md) · [Timeline checks](test_ranges231_ui.cjs) · [Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048715421)

All four software tracks passed. Use continuous segment names on both sides of a camera cut. A blinking REC lamp can also mean record-ready. Confirm the operation and unit before marking a completed sequence save. This study did not read or write an instrument, establish a complete image or demonstrate a restore without SYNC.

## Windows and installed applications

[Installation receipts](installations-2.35.json) · [Busy reader](windows-2.35.json) · [Cross-drive tests](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048801040/job/160934675620) · [Installation procedure](../desktop/install_check.md) · [Open issue #171](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)

Both builds passed the clean installation, upgrade from 2.34, interruption, rollback, restoration, retry, restart and removal checks for six desktop packages. Every accepted upgrade compared a restored profile digest with the original snapshot and checked project data. The interruption occurs after the first close. These checks leave real user profiles and physical instruments untouched.

Three Windows Setup jobs on the release installer failed after an app exit. No failed receipt was accepted. Two occurred after the first upgrade restart, before the new inter-visit measurement could be completed. The third occurred after the final restart. All three had 21 consecutive sharing violations on the executable at the exit gate. The later probes are diagnostics.

| Failed attempt | First later clear read | Separate passing job |
| --- | --- | --- |
| [Early diagnostic](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52049860100/job/160938123968) · final restart | None through 10,000 ms | [New machine](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52050290526/job/160939536068) |
| [Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048774861/job/160951505847) · first restart | 5,265 ms, then three clear reads | [Release retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048774861/job/160959714090) |
| [Independent recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52054110004/job/160951807217) · first restart | 8,782 ms, then three clear reads | [Recheck retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52054110004/job/160953797410) |

For each refusal, the process check found zero matching Studio copies. Each of two resource snapshots bracketed by denied reads counted one console entry outside the tracked test processes. These observations cannot identify the lock owner. On the successful release retry, the last clear executable reads were followed by clear pre-Setup reads 3,047 ms later for rollback and 2,860 ms later for retry. Each installer also saw a clear first executable read. The failed final-restart diagnostic had clear inter-visit checks too. A clear read is only evidence for that instant.

The [controlled reader](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/52048801040/job/160934675192) kept the exit gate closed. A later read cleared at 3,250 ms, followed by three clear samples. Reacquiring the file reproduced sharing violation 32. Keep the limits and the failed traces. A separate clean machine can confirm package integrity while the lock issue stays open.

## Reproduce

1. Run `node workstation/check_release235.cjs` with Node 24 for the published evidence. Run `node --test workstation/test_scene235.cjs monotribe/test_reconnect235.cjs` for controlled cases.
2. Use Playwright 1.62.1 with Chromium and its default test launch options. Run `node monotribe/test_reconnect235_ui.cjs`, `node workstation/compare_clock232.cjs` and `node monotribe/test_rehearsal_ui.cjs --long` on a quiet machine. The MIDI ports are simulated.
3. Compare the original two editor files using `node workstation/browser_pair235.cjs path/to/2.34/studio.html studio.html`. The script verifies both hashes. Preserve the prior results before repeating.
4. Use the [Mac workflow](../.github/workflows/studio-mac-235.yml) for matching desktop builds and the [release workflow](../.github/workflows/studio.yml) for installers. Windows executables are unsigned. Mac builds use ad hoc signing without notarization.
