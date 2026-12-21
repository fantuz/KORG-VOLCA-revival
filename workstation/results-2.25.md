# Studio 2.25 measurements

[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Interactive guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/) · [Seven downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.25.0) · [Reproduction](../DEVELOPMENT.md#studio-225-checks)

**Try the Balanced audio buffer first if you hear skips on Intel Mac.** All 12 Balanced recordings in the Mac clock study aligned. Interactive missed one marker and 39 voice deadlines across two Intel runs. Both buffers sometimes played slowly. Compare them on your own output. This buffer request is independent of the Live, Balanced and Stage scheduling modes.

These tests use synthetic projects, software audio and virtual ports. The three Mac models are GitHub-hosted machines. The Windows recording study includes a hosted runner and the shared development PC. The tests do not measure speaker, audio interface, physical MIDI or instrument response. The studies below use distinct workloads and denominators.

## Scheduling stalls

[Mac clock explorer](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/clocks.html) · [Per-take analysis](mac-clocks-2.25.md) · [All 24 traces](clock-restarts-2.25.json) · [Run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857106823)

A scheduling delay can spoil a beat even if the clock keeps pace over the whole song. The one-minute rehearsal now shows the first gap of at least 125 ms that coincides with a voice missing its deadline. It reports the remaining time on entry and after setup, the grid offset and the next sounding step. Check the full late-voice and restart counts for later incidents. Sustained slowdown warnings are separate. They track intervals before and after bar 20.

| Mac | Buffer | Aligned / 4 | Markers | Early | Later | Late voices | Restarts | Seconds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| macos-15-intel | Interactive | 3 | 639 | 1 | 2 | 39 | 1 | 60.22–62.65 |
| macos-15-intel | Balanced | 4 | 640 | 3 | 1 | 0 | 0 | 60.74–62.31 |
| macos-15 | Interactive | 4 | 640 | 0 | 1 | 0 | 0 | 60.13–61.43 |
| macos-15 | Balanced | 4 | 640 | 2 | 0 | 0 | 0 | 60.14–60.72 |
| macos-26 | Interactive | 4 | 640 | 3 | 1 | 0 | 0 | 60.82–61.70 |
| macos-26 | Balanced | 4 | 640 | 2 | 1 | 0 | 0 | 60.37–61.87 |

The 24 minutes finished with **3,839 of 3,840 markers**. All 16 Apple silicon runs aligned without late voices. On Intel, both Interactive exceptions started with a long gap. A positive entry means that some time remained before the deadline. A negative margin means it was already missed.

| Intel Interactive | Step | Gap | Entry | Least margin | Following step | Following margin |
| --- | --- | --- | --- | --- | --- | --- |
| Fresh | 102 | 177.2 ms | +8.314 ms | −23.613 ms | 103 | +120.582 ms |
| Retry | 368 | 219.5 ms | −29.634 ms | −52.854 ms | 369 | +68.121 ms |

A later 464.8 ms gap in the first run delayed 21 voices at step 216. Step 217 restarted with a 109.043 ms grid shift and two further late voices. That made 31 late voices in total. A replay models a return to the grid by step 279. The actual log confirms zero offset by the end of the take. It cannot identify the missing marker. The retry retained all 160 markers despite eight late voices. On both runs the first reported stall left the following step on the original grid. In a separate forced restart, fractional grid offsets can display extra decimal places from floating-point subtraction.

The [archived 2.24 Balanced retry](mac-clocks-2.24.md) reproduces seven late voices at step 227 after a 249.6 ms gap. [Replay](replay_clock225.cjs) holds that event fixed and models the next step with different wait times. This exercise does not count as a new Mac observation.

## Cold Record

[Try every pair](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/#record) · [Raw observations](polling-2.25.json) · [Hosted run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857185173) · [Method](live-start.md#cold-record-checks-in-225)

**Use Prepare recording before a timed start.** It cut the median wait after pressing Record on all five computers. Asking for shorter checks on cold starts gave mixed results. The 95th percentile improved by 26.7 ms on Apple silicon running macOS 26, but rose by 10.5 ms on macOS 15 and 30 ms on Intel. Median click time rose on all three Macs. These are two policies within Studio 2.25.

Intel accounted for all 19 late opening voices, 12 with fixed timers and seven with Studio’s usual policy. The latter take (index 25) lacked preceding silence. Its first WAV signal was at sample 2,212 with a −1,628-frame discrepancy. It remains visible in the guide, outside the latency percentiles. The clock had already advanced by the first check, so the take never requested a shorter timer.

Four fresh browsers on each computer ran 20 randomized pairs apiece. Each pair used fresh pages of the same 2.25 editor, the same dense Live opening, the same silent cue, a 40 ms clock threshold and a 44 ms lead. One arm always requested 8 ms timers. Studio could request up to three 4 ms checks close to the target. Each arm went first ten times per block. The saved seeds reproduce order, not exact timing.

**799 of 800 clicks** qualified, yielding 399 complete pairs. Timing requires at least 128 preceding silent frames, an onset no earlier than arming, agreement between the writer and its WAV sample, and an independent tap on the same graph frame. Unverified observations stay in the raw data. The 95th percentile uses nearest rank. All times are milliseconds.

| Computer | Verified fixed / Studio | Fixed median | Studio median | Fixed p95 | Studio p95 | p95 change |
| --- | --- | --- | --- | --- | --- | --- |
| [Apple silicon · macOS 26](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857185173/job/156988486566) | 80 / 80 | 173.04 | 195.04 | 367.74 | 341.04 | -26.70 |
| [Apple silicon · macOS 15](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857185173/job/156988484380) | 80 / 80 | 188.29 | 192.44 | 367.64 | 378.14 | +10.50 |
| [Intel · macOS 15](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857185173/job/156988488254) | 80 / 79 | 200.87 | 219.72 | 302.02 | 332.02 | +30.00 |
| [Windows · Hosted](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857185173/job/156988487629) | 80 / 80 | 81.62 | 81.92 | 85.32 | 85.12 | -0.20 |
| Windows · Local | 80 / 80 | 143.99 | 140.84 | 164.54 | 172.64 | +8.10 |

The last column is the difference between the two p95 values. The table below uses the median of within-pair differences. Negative changes mean less time to the first signal. The last two columns cover all 80 Studio clicks and all 160 openings respectively, even when an onset cannot be verified. A timer request is not a guarantee of its actual delay.

| Computer | Pairs | Median change | Studio faster | Ties | Shorter check requested | Late opening voices |
| --- | --- | --- | --- | --- | --- | --- |
| Apple silicon · macOS 26 | 80 | +12.45 | 32 | 0 | 55 | 0 |
| Apple silicon · macOS 15 | 80 | +11.95 | 37 | 0 | 44 | 0 |
| Intel · macOS 15 | 79 | +11.60 | 38 | 0 | 12 | 19 |
| Windows · Hosted | 80 | +0.30 | 35 | 2 | 76 | 0 |
| Windows · Local | 80 | -3.00 | 53 | 0 | 80 | 0 |

### Longest verified Studio click

| Computer | Slowest Studio click | Clock wait | Longest gap | Repeated readings | Long intervals total | Count |
| --- | --- | --- | --- | --- | --- | --- |
| Apple silicon · macOS 26 | 375.84 | 314.10 | 22.30 | 27.00 | 216.40 | 12 |
| Apple silicon · macOS 15 | 409.44 | 351.00 | 34.90 | 27.50 | 249.40 | 13 |
| Intel · macOS 15 | 556.72 | 473.50 | 55.60 | 14.10 | 349.40 | 10 |
| Windows · Hosted | 88.72 | 30.00 | 12.60 | 4.80 | 0.00 | 0 |
| Windows · Local | 191.54 | 111.60 | 10.70 | 4.60 | 0.00 | 0 |

Clock wait is only part of the total. A sequence of unchanged positive readings ends if an interval exceeds 16 ms. A callback gap can conceal progress. The last two columns give the total duration and number of these longer intervals. The largest gap can overlap them.

### Prepare before the set

Finish any timing test and stop playback. Disconnect MIDI, select the internal clock and turn off Overdub. Choose **MIDI → Timing → Prepare recording**. Close Timing and press **Record set** when ready. Reopen the panel after recording to read the wait details.

| Computer | Verified cold / prepared | Cold median | Prepared median | Preparation | Combined |
| --- | --- | --- | --- | --- | --- |
| Apple silicon · macOS 26 | 20 / 20 | 184.84 | 52.04 | 172.50 | 224.79 |
| Apple silicon · macOS 15 | 20 / 20 | 192.24 | 51.74 | 164.00 | 215.39 |
| Intel · macOS 15 | 20 / 20 | 205.42 | 53.42 | 262.50 | 315.47 |
| Windows · Hosted | 20 / 20 | 80.32 | 51.72 | 45.00 | 96.87 |
| Windows · Local | 20 / 20 | 142.29 | 52.24 | 118.50 | 171.49 |

This separate comparison used 20 cold and 20 prepared starts per host. 200 of 200 onsets qualified. Combined is the median of each preparation duration plus its own click. Preparation leaves the output open. It moves some of the wait before the button press and can cost more time for an immediate take.

## Intel timing

[Worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/intel.html) · [Short comparison](intel-deadlines-2.25.md) · [Source data](intel-2.25.json) · [Timeout progress](phase-recovery.md#a-short-timing-check-timed-out)

A single audible Bass VCO 1 reference opening can now reserve six nodes during the existing local Live wait. The [historical miss](results-2.24.md#exceptions) required 34.83 ms of setup. The 24 ms lead left a −10.83 ms margin. Allowing 44 ms in the same-work model leaves +9.17 ms. The actual reference lead remains 24 ms.

On one Intel browser host both editions aligned 31 of 32 short takes with all 192 attacks. The median Live reference margin rose from 18.195 to 24 ms. The minimum remained 18.195 ms. Late voices fell from ten to zero. The 2.25 exception still had a 5,376-frame jump at WAV sample 128. The source of that discontinuity remains unknown.

### Paired applications

[Same-host data](intel-apps-2.25.json) · [Comparison run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50860577147)

| Engine | Studio | Short Live | Aligned | Late voices | Restarts | Minutes aligned | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop | 2.24.0 | 12 | 10 | 11 | 1 | 3 | 0 | 0 |
| desktop | 2.25.0 | 12 | 12 | 0 | 0 | 3 | 8 | 0 |
| browser | 2.24.0 | 4 | 4 | 0 | 0 | 2 | 0 | 0 |
| browser | 2.25.0 | 4 | 4 | 0 | 0 | 2 | 0 | 0 |

The table isolates sustained Live pairs. Including the other workloads and Balanced controls, **2.25 aligned 80 of 80 short takes with no late voices**. Studio 2.24 aligned 77 of 80, with 12 late voices and one restart. Both recorded 928 attacks. The older desktop reproduced the −10.83 ms first margin on a Live reference. Eleven more voices ran late in a sustained take with a 1,107 ms gap. This is a single comparison on a shared Intel host.

Both editions aligned five of five full minutes. The older edition had no late voices. In the second 2.25 desktop minute, step 298 began 12.162 ms late after a 100 ms callback gap. Eight voices missed their deadlines, with a minimum margin of −17.967 ms. The pause fell below the 125 ms stall warning. **Check the late count even when the stall warning is clear.**

## Release checks

[First comparison](../docs/studio-2.25/Hosted-2.24-vs-2.25.json) · [Independent repeat](../docs/studio-2.25/Repeat-2.24-vs-2.25.json)

Open either comparison in **MIDI → Timing → Compare saved timing**. The 2.24 observations are preserved in their original chronological groups. The Studio 2.24 release shipped its second build. The two editions here ran on different machines. Avoid attributing changes in these totals to the code alone.

| Run | Studio | Takes | Aligned | Attacks | Voices | Late voices | Restarts | Longest gap (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hosted | 2.24 | 192 | 191 | 1580 | 35648 | 0 | 0 | 102.2 |
| Hosted | 2.25 | 192 | 192 | 1600 | 36336 | 0 | 0 | 271.1 |
| Repeat | 2.24 | 192 | 192 | 1600 | 36336 | 1 | 0 | 192.1 |
| Repeat | 2.25 | 192 | 192 | 1600 | 36336 | 6 | 0 | 760.5 |

### Exceptions

| Run | Host | Engine | Load | Pair | Mode | Trace | Attacks | Late voices | Restarts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Repeat | Intel Mac | chromium | sustained | 2 | balanced | aligned | 20 | 3 | 0 |
| Repeat | Intel Mac | chromium | sustained | 4 | live | aligned | 20 | 3 | 0 |

Across the two builds, **384 of 384 short takes aligned**. Both exceptions above were sustained Chromium runs on the independent Intel host. Balanced pair 2 had a 201.7 ms maximum gap and a −20.815 ms minimum margin. Live pair 4 had a 760.5 ms maximum gap and a −32.276 ms minimum margin. A maximum gap and a minimum margin can occur on different steps.

### Apple silicon repeat

[Three launches](arm-recheck-2.25.json) · [Disk image run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50865295547)

All three launches of the release disk image completed on macOS 26. **All 54 short takes aligned**, with 408 attacks and no late voices or restarts. The 2.24 timeout did not recur. All three minutes captured their 480 markers without restarting. In the second minute, step 410 entered with 103.167 ms to spare after a 30.6 ms callback gap. Six voices finished setup 24.833 ms late. The third minute contained a 277.7 ms gap without a late voice.

### Continuous rehearsals

[Minute traces](rehearsals-2.25.json) · [Try the local Live minute](../docs/studio-2.25/Rehearsal-2.25.json)

| Host | Mode | Trace | Attacks | Late voices | Restarts | Seconds | Residual (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Local Windows x64 | live | aligned | 160 | 0 | 0 | 60.13 | 0.285 |
| Local Windows x64 | balanced | aligned | 160 | 0 | 0 | 60.22 | 0.285 |
| Ubuntu x64 | balanced | aligned | 160 | 0 | 0 | 60.22 | 0.295 |
| Windows x64 | balanced | aligned | 160 | 0 | 0 | 60.22 | 0.295 |
| Apple silicon | balanced | aligned | 160 | 0 | 0 | 61.33 | 0.285 |
| Apple silicon probes only | balanced | aligned | 160 | 0 | 0 | 60.81 | 0.293 |
| Apple silicon Electron | balanced | aligned | 160 | 0 | 0 | 60.23 | 0.285 |
| Intel Mac | balanced | aligned | 160 | 0 | 0 | 60.44 | 0.295 |
| Intel Mac probes only | balanced | aligned | 160 | 0 | 0 | 60.22 | 0.249 |
| Intel Mac Electron | balanced | aligned | 160 | 0 | 0 | 61.36 | 0.295 |
| Ubuntu x64 | live | aligned | 160 | 0 | 0 | 60.13 | 0.295 |
| Windows x64 | live | aligned | 160 | 0 | 0 | 60.13 | 0.295 |
| Apple silicon probes only | live | aligned | 160 | 0 | 0 | 61.12 | 0.285 |
| Apple silicon | live | aligned | 160 | 0 | 1 | 62.98 | 157.542 |
| Apple silicon Electron | live | aligned | 160 | 0 | 0 | 60.98 | 0.285 |
| Intel Mac probes only | live | aligned | 160 | 0 | 0 | 60.42 | 0.295 |
| Intel Mac | live | aligned | 160 | 0 | 0 | 60.25 | 0.295 |
| Intel Mac Electron | live | aligned | 160 | 0 | 0 | 62.44 | 0.295 |

All 18 minutes preserved all 2,880 markers with zero late voices. The independent Apple silicon browser restarted at step 346 in the dense Live minute. After a 365.4 ms gap, the scheduler moved that step by 160.667 ms. It finished with zero offset. A restart can preserve the marker count while moving their timing.

## Installation and compatibility

[Installation receipts](installations-2.25.json) · [Windows probes](windows-probes-2.25.json) · [Cross-drive evidence](lock-controls-2.25.json) · [Walkthrough](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.25/windows.html)

| Platform | Format | Release | Independent |
| --- | --- | --- | --- |
| Linux-X64 | All | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857480672/job/157008306565) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857488059/job/157013294698) |
| Windows-X64 | portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857480672/job/157008306391) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857488059/job/157013294527) |
| Windows-X64 | setup | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857480672/job/157008306569) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857488059/job/157013294378) |
| macOS-ARM64 | All | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857480672/job/157008303933) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857488059/job/157013292527) |
| macOS-X64 | All | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857480672/job/157008380417) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857488059/job/157013294244) |

