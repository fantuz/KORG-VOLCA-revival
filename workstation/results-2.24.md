# Studio 2.24 measurements

[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Compare recording clicks](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/) · [Seven downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.24.0) · [Reproduce the checks](../DEVELOPMENT.md#studio-224-checks)

**Prepare the recorder before a performance.** On four machines the median click-to-signal interval after preparation was 51.3–52.6 ms. A separate preparation step took 118.5–239.5 ms at the median. Ordinary cold starts still vary across machines. One hosted Mac desktop check timed out. All 18 continuous rehearsals aligned.

These observations use synthetic projects and software audio. The Mac tests ran on GitHub-hosted runners. Local Windows checks used muted Chromium. The timing marks describe the audio graph and recorded WAV. They exclude speakers, external interfaces, physical MIDI and the response time of a connected instrument. A real laptop sleep and restore, power loss during installation and physical firmware recovery remain untested.

## Clock stability

[Explore all 36 runs](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/clocks.html) · [Per-host observations](mac-clocks-2.24.md) · [Raw clock files](clock-restarts-2.24.json) · [Mac experiment](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803051470)

For live playing, **try Interactive first**, then compare Balanced on your own output. Interactive had no late voices. The buffer request is separate from the Live or Balanced scheduling mode. Balanced produced the narrowest range of elapsed times and one sustained warning. The new early check caught a slowdown on an Intel take that had no warning after bar 20. Playback ran slowly on all 12 starts.

All 36 minutes aligned with 5,760 markers and no scheduler restarts. The fifth macOS 26 trial, a Balanced retry, had seven late voices at step 227 after a 249.6 ms wake gap. It triggered neither sustained warning. Check the final report for late voices as well as watching the clock.

| Request | Finished | Early | Late | Either | Min (s) | Median (s) | Max (s) | Attacks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Interactive | 12 | 4 | 4 | 5 | 60.13 | 60.44 | 63.36 | 1920 |
| Balanced | 12 | 0 | 1 | 1 | 60.14 | 60.33 | 60.84 | 1920 |
| Playback | 12 | 12 | 12 | 12 | 68.77 | 87.80 | 96.11 | 1920 |

Early and late count runs with a sustained warning in bars 1–20 and after bar 20 respectively. One run can appear in both columns. Each machine requested each buffer four times, split between fresh and canceled starts. For a warning, two successive observations of at least one second must each advance by less than 95% of elapsed time and lose more than 125 ms together. The warning remains visible after recovery. [How to capture a snapshot](long-rehearsal.md).

The request is a browser hint. A hosted timing result cannot predict an individual audio device. A correctly aligned recording can still take too long to play.

## Recording latency

[Rank the clicks](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/#record) · [Raw clicks](cold-order-2.24.json) · [Preparation](prepared-2.24.json) · [Interruptions](record-resets-2.24.json) · [Mac measurements](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803056985)

The first dense local Live Record keeps the same 40 ms gate and 44 ms lead. Between 28 and 40 ms of audio time, Studio can check up to three times at 4 ms instead of 8 ms. An existing silent cue can wake a check. Only an actual clock reading can open the gate. A steady, warm clock may already have reached the threshold. Live keyboard input, MIDI Follow and Overdub do not receive this shorter poll.

### Fresh starts

Four fresh browser launches per machine rotated both editions and both buttons. Each 80-click block covered all 16 ordered pairs. Of 1,280 clicks, 1,279 passed the onset checks. A verified click requires at least 128 preceding silent frames, a nonnegative arm interval and a first signal no earlier than arming. For Record the saved PCM must also identify the writer’s first sample and the independent tap must agree on the graph frame. Unverified clicks stay in the data and outside the latency estimates. All times below are milliseconds. Percentiles use nearest rank. Host labels give the Mac processor and OS version.

| Host | Control | Studio | Verified | Median | p95 | Maximum | Late opening voices |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 26 | Record | 2.23 | 80/80 | 190.49 | 347.64 | 403.14 | 0 |
| Apple silicon 26 | Record | 2.24 | 80/80 | 187.89 | 391.94 | 457.24 | 0 |
| Apple silicon 26 | Play | 2.23 | 80/80 | 208.74 | 392.74 | 660.54 | 0 |
| Apple silicon 26 | Play | 2.24 | 80/80 | 198.69 | 358.94 | 412.04 | 0 |
| Apple silicon 15 | Record | 2.23 | 80/80 | 192.69 | 366.74 | 613.24 | 0 |
| Apple silicon 15 | Record | 2.24 | 80/80 | 189.89 | 363.34 | 613.64 | 0 |
| Apple silicon 15 | Play | 2.23 | 80/80 | 199.54 | 375.64 | 645.24 | 0 |
| Apple silicon 15 | Play | 2.24 | 80/80 | 197.39 | 382.14 | 615.94 | 0 |
| Intel 15 | Record | 2.23 | 80/80 | 179.22 | 258.02 | 282.82 | 0 |
| Intel 15 | Record | 2.24 | 80/80 | 183.37 | 273.42 | 375.32 | 0 |
| Intel 15 | Play | 2.23 | 80/80 | 175.42 | 277.42 | 697.12 | 0 |
| Intel 15 | Play | 2.24 | 79/80 | 174.62 | 291.12 | 328.52 | 10 |
| Windows | Record | 2.23 | 80/80 | 144.94 | 158.64 | 194.14 | 0 |
| Windows | Record | 2.24 | 80/80 | 143.34 | 161.24 | 219.04 | 0 |
| Windows | Play | 2.23 | 80/80 | 143.94 | 162.14 | 200.84 | 0 |
| Windows | Play | 2.24 | 80/80 | 144.39 | 160.14 | 200.04 | 0 |

The change below is Studio 2.24 minus 2.23 for cold Record. Positive values mean a longer wait.

| Host | Median change | p95 change | Maximum change |
| --- | --- | --- | --- |
| Apple silicon 26 | -2.60 | +44.30 | +54.10 |
| Apple silicon 15 | -2.80 | -3.40 | +0.40 |
| Intel 15 | +4.15 | +15.40 | +92.50 |
| Windows | -1.60 | +2.60 | +24.90 |

The lower medians on Apple silicon and Windows do not establish a general speedup. The macOS 26 tail increased by 44.30 ms and Intel regressed at the median and the tail. One dense Intel 2.24 Play click had zero preceding silent frames. All 640 Record clicks across the two versions qualified. These observations compare complete editions, so they cannot attribute the change to the shorter polling interval alone.

### Longest verified Record click

MIDI → Timing → Prepare recording now reports the first positive reading after the clock check began, the remaining wait to the target, the longest polling interval and the longest observed span of unchanged positive readings. The last two intervals overlap the wait. A long gap leaves the clock between callbacks unknown. A positive reading at the first check gives zero time to first progress.

| Host | Record total | First reading | Remaining wait | Longest poll gap | Flat span | Clock age |
| --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 26 | 457.24 | 0.00 | 396.80 | 29.00 | 328.80 | 42.67 |
| Apple silicon 15 | 613.64 | 0.00 | 556.80 | 270.90 | 233.90 | 42.67 |
| Intel 15 | 375.32 | 0.00 | 158.30 | 127.10 | 31.20 | 168.34 |
| Windows | 219.04 | 109.80 | 23.00 | 18.70 | 0.00 | 40.00 |

These are the slowest verified clicks, one per computer. The total also includes setup, recorder arming and the lead to first sound. The clock age is audio time at the successful check. Host load can affect individual trials. The Windows series used a shared desktop and a separate download check overlapped part of it.

### Preparing a take

Stop playback, disable Overdub, disconnect MIDI and select internal timing. Finish or cancel the timing test before preparing the recorder. Choose **MIDI → Timing → Prepare recording**. Close Timing and press **Record set** when ready. Preparation keeps the output open. A take starts only on Record. [Preparation details](live-start.md#prepare-recording-in-223).

| Host | Cold | Prepared | Cold median | Prepared median | Preparation | Combined |
| --- | --- | --- | --- | --- | --- | --- |
| Apple silicon 26 | 20/20 | 20/20 | 273.84 | 51.64 | 182.00 | 238.49 |
| Apple silicon 15 | 20/20 | 20/20 | 181.89 | 51.29 | 177.00 | 228.64 |
| Intel 15 | 20/20 | 20/20 | 170.62 | 52.57 | 239.50 | 292.42 |
| Windows | 20/20 | 20/20 | 143.84 | 52.39 | 118.50 | 170.89 |

Each group used 20 ordinary and 20 prepared clicks in a separate experiment. Combined is the median of each preparation plus its own click. It excludes the operator’s time between buttons. For an immediate take, adding preparation can increase elapsed time.

### After an interruption

| Host | Device reset | Writer retry | Freeze and resume |
| --- | --- | --- | --- |
| Apple silicon 26 | 70.94 / 50.84 | 70.92 / 51.34 | 68.19 / 50.94 |
| Apple silicon 15 | 71.62 / 50.64 | 70.24 / 50.99 | 77.64 / 50.79 |
| Intel 15 | 107.57 / 51.07 | 146.67 / 51.17 | 92.22 / 50.82 |
| Windows | 64.19 / 51.09 | 66.69 / 51.29 | 65.39 / 51.24 |

Each cell shows the median without / with preparation, four trials each. In 96 fresh pages an event simulated a device change followed by a reset, a rejected writer module, or a freeze and resume. Where appropriate the test used Restore audio. Each WAV began at the observed writer sample. The 40 ms threshold, 44 ms lead, original song and lack of MIDI access were checked on every trial. These results cover recovery of an already opened output. They are separate from cold starts.

## Intel alignment

[Inspect a timing file](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/intel.html) · [How the two clocks differ](phase-recovery.md#intel-alignment-in-224) · [Controlled trials](intel-probes-2.24.json) · [Complete rerun](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50806757780)

In the archived 2.23 Intel recording, the graph and WAV both measured the first signal at 50.431 ms relative to their respective starts. The recorder’s first block began on an earlier frame. Its mapping jumped by 5,376 frames at WAV sample 128. Replaying this jump reproduced all 20 displaced markers. The original warning remains in the UI and the exported CSV. The cause of that jump on the runner remains unknown.

Two other 2.23 reference takes had different problems. The Intel first voice finished setup 5.635 ms late. The Apple silicon third step was already 2.833 ms late on entry. The offline models distinguish these cases without adjusting the source reports. The older [2.22 restart models](results-2.23.md#intel-restart-diagnostics) remain separate.

The [initial comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803062638) returned a misleading green status because the logging pipeline hid two failures. The UI read the previous selection before the panel finished opening. A separate sparse Play click had no preceding silent frames and stopped the sequence after 10 of 20 Live clicks. We kept the [unverified reading](intel-incomplete-2.24.json), added explicit pipeline failure propagation and waited for the panel render. The rerun used the same two pinned editors. All 48 short takes aligned with 512 attacks, no late voices or restarts and a maximum aligned residual of 0.295 ms for each edition. It also covered 60 real button clicks, eight delayed openings and six modeled reports.

### Same Intel desktop and web host

[Disk image and browser data](intel-apps-2.24.json) · [Paired applications](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50804707671)

| Engine | Studio | Short Live | Aligned | Late voices | Restarts | Minutes aligned | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop | 2.23.0 | 12 | 11 | 0 | 0 | 3 | 0 | 1 |
| desktop | 2.24.0 | 12 | 12 | 0 | 0 | 3 | 0 | 0 |
| browser | 2.23.0 | 4 | 4 | 0 | 0 | 2 | 0 | 0 |
| browser | 2.24.0 | 4 | 4 | 0 | 0 | 2 | 0 | 0 |

Across **all** short workloads on this Intel host, 2.24 aligned 80 of 80 takes and 2.23 aligned 78 of 80. All 928 attacks per edition were present. The two 2.23 offsets affected a six-marker Balanced desktop take and a 20-marker Live desktop take. On a separate 2.23 desktop minute the clock advanced past step 67’s deadline after a 362.6 ms wake gap. The original deadline was 8,875 ms, the revised one was 8,977.342 ms, and the final shift returned to zero. None of the five 2.24 minutes on this host restarted. This is one comparison on one computer.

The two Intel DMGs and the two browser editors alternated versions within their respective groups on one host. The table counts the sustained Live side of each pair. All Balanced controls and the additional desktop workloads remain in the file.

## Hosted timing

[First comparison](../docs/studio-2.24/Hosted-2.23-vs-2.24.json) · [Independent comparison](../docs/studio-2.24/Repeat-2.23-vs-2.24.json) · [Minute traces](rehearsals-2.24.json)

Hosted is the first build. Repeat is the published build. Open these paired comparison files in MIDI → Timing → Compare saved timing. Each includes the archived 2.23 rows plus new 2.24 measurements. The two versions ran on different machines in these comparisons. Keep these observations separate from the paired runs on one Intel Mac.

| Run | Studio | Takes | Aligned | Attacks | Voices | Late voices | Restarts | Longest gap (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hosted | 2.23 | 192 | 192 | 1600 | 36336 | 0 | 0 | 123.2 |
| Hosted | 2.24 | 192 | 191 | 1580 | 35648 | 0 | 0 | 102.2 |
| Repeat | 2.23 | 192 | 191 | 1600 | 36336 | 2 | 0 | 148 |
| Repeat | 2.24 | 192 | 192 | 1600 | 36336 | 1 | 0 | 192.1 |

### Exceptions

| Run | Host | Engine | Load | Pair | Mode | Trace | Attacks | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hosted | Apple silicon | electron | sustained | 1 | balanced | Audio timed out. Keep Studio active and try again. | — | — | — |
| Repeat | Intel Mac | electron | reference | 1 | live | aligned | 6 | 1 | 0 |

All 383 completed short takes aligned. The missing Apple silicon take was the Balanced side of a sustained pair on macOS 26. It has no attack count. The Intel Live reference take entered step one with a 24 ms margin and finished setup 10.830 ms late. All six attacks remained aligned after the shift. The 192.1 ms maximum gap occurred in the published build. A longer gap alone does not establish a restart.

The [original Apple silicon image](arm-recheck-2.24.json) ran on [another macOS 26 runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50808391855) across three fresh launches. All 54 short takes aligned, with 408 detected attacks. All three Balanced minutes captured 160 markers each without late voices or restarts. A sustained Live take on the third launch had two late voices, a minimum margin of −3.167 ms and a 229.4 ms maximum gap. None of the three repeated Balanced checks timed out. These extra launches are counted separately. They do not replace the missing observation.

### Continuous minutes

| Host | Mode | Trace | Attacks | Late voices | Restarts | Seconds | Residual (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Local Windows x64 | live | aligned | 160 | 0 | 0 | 60.13 | 0.285 |
| Local Windows x64 | balanced | aligned | 160 | 0 | 0 | 60.22 | 0.285 |
| Windows x64 | balanced | aligned | 160 | 0 | 0 | 60.22 | 0.295 |
| Intel Mac | balanced | aligned | 160 | 0 | 0 | 60.22 | 0.295 |
| Intel Mac probes only | balanced | aligned | 160 | 0 | 0 | 60.24 | 0.249 |
| Intel Mac Electron | balanced | aligned | 160 | 0 | 0 | 60.26 | 0.295 |
| Ubuntu x64 | balanced | aligned | 160 | 0 | 0 | 60.22 | 0.295 |
| Apple silicon | balanced | aligned | 160 | 0 | 0 | 60.78 | 0.285 |
| Apple silicon probes only | balanced | aligned | 160 | 0 | 0 | 62.24 | 0.285 |
| Apple silicon Electron | balanced | aligned | 160 | 0 | 0 | 60.22 | 0.285 |
| Windows x64 | live | aligned | 160 | 0 | 0 | 60.13 | 0.295 |
| Apple silicon probes only | live | aligned | 160 | 0 | 0 | 61.28 | 0.285 |
| Apple silicon | live | aligned | 160 | 0 | 0 | 61.98 | 0.285 |
| Apple silicon Electron | live | aligned | 160 | 0 | 0 | 60.20 | 0.285 |
| Ubuntu x64 | live | aligned | 160 | 0 | 0 | 60.11 | 0.295 |
| Intel Mac probes only | live | aligned | 160 | 0 | 0 | 60.10 | 0.295 |
| Intel Mac | live | aligned | 160 | 0 | 0 | 60.34 | 0.295 |
| Intel Mac Electron | live | aligned | 160 | 0 | 0 | 60.40 | 0.295 |

The 18 complete rehearsals captured all 2,880 markers without late voices or scheduler restarts. [Open the local Live minute](../docs/studio-2.24/Rehearsal-2.24.json) in One-minute rehearsal. The first build used Balanced and the published build used Live. Each Mac also ran a light reference minute. The desktop rows use the packaged application. The other hosted rows use Chromium.

## Installation and compatibility

[Installation receipts](installations-2.24.json) · [Windows file probes](windows-probes-2.24.json) · [Isolated controls](lock-controls-2.24.json) · [Recovery walkthrough](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/windows.html)

**Which files shipped?** All seven packages came from [one complete build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803045320) at the same source revision. The macOS 15 Apple silicon job installed, upgraded and restored the exact disk image being distributed. The [first build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137) remained one installation short after a [fourth request](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137/job/156924479027) received no Mac. The first build's Apple silicon timing results and paired Intel measurements describe its own images. The six native hashes differ across builds. The editor and offline ZIP are byte-identical.

The installation and Windows data label the published run `release` and the other candidate `repeat`. The timing files retain chronological order. The release was assembled from the complete run’s original artifacts. Each independent installation receipt matched its native file hashes, version and revision. The standard staging checks verified every receipt and the portable checksums from all four platforms before preparing the draft.

| Platform | Format | Release | Other candidate |
| --- | --- | --- | --- |
| Linux-X64 | All | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803045320/job/156798363996) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137/job/156924573703) |
| Windows-X64 | portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803045320/job/156798364090) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137/job/156924481327) |
| Windows-X64 | setup | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803045320/job/156798364182) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137/job/156924481409) |
| macOS-ARM64 | All | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803045320/job/156798363964) | No runner |
| macOS-X64 | All | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803045320/job/156798363982) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137/job/156924480743) |

