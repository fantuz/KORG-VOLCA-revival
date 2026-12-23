# Studio 2.29 · What changed in playback and recovery

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [All downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.29.0) · [Timing data](timing-2.29.json) · [Windows and Mac installation records](installations-2.29.json) · [2.28 baseline](results-2.28.md)

**For a dense arrangement, start with Balanced.** It can prepare an opening chord of eight or more attacks up to 208 ms ahead on steps two through five. For hands-on editing, choose **Live**. After a timing warning it can look through a safe rest earlier. Preparing music sooner can defer an edit to the next pass. See the [mode guide and exclusions](mac-timing-2.29.md).

**For a saved MONOTRIBE take, use Replay take.** In the half-second launch pause test the internal audio changed on time. If the external clock stops during a pause, a MIDI note can outlast the local audio. Save the performance route and the original set together.

## What happened to the backing notes?

The [2.28 opening](mac-timing-2.29.md#why-measure-backing-voices) contained eight late backing voices even though all six markers arrived. Replaying the assumed callback delays across 20 polling phases in [the scheduler test](test_mac229.cjs) changed that count from eight to zero. The original trace lacked some earlier timings. Each replay uses the same explicit assumptions.

The release trials below had zero late voices. Both Apple silicon engines used the new opening rule on two steps each. The absence of a repeat on a different host alone cannot establish causation. Further misses save recent scheduler readings in `lateHistory`.

The [release run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612) used the packaged desktop app and Chromium on each machine. Linux and Windows each tested two desktop packages. Counts pool the Live, Balanced and Stage trials. The last column is the Live median from a software action to a measured audio frame, including startup. It excludes any physical output device and MIDI interface.

| Host and log | Trials | Attacks / expected | Late voices | Restarts | Peak residual, ms | Live median to audio, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Apple silicon · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158936641509) | 18 | 136 / 136 | 0 | 0 | 0.295 | 193.36 |
| [Apple silicon · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158936641509) | 18 | 136 / 136 | 0 | 0 | 0.287 | 136.46 |
| [Intel Mac · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158915725634) | 24 | 256 / 256 | 0 | 0 | 0.295 | 195.05 |
| [Intel Mac · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158915725634) | 24 | 256 / 256 | 0 | 0 | 0.295 | 218.05 |
| [Windows · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158915725037) | 36 | 272 / 272 | 0 | 0 | 0.295 | 67 |
| [Windows · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158915725037) | 18 | 136 / 136 | 0 | 0 | 0.295 | 69.15 |
| [Linux · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158915725620) | 36 | 272 / 272 | 0 | 0 | 0.295 | 63.05 |
| [Linux · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158915725620) | 18 | 136 / 136 | 0 | 0 | 0.295 | 64.25 |

## What happened after the opening?

Each dense run schedules 5,504 voices, of which 160 are measured markers. The reference runs only play those markers. Residual is the largest displacement after a common offset is removed. Positive figures in the last column mean the wall clock advanced further than the audio clock. They include effects of the hosted environment.

| Host | App | Load | Attacks / expected | Late voices | Restarts | Largest gap, ms | Peak residual, ms | Wall minus audio, ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Apple silicon | Electron | dense | 160 / 160 | 0 | 0 | 100.5 | 0.285 | 342.4 |
| Apple silicon | Chromium | dense | 160 / 160 | 1 | 0 | 162.4 | 32.413 | 943.5 |
| Apple silicon | Chromium | reference | 160 / 160 | 0 | 0 | 94.8 | 0.285 | 22.7 |
| Intel Mac | Electron | dense | 160 / 160 | 0 | 0 | 160.3 | 0.295 | 838.5 |
| Intel Mac | Chromium | dense | 160 / 160 | 0 | 0 | 131.2 | 0.295 | 327.0 |
| Intel Mac | Chromium | reference | 160 / 160 | 0 | 0 | 206.2 | 0.249 | 1075.4 |
| Windows | Chromium | dense | 160 / 160 | 0 | 0 | 33 | 0.295 | -0.4 |
| Linux | Chromium | dense | 160 / 160 | 0 | 0 | 48 | 0.295 | -0.8 |

One marker in **Apple silicon Chromium** missed its deadline. At step 146 the scheduler had 122.167 ms left. The audio clock advanced 152 ms between the step reading and the ready reading for voice 21, MIDI note 43. The marker was ready 29.833 ms late. Block three had a peak residual of 32.413 ms. Its wall time was only 1.367 ms shorter than audio time. Most wall-clock slippage came in the last two blocks. Those are separate observations.

