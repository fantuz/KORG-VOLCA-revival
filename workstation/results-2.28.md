# Studio 2.28 · Timing, scene recording and installer results

[Replay the example](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html#scenes) · [Illustrated guide](guide-2.28.md) · [All downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.28.0) · [Timing data](timing-2.28.json) · [Installation receipts](installations-2.28.json)

## Replay four jumps in 12 seconds

Open the example and choose **Replay take**. Expand **Launch history**. You should see moves at steps 9, 25, 33 and 73. Choose **Play** to follow the 1 → 2 → 1 order without the jumps. Use **Save take** to keep the performance. Use **Save project** separately to keep the original order.

![The saved chain above the four recorded launches](scene-take-2.28.png)

The public example saved and reopened with the same 96 steps, four applied jumps, complete set and virtual sequencer events. Automatic replay stopped after 11.99 seconds on the test host. The offline ZIP produced the same take. A [separate comparison](../recovery/monotribe_scenes.md) found a change at step 33 that no pitch check could detect. Two slots pointed to the same pattern. The last possible launch in a 4,096-step test was checked at step 4,089.

The take records the final musical data and the route through it. It omits incoming pulse times and the timing of changes to the sound. Keep audio as well if those matter. The [physical evidence review](../recovery/research.md) separates observed part masks and the linked handoff from a saved sequence. Neither physical MONOTRIBE was accessed.

## Record and replay on both clocks

The deployed [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) completed **128 turns** with 232 competing tasks of approximately 6 ms. The [test](../monotribe/test_scene_take_ui.cjs) used simulated MIDI, a muted audio graph and an independent pitch check. No expected attack was missing. There were no wrong pitches, incorrect slots, missed samples or echoed clock pulses in this run.

| Pages pass | Turns | Applied launches in take | MIDI attack error p95 / peak, ms | Longest near-silence, ms |
| --- | ---: | ---: | ---: | ---: |
| Internal recording | 32 | 16 | 4.446 / 4.694 | 0.042 |
| Internal replay | 32 | 16 | 5.459 / 5.708 | 0.042 |
| Incoming clock recording | 32 | 15 | 13.309 / 16.267 | 0.042 |
| Incoming clock replay | 32 | 15 | 7.309 / 10.491 | 0.042 |

The internal pass reached step 257 and included the final launch. The incoming clock stopped on step 256, before the jump took effect. Internal clock interval error during recording was 0.338 ms at p95 and 15.985 ms at peak. During replay those values were 0.366 and 0.622 ms. These timestamps describe browser scheduling. Physical MIDI timing remains unmeasured.

### What happens during a longer pause?

In the [first local rehearsal](../monotribe/scenes.md), other test suites were running. The sampler missed 77,056 frames on internal replay, and the simulated MIDI output logged 29 of 32 attacks. The missing frames leave the audible outcome uncertain. A second local run completed 128 turns. Both observations matter.

A separate [diagnostic](../monotribe/scene_delay_ui.cjs) blocked the main thread before a known internal launch in a 64-step take at 192 BPM. It kept the normal thresholds in the release tests. The 32,768-frame audio buffer covered the control and all three pauses. Each run produced eight MIDI attacks.

| Pause | Nominal lead | Audio start relative to launch | Requested MIDI attack relative to launch | Incorrect midpoint pitches |
| --- | ---: | ---: | ---: | ---: |
| None | 12 clock pulses | 0 ms | +4.925 ms | 0 |
| 250 ms | 6 pulses | 0 ms | +179.233 ms | 0 |
| 250 ms | 12 pulses | +99.333 ms | +99.233 ms | 0 |
| 500 ms | 12 pulses | +350.000 ms | +349.900 ms | 1 |

Six pulses before the boundary, the audio had already been scheduled. MIDI could still be delayed. Starting the pause earlier blocked preparation of both. Each deliberate stall triggered a MIDI stop, position and continue sequence before final stop. A correct attack count alone cannot establish timely playback. Track [long scene stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/273) separately from the Mac measurements below. These windows do not reproduce the exact cause of the first overloaded run.

## Short Studio trials

All **1,600 measured attacks** were present in **192 trials**. No transport restarted. [Eight voices were late](https://github.com/fantuz/KORG-VOLCA-revival/issues/274) in one Balanced Chromium trial on Apple silicon. A callback arrived 26.5 ms late at step four after a 166.7 ms gap. The smallest voice margin was −37.167 ms. The six measured markers still had a maximum residual of only 0.053 ms in that trial. A marker measures its own placement, so it can miss a late backing part.

The [release run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780) used the packaged desktop app and Chromium on each machine. Linux and Windows each tested two desktop packages. Counts pool the Live, Balanced and Stage trials. The last column is the Live median from a software action to a measured audio frame, including startup. It excludes any physical output device and MIDI interface.

| Host and log | Trials | Attacks / expected | Late voices | Restarts | Peak residual, ms | Live median to audio, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Apple silicon · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158716288832) | 18 | 136 / 136 | 0 | 0 | 0.291 | 212.36 |
| [Apple silicon · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158716288832) | 18 | 136 / 136 | 8 | 0 | 0.289 | 258 |
| [Intel Mac · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158716288052) | 24 | 256 / 256 | 0 | 0 | 0.295 | 302.14 |
| [Intel Mac · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158716288052) | 24 | 256 / 256 | 0 | 0 | 0.295 | 225.54 |
| [Windows · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158703228575) | 36 | 272 / 272 | 0 | 0 | 0.295 | 66.7 |
| [Windows · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158703228575) | 18 | 136 / 136 | 0 | 0 | 0.295 | 71.05 |
| [Linux · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158703229076) | 36 | 272 / 272 | 0 | 0 | 0.295 | 66.7 |
| [Linux · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158703229076) | 18 | 136 / 136 | 0 | 0 | 0.295 | 70.15 |

This time both Mac engines used a single renderer per series and a fresh audio context for each mode. In [2.27](results-2.27.md) Chromium opened a page for each pair. The new protocol improves within-host matching and limits what we can infer across releases.

* Apple silicon tested at 48 kHz. In six of seven Live pairs the desktop reached audio first. Its median advantage within pairs was 88.55 ms.
* Intel tested at 44.1 kHz. Chromium reached audio first in seven of ten Live pairs. Its median advantage within pairs was 101.44 ms. Intel desktop startup is still a concern. The Live median was 194.53 ms in 2.27 and 302.14 ms here.

We matched by score, mode, order and rate. The median of differences within pairs can differ from the difference between medians. The two engines ran sequentially on each host. A single hosted run cannot establish which client is faster on a personal Mac.

## One-minute rehearsals

**All 1,280 markers arrived across eight runs.** There were no late voices or restarts, compared with two Mac Chromium restarts and one late voice in the [2.27 release measurements](results-2.27.md). The maximum residual across these minutes was 0.295 ms.

Each dense run schedules 5,504 voices, of which 160 are measured markers. The reference runs only play those markers. Residual is the largest displacement after a common offset is removed. Positive figures in the last column mean the wall clock advanced further than the audio clock. They include effects of the hosted environment.

| Host | App | Load | Attacks / expected | Late voices | Restarts | Largest gap, ms | Peak residual, ms | Wall minus audio, ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Apple silicon | Electron | dense | 160 / 160 | 0 | 0 | 113.2 | 0.285 | 523.1 |
| Apple silicon | Chromium | dense | 160 / 160 | 0 | 0 | 118.2 | 0.285 | 945.1 |
| Apple silicon | Chromium | reference | 160 / 160 | 0 | 0 | 120.6 | 0.293 | 49.7 |
| Intel Mac | Electron | dense | 160 / 160 | 0 | 0 | 222.7 | 0.295 | 1143.1 |
| Intel Mac | Chromium | dense | 160 / 160 | 0 | 0 | 212.6 | 0.295 | 285.3 |
| Intel Mac | Chromium | reference | 160 / 160 | 0 | 0 | 113.3 | 0.249 | 549.2 |
| Windows | Chromium | dense | 160 / 160 | 0 | 0 | 36 | 0.295 | 0.3 |
| Linux | Chromium | dense | 160 / 160 | 0 | 0 | 42.6 | 0.295 | -0.8 |

On Intel the dense Chromium difference between wall and audio time went from 2,897.6 ms in 2.27 to 285.3 ms in this run. Desktop went from 1,841.7 to 1,143.1 ms. Apple silicon Chromium went from 1,347.9 to 945.1 ms, but desktop went from 137.6 to 523.1 ms. The drift is variable and [remains open](https://github.com/fantuz/KORG-VOLCA-revival/issues/170).

### What changed when the tests were repeated?

The [first 2.28 build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51356483841) recorded one Intel Chromium restart in a short trial and one Intel desktop restart in a dense minute. The application source was identical. GitHub could not allocate the macOS 26 ARM64 host in three attempts, so the release workflow repeated the full matrix with macOS 15 for Apple silicon. The tables above report that complete matrix. Keep the earlier failures in view when deciding how much scheduling margin to use.

The [Intel study](intel-2.28.md) reproduces both earlier restarts from the four recorded callbacks. In a separate [same-machine comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51359980178), the two versions completed two passes each without a restart. Worst short residual fell from 36.576 to 16.939 ms. Short late voices rose from two to seven, all seven in one sustained 2.28 Live trial. The repeated data do not establish a consistent win.

In [controlled replays](mac-timing-2.28.md), the new protection avoided each 2.27 browser restart across 20 modeled callback placements. The older Intel roll produced zero late voices across eight modeled phases, down from two. The original callback history is incomplete. Different placements can still miss a deadline, and reading farther ahead can defer a last-second edit. See [the timing issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/57).

## Windows file locks

The [first independent recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51375246000/job/158730525607) stopped at **seed**, just after launching the previous 2.27 build. The executable returned Windows sharing code 32 in all 21 observations through 1,984 ms. The editor and metadata were available at 31 ms. Follow-up still found the executable busy at 4,765 ms and first found it free at 5,015 ms. The process check saw no matching Studio process during its 1,984–2,343 ms observation. The holder remains unknown.

This occurred **before** the controlled reader or a 2.28 upgrade attempt. Neither is necessary to reproduce a long lock. This also cannot establish what caused the earlier 2.27 failure. The two-second rule stopped the test. Later availability was recorded only for diagnosis.

Three other Windows hosts completed the full Setup sequence, including the [independent repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51375246000/job/158743870687) after the failure. Each host reopened 2.27 twice with copies of the same saved profile. The second visit kept a project open while the test held the executable and attempted an upgrade. After the refusal, the exported Project MIDI, checkpoint, draft and three samples still matched.

| Successful Setup checks | Reopen alone, ms | Reopen with refused Setup, ms | Slowest of eight exits, ms |
| --- | ---: | ---: | ---: |
| [Release Setup](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158729995063) | 3 | 4 | 46 |
| [Separate diagnostic](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51371411953/job/158717076943) | 23 | 8 | 30 |
| [Independent retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51375246000/job/158743870687) | 1 | 5 | 56 |

The successful rows measure time from observed application exit until all three files were seen to be available. Each file was accessible at its first check. The readings include observer delay. They do not establish exactly when any file was released. See the [complete receipts and interrupted attempt](installations-2.28.json) and [how to repeat the diagnostic](../DEVELOPMENT.md#studio-228).

The [file-lock fixtures](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51356544165/job/158665522037) produced 61 results on a separate Windows host. One deliberately held reader still blocked the last check at 1,984 ms. The follow-up found the executable free at 3,000 ms. The upgrade remained blocked. An otherwise successful read after 2,000 ms now also fails the deadline check.

The [recovery exercise](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51356544165/job/158665522344) used real 2.27 Setup and portable builds on disposable Windows storage. Both rejected partial copies across drives and reopened the project, draft, checkpoint and three samples. These runs concern desktop files. They establish nothing about firmware recovery.

Keep [the Windows issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) open. In [2.27](results-2.27.md) the first observed success on a problem reopen came at 5,250 ms. The second visit adds a controlled reader, takes longer and runs after the first visit. A difference between the pair cannot identify the owner of an unexpected lock.

## Build and installation evidence

The [release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780) built [7ed6713](https://github.com/fantuz/KORG-VOLCA-revival/commit/7ed67134c4f2924868c4b4ffe46ef510e1d99e3b). Each host ran 89 Python and 548 JavaScript tests. Local checks included 129 Python and 548 JavaScript tests. The portable ZIP reproduced byte for byte and its 194 file checksums passed. The example take also reopened from an extracted copy.

The [web suite](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51359067858) exercised the deployed Studio application with audio in Chromium 151, Firefox 153 and WebKit 26.5 on Linux. It covered Evening set, small screens, editing, undo and redo, reload and MIDI. The separate [recovery suite](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51359069843) passed all four jobs. Two earlier web runs found [version checks in the cold-start test](https://github.com/fantuz/KORG-VOLCA-revival/commit/febea089af804b0e712eb09f70961eddb5614665) and [old worksheet readers](https://github.com/fantuz/KORG-VOLCA-revival/commit/c0dd59592879dbe881cd1a451f67e37ad7c69e49) that needed updating. Those fixes left the release editors and the packaged downloads unchanged.

Five installer jobs tested both Mac disk images, both Windows packages and both Linux packages, including clean installation, upgrade from 2.27, interruption, rollback, retry and removal. The [additional recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51375246000) used the same Apple silicon DMG and Windows installer. The [Windows diagnostic](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51371411953) ran even while the Macs were waiting. All completed installation receipts identify the same package hashes as the release inventory.

The native packages lack publisher signatures. The Mac builds use ad hoc signing and have no Apple notarization. Keep system protections enabled.