The published build passed all six desktop formats. The first build completed five. Linux checks both packages. Completed checks covered clean installation, upgrade from the pinned 2.23 version, a simulated driver interruption, rollback, restore, retry and removal.

| Round | Busy exit | Read checks | First sample | Maximum bound (ms) |
| --- | --- | --- | --- | --- |
| Release | 7 | 21 | 21 | 39 |
| Other candidate | 7 | 21 | 21 | 60 |

Windows Setup refused an occupied destination executable before copying. The last column is an upper bound on time to observed availability after the application closed. It does not identify the moment of unlocking. The portable jobs checked all six folder promotions.

The [first independent exercise](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50802221933) used different drives for the temporary launcher and the installed application. Windows refused that simulated move with error 17. The [corrected exercise](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50802664635) kept the simulation on the installed volume. It verified the registered Setup path and separately tested the portable ZIP. Both checked a saved Project MIDI file, retained a deliberately interrupted 32-byte copy and refused to reuse its destination. Recovery into fresh folders reopened the project, draft, checkpoint and three samples.

**Before upgrading, keep a complete installer and a verified independent copy.** If Setup stops during replacement, reinstall a complete version. These tests do not establish automatic rollback after power loss. Desktop packages lack publisher signatures and Mac notarization.

The [20-editor study](continuity-2.24.json) reopened all 19 older Project MIDI exports, including both archived 1.0 candidates. All six sequence exports were byte-identical. It checked 251 attacks, 32 loopback events and stem renders within one 16-bit sample unit.