Reconstructing the score puts 20 backing events before that marker. The available trace cannot split the delay between voice preparation, meter work and a browser pause. The 102.1 ms wake interval was measured before step entry. [Track the next experiment](https://github.com/fantuz/KORG-VOLCA-revival/issues/276).

The 2.28 release recorded no late voices in its eight minute tests. Dense wall-minus-audio differences in that release were 523.1 and 945.1 ms on Apple silicon, then 1,143.1 and 285.3 ms on Intel, desktop first. This time both desktop gaps were smaller. Intel Chromium's dense gap increased and its reference minute showed a larger discrepancy than its loaded minute. Only the Mac runs directly compare the app and browser on the same minute-long score.

## Intel startup

The release tests used Electron 45.7.0 and Chromium 151.0.7922.34 at 44.1 kHz. Each row covers ten Live starts. The desktop started sooner in seven of the ten 2.29 pairs. The median paired advantage was 37.1 ms. This differs from subtracting the two group medians.

| Intel Live | Audio context, ms | Graph, ms | Wait for clock, ms | Action to audio, ms | Slowest, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| [2.28 desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158716288052) | 34.25 | 19.30 | 156.25 | 302.14 | 397.43 |
| [2.29 desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158915725634) | 16.55 | 14.90 | 109.95 | 195.05 | 227.65 |
| 2.28 Chromium | 5.80 | 9.25 | 126.10 | 225.54 | 295.03 |
| 2.29 Chromium | 4.30 | 7.50 | 119.55 | 218.05 | 341.55 |

We checked the estimates against the recorder's arm time plus the audio frame difference divided by sample rate. The individual phase medians need not sum to the median start time. Time spent polling is already included in the clock wait.

The desktop median was 107.09 ms lower. The Chromium median was 7.49 ms lower and its slowest start took 46.52 ms longer. Different runner allocations and shorter context creation times confound the comparison across releases. The new silent wake and shorter final waits leave the audio clock threshold intact. They cannot explain the entire difference. The 2.29 Intel tests also prepared 29 silent Live steps early on desktop and five in Chromium. The separate offline replay of a late silent step avoided a 110.687 ms shift under the recorded callback schedule. A nine-voice deadline at step 103 remains outside that change.

### Same-host Chromium comparison

The [Intel workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428742645) checks both editor hashes before testing. It runs 2.28 then 2.29, then reverses the order on the same hosted Intel Mac. Each pass uses one renderer for 24 short trials, including ten Live starts, and a separate dense Balanced minute. All four passes must agree on browser version, sample rate, test order and workload to compare pairs. [Per-trial records](intel-2.29.json)

| Pass | Short markers | Late voices | Restarts | Peak residual, ms | Live median, ms | Minute markers | Late voices | Restarts | Peak residual, ms | Wall minus audio, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 228a | 256 / 256 | 1 | 0 | 37.052 | 194.89 | 160 / 160 | 0 | 0 | 0.295 | 906.6 |
| 229a | 256 / 256 | 0 | 0 | 0.295 | 214.04 | 160 / 160 | 5 | 1 | 297.052 | 2727.9 |
| 229b | 256 / 256 | 0 | 0 | 0.295 | 197.35 | 160 / 160 | 0 | 0 | 0.295 | 372.9 |
| 228b | 256 / 256 | 0 | 0 | 0.295 | 202.69 | 160 / 160 | 0 | 0 | 0.295 | 340.5 |

In order 2.28 → 2.29, four of ten 2.29 Live starts were faster. Median paired change was **+27.59 ms**. In reverse order, six of ten were faster and median change was **−43.60 ms**. Pooling the 20 matched differences gives **+8.00 ms**. We found no consistent Intel browser startup advantage. This comparison did not pair the desktop releases on one machine.

One earlier-version short test had a late sustained Live voice. The first 2.29 minute had a much larger event. An 800.8 ms callback gap left 68.714 ms before step 93. Step 94 began with 170.494 ms to spare. By the seventh voice its margin was −386.785 ms. That is a **557.279 ms** advance of the audio clock within step 94. Five backing voices were late. Step 95 entered 261.785 ms late and the scheduler moved it by 296.785 ms including its 35 ms lead. Playback retained all markers with a 297.052 ms residual. The next 2.29 minute had no such event.

The [offline check](check_release229.cjs) reconstructs the pitches and tracks from the original score, passes the five measured deadlines to the scheduler and verifies the shift. The first two individual setup times were unavailable. An earlier wake alone cannot guarantee timely setup if the browser stalls **during** a step. [Investigate long callbacks](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and [compare Mac clocks](https://github.com/fantuz/KORG-VOLCA-revival/issues/170).

## Does a saved performance survive a browser pause?

In [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html#scenes), choose **Replay take**. Studio can schedule up to 750 ms of a known take ahead when it can safely cancel queued work. Live launch decisions and recording retain shorter windows. If a controller supplies the clock, Studio still needs the incoming pulse to launch a scene. [Playback rules](../monotribe/scenes.md)

The [2.28 test](results-2.28.md) lost the intended pitch at a launch during a half-second pause. Audio was 350 ms late and the MIDI timestamp was 349.9 ms late. These are the 2.29 measurements on GitHub Pages in Chromium. Negative values mean early. MIDI here is the scheduled timestamp sent to a simulated port.

| Clock and pause | Attacks / releases | Audio launch, ms | MIDI launch, ms | Audio end, ms | MIDI end, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Internal, 250 ms across launch | 8 / 8 | 0 | +2.174 | 0 | −0.440 |
| Internal, 500 ms across launch | 8 / 8 | 0 | +2.943 | 0 | +2.914 |
| Internal, 500 ms across ending | 8 / 8 | 0 | −4.076 | 0 | +3.672 |
| Incoming, 500 ms across ending | 8 / 8 | +3.900 | +3.254 | +2.979 | +3.462 |
| Incoming stops before launch for 500 ms | 5 / 5 | Cancelled | Cancelled | See below | See below |

All five tests had zero wrong pitches, frame misses or clock echoes. During incoming clock loss the audio went quiet 252.642 ms after the last pulse. The emergency MIDI release waited until 511.983 ms. The browser could silence local audio while its main thread was blocked. A physical synth could still sustain until it receives the release. The local copy repeated all five scenarios, with silence at 251.950 ms and release at 503.283 ms for the dropout.

### Check actual delivery in software

A timestamp can look correct even when the message is submitted too late. The [receiver test](../monotribe/scene_receiver_ui.cjs) used a separate worker to consume scheduled data during a deliberate 500 ms pause. A 61-step take ended partway through the final turn.

| Blocked at | Due while blocked | Processed while blocked | Worker delay p95 / peak, ms |
| --- | ---: | ---: | ---: |
| Clock pulse 228 | 40 | 40 | 5.709 / 10.953 |
| Clock pulse 354 | 13 | 13 | 5.513 / 10.197 |

Both runs delivered one Start, 366 clocks, eight note pairs and one Stop. Both had an exact audio ending and an empty queue. To repeat with Node and Playwright Chromium installed, run `node monotribe/scene_receiver_ui.cjs https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html` at the repository root.

Four more 32-turn passes alternated recording and replay with internal and incoming clock. Across 232 competing 6 ms tasks there were no missed samples, wrong pitches or echoes. The largest MIDI timestamp deviations in the internal pair were 5.119 and 4.824 ms. With incoming clock they were 15.310 and 12.135 ms. See `monotribePages` in the [data](timing-2.29.json). [Longer pauses and physical delivery](https://github.com/fantuz/KORG-VOLCA-revival/issues/273) remain open.

## Recover what was visible on two MONOTRIBEs

![Unit A step 3. The three observed parts are active and the hat observation remains unknown.](active-step-2.29.png)

[Save the synthetic worksheet](https://raw.githubusercontent.com/fantuz/KORG-VOLCA-revival/main/workstation/monotribe-lights-2.29.json) and choose **Inventory → Monotribe SYNC → Open worksheet** in [Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian). You can also [generate it inside Studio](guide-2.29.md). We saved the sample from the public editor, compared its contents with the generated example and reopened the JSON there.

The [OS 2 addendum](https://www.hexawe.net/mess/bleHOLe/monotribe_OS%20v20_EFGSJ1.pdf#page=1) describes the global ACTIVE STEP light when no individual part is selected. Blinking on A at step 3 admits only a skipped hat given the three observed active parts. B at step 1 has 14 compatible combinations. Neither result overwrites any unknown observation. A still photo cannot establish blinking.

The checker covers 324 combinations of four three-state part observations and four light states. Keep the recordings, Saved and Live observations, and [SYNC evidence](../recovery/tribe_sync.md) separate per unit. This is [preservation research](../recovery/research.md) using synthetic observations. No physical backup or restoration was attempted.

## Windows file locks and recovery

The first two [diagnostic attempts](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51430028312) stopped during checks of the installed 2.28 app. The first conflict came [after the reader control](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51430028312/job/158920306615). The second appeared [on reopen alone](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51430028312/job/158921576721). Neither needed Setup running during that visit. A controlled reader was unnecessary for the second failure.

In both traces the executable returned sharing code 32 for all 21 probes through 1,984 ms. The editor and metadata were free immediately. The observer began 1 and 22 ms after process exit respectively. Relative to that start, the executable was still busy at 2,750 ms and first observed free at 3,000 ms. The process check found zero matching copies. Windows Restart Manager reported one console-category user in both snapshots. This cannot identify a lock owner.

A [third independent host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51430028312/job/158922918530) passed both controls and the busy Setup refusal. After rollback and retry it hit the same symptom on **2.29**. Its executable was still busy at 4,000 ms and first observed free at 4,250 ms. Again the resource snapshot counted one console user and the process check found zero copies.

All three tests remained failures. [Replay the three traces](../desktop/test_locks229.py) with `python -m unittest desktop.test_locks229` from the repository root. The test uses recorded read results and simulated time. Neither a resource hint nor later access changes the two-second decision.

[Controlled tests](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428737281) produced [62 file and installer fixtures and two recovery records](windows-2.29.json). Windows reported the known reader while held and no user in the snapshot after release. The separate long hold passed the two-second point still busy. Its first successful follow-up at 3,250 ms left the failure intact. Disposable portable and installed copies of 2.28 rejected interrupted cross-drive copies, preserved the originals and reopened the restored project with all three samples, draft and checkpoint.

### Six Windows Setup attempts

The [installation records](installations-2.29.json) retain all three interrupted attempts separately from three full passes. In each completed run the deliberate reader produced code 32. Busy Setup refused with exit 7, leaving the installation intact. Each host later completed upgrade, restart after interruption, rollback, restoration, retry and removal. The results describe six specific CI hosts. They cannot estimate the chance of a lock on a user's machine.

| Complete run | Reopen alone, ms | Reopen with reader, ms | Reopen during Setup, ms | Slowest of nine exits, ms |
| --- | ---: | ---: | ---: | ---: |
| [Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158944001156) | 2 | 6 | 12 | 26 |
| [Independent](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51436972473/job/158944294929) | 23 | 6 | 1 | 23 |
| [Diagnostic, fourth attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51430028312/job/158926317264) | 19 | 9 | 1 | 33 |

The table includes the observer start delay and ends when all three files have been observed free. [How the control works](../desktop/install_check.md). If an upgrade reports a busy file, save the project, close Studio and let file activity finish before trying again. Keep the original and the backup. [Follow the investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

## Release checks

All five release installation checks passed, including [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612/job/158954349635). The [independent Windows recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51436972473/job/158944294929) also passed. GitHub cancelled all six attempts at an [additional Apple silicon recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51436972473/job/158994222156) before a hosted Mac was assigned. We have one verified Apple silicon installation and no second result.

- [Tested source](https://github.com/fantuz/KORG-VOLCA-revival/tree/3d90f6461a9704249aeaa8d8b248c4cecd7c2587) · [Web and deployed routes](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428730771) · [Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428718102)
- [Release builds and five installation checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51428723612) · [Second Apple silicon and Windows checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51436972473) · [Windows diagnostics](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51430028312)
- For a local check of the published study, use a checkout containing this report. Run `node workstation/check_release229.cjs` to compare the Intel passes, reconstruct the step 146 voice order and step 95 restart, and verify the stored scene and light results. Run `python -m unittest desktop.test_locks229` to repeat the Windows conflicts. Neither command uses MIDI, audio equipment or a real installer.

The four build hosts ran 93 Python and 562 JavaScript tests each. They produced the same browser ZIP digest. We checked each native download against its installation receipt and reproduced the portable ZIP. The included desktop builds lack publisher signatures and Apple notarization. Keep system protections enabled. All timing measurements are software observations. Physical MIDI jitter, audio latency and device restoration remain unverified.