Both rounds covered all six formats, including two Linux packages. Each completed clean installation, upgrade from 2.24, interruption of the test driver, rollback, profile restoration, retry, restart and removal. Projects, checkpoints, drafts and three samples were checked after recovery. The installation records pin source and package digests.

| Round | Busy exit | Read checks | First sample | Maximum bound (ms) |
| --- | --- | --- | --- | --- |
| Release | 7 | 21 | 21 | 62 |
| Independent | 7 | 21 | 21 | 25 |

The independent build’s [first Setup restart](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857488059/job/156982556488) left the executable busy at the two-second check. The driver failed that attempt. The editor and metadata were immediately readable. A [read-only follow-up](setup-locks-2.25.json) still saw Windows sharing code 32 at 5,765 ms and first observed exclusive access at 6,015 ms after observation began. These samples bound the change without identifying the reader. The successful retry used the same installer on a fresh machine.

Setup refused a busy destination with exit code 7. The maximum bound is the time at which availability was observed after exit. The actual release time of a locked file could be earlier.

### Recovery across drives

[Two separate Windows volumes](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50856839642/job/156967930065) held the pinned 2.24 Setup and ZIP test data and the independent backup. Each run verified the destination drive change, retained an interrupted 32-byte project and separately stopped a profile copy after the project passed validation. Only 32 bytes of a 187,493-byte storage file were written. No application was present in the partial copy. Reusing that path was refused. A fresh restore reopened the project, draft, checkpoint and three samples with matching Project MIDI bytes.

