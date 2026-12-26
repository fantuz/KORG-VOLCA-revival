# Studio 2.34 measurements

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Field guide](guide-2.34.md) · [Downloads](distribution.md) · [2.33 baseline](results-2.33.md) · [Roadmap](roadmap-2.40.md)

All signals, MIDI receivers and interruption tests here are synthetic. An audio-frame timestamp measures a software signal. Callback time also includes the wait for the UI thread. Neither measures a speaker, cable or instrument.

## Intel startup

[Paired records](paired-2.34.json) · [First host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51982241960/job/160721209239) · [Second host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51982241960/job/160721209219) · [Investigation #286](https://github.com/fantuz/KORG-VOLCA-revival/issues/286)

**Keep the meter in parallel and continue testing the signal path.** The two-input desktop control improved, but the four-input comparison did not. Cold desktop starts improved while cold browser starts regressed. Prefer a prepared start for a performance.

These are medians from pressing Play to the first signal above threshold, in milliseconds. Each row shows the number of launches per version and runtime across two Intel hosts. Version and runtime order alternate. Prepared cases exclude the separate warm-up wait.

| Test | Starts | Desktop 2.33 | Desktop 2.34 | Chromium 2.33 | Chromium 2.34 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Prepared dense, master and output only | 4 | 75.514 | 53.945 | 51.923 | 43.941 |
| Prepared dense, four inputs | 8 | 43.891 | 44.441 | 51.923 | 51.823 |
| Prepared sparse, four inputs | 4 | 32.481 | 32.031 | 32.431 | 32.081 |
| Cold dense, four inputs | 8 | 364.173 | 304.723 | 259.173 | 301.923 |

Every one of 96 launches had a usable output threshold and all expected voices scheduled in time. The probe measures the mixed signal, so it cannot identify each voice by ear. The minimum prepared dense desktop margin fell from 24.390 to 12.780 ms. In the cold runs, desktop arming fell from 314.15 to 254.70 ms, while Chromium arming increased from 209.15 to 251.90 ms.

* In 80 four-input starts, the compressor, meter and audible output crossed on the same frame. All inputs had data whenever the measurement callback ran. Master to output took 5.941–5.986 ms. The reference [Web Audio compressor](https://www.w3.org/TR/webaudio-1.0/#DynamicsCompressorNode) includes roughly 6 ms of delay.
* In 19 of 80 trials the frame counter advanced by more than the number of callbacks observed. The difference was identical on all four paths within each trial. It reached 42 blocks in Chromium. This happened in 7/20 older and 11/20 newer Chromium starts, and 1/20 older and 0/20 newer desktop starts. An unobserved block cannot be classified as missing input or silence. Record frame deltas at each callback in the next study.
* All eight desktop controls crossed at a 128-frame boundary. Master-to-output delay ranged from 7.483 to 72.041 ms in 2.33 and 13.288 to 19.093 ms in 2.34. The two-input controls used the 36 ms lead in two of four older and all four newer starts. That mix also affects the medians.
* The control runs came last, with new profiles. Host state, preparation and extra signal connections could all contribute. The measurements do not isolate the meter as the cause. Interleave tap counts and compare against an independent output capture next.

## Side-by-side Mac playback

The [paired study](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51982241960) used 2.33 and the first verified 2.34 comparison packages, with the same editor as the release. Each version completed sixteen one-minute runs and delivered 2,560/2,560 markers. There were no restarts. The following values are the largest differences between elapsed and audio time across four minutes per cell, rounded to milliseconds.

| Host | 2.33 | 2.34 | Late voices, 2.33 → 2.34 |
| --- | ---: | ---: | ---: |
| Intel desktop | 4,888 | 2,585 | 0 → 1 |
| Intel Chromium | 1,411 | 841 | 0 → 0 |
| Apple silicon desktop | 247 | 311 | 0 → 0 |
| Apple silicon Chromium | 1,972 | 2,843 | 0 → 1 |

Both 2.34 late voices came from reference minutes. On Intel desktop the first callback started with 35 ms available but the first marker was ready 5.635 ms late. On Apple silicon Chromium an 81.7 ms gap left the step 12 marker 1 ms late. Both reports remained aligned. Keep the [elapsed-time issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) open.

### Local Windows comparison

[Chromium on Windows](local-2.34.json) played both editors in alternating order. Each version delivered 640/640 markers across four minutes without a late voice or restart. The four-input prepared dense median moved from 44.642 to 44.242 ms. Cold dense rose from 209.742 to 216.292 ms. Median arming time increased from 159.700 to 166.250 ms, enough to account for that difference. Prepared starts exclude the user's separate warm-up. Each group has four starts. Other work on this PC varied during the run.

## Scene transitions

The [test](test_scene234.cjs) replays the Intel step 109 warning using measured deadlines and queue depths. The next delay falls from 125.379 ms at 109 to 0.379 ms at 110, avoiding the 160.379 ms restart shift. The step 213 test uses a synthetic 240 ms margin. The 2.33 trace cannot tell us whether that much lead was available.

The [browser trials](clock-2.34.json) include five transitions on each version. Each 2.34 case produced four note attacks and distinct clock ticks. After accounting for a common output delay, the largest spread within any case was 0.313 ms. These checks cover replacement, a short bar and a change between paints. They do not guarantee uninterrupted playback under arbitrary load.

Two independent Intel desktop minutes caught the same backing position under different conditions. Both delivered all 160 markers.

| Mode | Step | Before the gap | Gap | Result |
| --- | ---: | --- | ---: | --- |
| [Live](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51976467710/job/160702862856) | 171 | One future step, 267.509 ms left | 299.6 ms | Seven late voices without a restart |
| [Balanced](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51976455289/job/160702823788) | 269 | Four future steps, 609.752 ms left | 719.4 ms | Seven late voices and a 127.652 ms restart shift |

The first capture would have been lost from restart-only logs. In an isolated replay of the earlier 284.924 ms margin at step 171, the new Balanced rule accepts the step. Live retains its shorter editing window. Neither policy accepts step 269 at 609.752 ms on that evidence. This isolates one scheduling decision. A different policy would also change subsequent callbacks.

## MONOTRIBE releases and external clock

[Receiver evidence](clock-2.34.json) · [Hosted replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977205882/job/160705203501) · [Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Pending releases](https://github.com/fantuz/KORG-VOLCA-revival/issues/289)

A [failed pilot](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51975525735/job/160699920842) delivered 366 clocks and eight attacks but only seven releases and no Stop. A deterministic test reproduced the risk of clearing a due batch before it drained. The player now leaves that batch queued at natural completion. Early Stop still cancels pending events when supported. All 19 hosted cases passed. In each of three local and three hosted slow-receiver trials, eight releases and one Stop arrived even with 60 ms of extra final delay.

| Incoming clock loss in local Chromium | What the software receiver observed |
| --- | --- |
| Pulse 239, output with cancellation | Emergency release after 255 ms |
| Pulse 239, output without cancellation | Already queued boundary release after 18 ms |
| Pulse 215, output without cancellation | Four pending releases waited 1,211–1,224 ms or 2,009–2,010 ms while the independent timer ran after 250–258 ms |
| Pulse 215, local replay selected | All five pitches, audio ended after 253 ms, no MIDI sent |

The last row is an opt-in safeguard. A browser observer cannot withdraw an irreversible send. The default route can still hold a sustained note during a freeze.

The offline page and the [published page](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) each covered 160 synchronized turns with no wrong turns, missed samples or clock echo. Neither internally clocked long run resynchronized. Two sets of fixed-gap trials gave these counts of runs needing at least one rejoin.

| Requested pause | 25 ms queue | 50 ms queue |
| --- | ---: | ---: |
| 45 ms | 2/4 | 0/4 |
| 52 ms | 4/4 | 2/4 |
| 85 ms | 4/4 | 4/4 |

One 25 ms trial rejoined twice. The two 50 ms trials affected by a requested 52 ms pause saw actual callback gaps of 78.2 and 108.4 ms. The two that kept playing measured 58.1 and 56.9 ms. The requested delay alone cannot predict the queue left at a stall.

[Recording event order](../recovery/research.md) is independent for A and B. Range overlap, untimed footage, startup choice and a sequence save in progress remain distinct. No firmware was installed or extracted from an instrument. Independent restoration of boot, program and calibration data remains unverified.

## Release and independent builds

[Release jobs](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977405240) · [Web checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977441768) · [Timing data](timing-2.34.json) · [Preservation checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977205882)

All 192 short trials and eight full minutes on the release hosts returned 2,880 of 2,880 markers without a late voice or restart. Intel's longest one-minute callback gap reached 331.8 ms. The difference between elapsed time and audio-clock time reached 1,488 ms in a single Intel browser minute. A complete marker count does not establish that software time followed wall time.

| Release host | Short tests | Markers | Full minutes | Markers | Late voices | Restarts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977405240/job/160705838821) | 48 | 512 | 3 | 480 | 0 | 0 |
| [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977405240/job/160723180950) | 36 | 272 | 3 | 480 | 0 | 0 |
| [Windows](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977405240/job/160705838789) | 54 | 408 | 1 | 160 | 0 | 0 |
| [Linux](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977405240/job/160705838877) | 54 | 408 | 1 | 160 | 0 | 0 |

Two independent builds also returned 2,880 markers each. The [Balanced build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51976455289) recorded nine late voices in short tests and seven in one-minute tests, with one restart. The [Live build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51976467710) recorded one and seven respectively, without a restart. The modes describe the full minutes. Short tests mix policies. The comparison runs used [0e5521b](https://github.com/fantuz/KORG-VOLCA-revival/commit/0e5521b090a57c7876b15277ef8286924c82e13e). The [only changes before release](https://github.com/fantuz/KORG-VOLCA-revival/compare/0e5521b090a57c7876b15277ef8286924c82e13e...9614cfcb6c3216bcc6c6e22995cbed1bb3fc3aed) were two browser tests that now require a natural finish to leave the due MIDI batch intact. Each build has its own installer hashes.

The initial [Apple silicon job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977405240/job/160705838528) never acquired a host. Its retry supplied the release results. We excluded two earlier pilot revisions from timing totals. [The first](https://github.com/fantuz/KORG-VOLCA-revival/pull/292) compared mismatched scene positions. [The second](https://github.com/fantuz/KORG-VOLCA-revival/pull/293) exposed the lost final MIDI release. The failed receiver observation remains in the dataset.

## Installation and locks

[Receipts and refusals](installations-2.34.json) · [Controlled readers](windows-2.34.json) · [Windows diagnostic](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51978163343) · [Windows and Apple silicon recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51985928165) · [Open issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)

The [verified release run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977405240) finished with the [macOS 26 installation](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977405240/job/160769689500) and [staged inventory](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977405240/job/160774121577). The six release packages were exercised separately from their build hosts. Windows Setup and portable ZIP have separate receipts, the two Linux packages share a host, and the Mac DMGs run on their respective processors. Tests covered clean launch, an interrupted upgrade from 2.33, return to 2.33, retry, restart, removal and preservation of project data. In each upgrade receipt the restored profile digest matched the saved snapshot. The extra Windows Setup run, the macOS 15 Apple silicon recheck and the release tests used the same download hashes.

GitHub reported no available hosted runner for the first four attempts at the macOS 26 installation and the first two attempts at the macOS 15 recheck. Those attempts produced no timing or installation observations. The independent timing build had a Windows refusal on the first installation pass. Its subsequent pass is separate from that failed trace. In the fresh comparison recheck, the workflow ran from the release revision and verified the earlier comparison installer. Its receipt records the dispatch commit and the digest of that package.

The [controlled reader](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977429055/job/160705910865) held the executable beyond the two-second limit. The first clear read was at 3,015 ms. Checks at 3,015, 3,140 and 3,265 ms succeeded. A reader deliberately reopened the file and the next probe returned sharing error 32. The [cross-drive exercise](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977429055/job/160705910352) also passed.

Two failures with the same comparison installer illustrate different conditions.

* [After retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977178623/job/160705155414) all 21 reads failed. The first free read was at 9,016 ms and three more succeeded. A console process outside the three test processes appeared between confirmed denials. Its role is unknown. [Fresh run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51977178623/job/160707341498).
* [During rollback](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51976455289/job/160708500276) the executable had become readable at 1,812 ms after restart. The previous installer then encountered nine sharing errors and refused with exit 7. The new follow-up clock reached its first successful read at 797 ms. [Fresh run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51978771785/job/160710207150).

Both repeats passed using the same installer digest. A later success cannot retroactively pass a failed gate. These tests cover program rollback on disposable profiles and leave physical power loss and personal profiles untested.

## Repeat the checks

1. Run `node workstation/check_release234.cjs` to review the archived counts and download identities. Run `node --test workstation/test_scene234.cjs monotribe/test_release234.cjs monotribe/test_scene_take.cjs` for callback and gate cases.
2. Use Playwright 1.62.1 with Chromium. Run `node workstation/browser_pair234.cjs path/to/2.33/studio.html path/to/2.34/studio.html` in a fresh checkout. Inputs are pinned by SHA-256. The [hosted study](../.github/workflows/studio-mac-234.yml) uses two versions on the same machine in alternating order.
3. From the source tree, run `node monotribe/scene_receiver_ui.cjs docs/monotribe.html --drain`. Repeat separately with `--guard` and `--extended`. Use `node workstation/compare_clock232.cjs` for the separate internal queue comparison.
4. See the [desktop checks](../desktop/install_check.md), [release handoff](../desktop/RELEASE.md) and [browser archive checks](distribution.md). Builds for Windows are unsigned. Mac packages are ad-hoc signed and unnotarized. Desktop remains in preview.