## Bass and Keys research

The [two-register review](../recovery/range_sources.md#reconcile-two-review-registers) flags one-sided or shared gaps, moved review references and competing records while retaining withdrawals from both keepers. All 32 focused history and range tests passed on fictional cases. The [research note](../recovery/registers-2.24.md) separates inventory checks from [evidence still required on actual controllers](https://github.com/fantuz/KORG-VOLCA-revival/issues/9). No instrument was connected, backed up, modified or restored.

## Reproduction and provenance

[Application source](https://github.com/fantuz/KORG-VOLCA-revival/tree/1a509be870387a498df696bf9df1ea7bd09ca92c) · [Reproduction steps](../DEVELOPMENT.md#studio-224-checks) · [First build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137) · [Published build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803045320) · [Browser suite](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50806227240)

GitHub could not allocate a Mac for the first macOS 26 [clock](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803051470/job/156781791223) or [recording](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803056985/job/156781810916) job. The retries ran successfully. The first three requests to install the original image also had no available runner ([attempt 1](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137/job/156794423669), [attempt 2](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137/job/156813401370), [attempt 3](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803039137/job/156913210274)), as did an [additional macOS 15 request](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50842488141/job/156918049093). These jobs never ran. Previously completed checks appear once in the totals.

The first [browser attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803068259) saw a previous warning while the next file opened. The [second](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50804829935) timed out waiting for an export in a series of rapid downloads. The test now waits for the specific post-bar-20 result and spaces the requests while comparing each saved file. The application bytes stayed the same.

- Editor SHA-256 `1352def649e180d57949fa90dc1ca09d4c3b957f16bcf56ff7996bacdc137067`
- Offline ZIP SHA-256 `ba515fbe925d4fb2ca41cdecdfd4586e360dfe1c01715bf88d3b5956df105b2a`