The first two portable attempts stopped before the snapshot with Windows sharing code 32 ([first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50855858117/job/156964495292), [second](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50856289554/job/156966015386)). The successful host observed immediate availability after all four exits. The cause of the earlier locks is unknown. The standalone preflight covered 61 generated controls.

**Keep a verified independent copy and a complete installer.** Power loss during Setup and automatic rollback remain unverified. Desktop packages lack publisher signatures and Mac notarization.

The [21-editor comparison](continuity-2.25.json) reopened all 20 earlier Project MIDI exports, including both archived 1.0 candidates. It verified six byte-identical sequence exports, 251 attacks, 32 loopback events and stem renders within one 16-bit sample unit.

## Bass and Keys research

[Declared review ranges](../recovery/coverage-2.25.md) expose absent first and last decisions even when every retained entry agrees. The checker keeps competing histories and withdrawals from both custodians. All 37 focused history and range tests passed with fictional data. [Physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) still requires evidence from matching hardware. No instrument was connected or modified.

## Provenance

[Release revision](https://github.com/fantuz/KORG-VOLCA-revival/tree/d62d3fa7ae5ea8fbef966ba5d52e73e12cf8c96b) · [Release jobs](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857480672) · [Independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857488059) · [Browser checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857117963) · [Recovery checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857103802)

The [earlier checkpoint](https://github.com/fantuz/KORG-VOLCA-revival/tree/a43d798246b1f812f00256e88c249d4db6449ed9) used for the browser studies contains the identical editor. Later changes to packaged documentation and release checks left the application bytes unchanged.

GitHub reported no available Apple silicon runner on four attempts ([recording study](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857185173/job/156969142959), [independent installation](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857488059/job/156982556288), [release installation](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857480672/job/156994813611), [independent installation](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50857488059/job/156999622306)). The affected jobs completed on retry. The Windows Setup failure described above occurred during a running job. It is preserved separately from the passing installation receipts. The timing archives retain original job numbers. GitHub assigns new job numbers when it carries successful jobs into a later attempt.

- Editor SHA-256 `f340004b8aba2fe37d7b2544ebabae0e4f73b088dc1d07e3d26ef981f5a09466`
- Offline ZIP SHA-256 `49b4b48c22258ef73bb5e74edc6105dbbfc305f3e54b53da5d9789e4b2c7fe9a`
