# Studio 2.12 on Windows, macOS and Linux

[Interactive guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.12/) · [Release files](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.12.0) · [Source revision](https://github.com/fantuz/KORG-VOLCA-revival/tree/3b546530ff99188c5cc86195586234310db0fe01) · [Studio 2.11 results](results-2.11.md)

**Try Live for late local edits and Balanced for a prepared arrangement.** Check the connection, play a test pattern and compare audio and elapsed time in a [one-minute rehearsal](long-rehearsal.md). If they differ substantially, check the output device before relying on Studio for a set.

## Adding notes while playing

Four muted two-minute Live sessions used the same copy of Chromium 151.0.7922.34 on Windows, with 48 kHz recording and real pointer clicks. We alternated the order of the editors between two pairs. Each session adds 70 Bass notes, checks them again on the next pass and removes them. The recorder captures what actually sounded. A note can be present in the project yet silent until the next pass.

| Editor, run order | Same pass, all additions | Same pass, before beat | Same pass, already read and before beat | Advance removals silenced | Control notes |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2.12 · 1 | 68/70 | 68/70 | 17/19 | 70/70 | 31/31 |
| 2.11 · 2 | 50/70 | 50/70 | 0/20 | 70/70 | 31/31 |
| 2.11 · 3 | 52/70 | 52/70 | 0/18 | 70/70 | 31/31 |
| 2.12 · 4 | 70/70 | 70/70 | 21/21 | 70/70 | 31/31 |

**Same-pass additions rose from 102/140 (72.9%) to 138/140 (98.6%).** All clicks arrived before the target beat. Among steps already read by the scheduler the result changed from 0/38 to 38/40. Two 2.12 clicks arrived 12 and 4 ms before the beat and waited for the next pass. Every session played all 70 notes on the second pass. All 280 advance removals worked, along with 63 additional removals across Balanced, Stage and Live. The recording clock occasionally advanced by several frames between reads, so these trials support pass counts rather than precise physical latency estimates.

Studio 2.12 can prepare an extra local attack if a step is already queued and sufficient time remains. The six-millisecond cutoff is an internal preparation guard. A click received 12 ms before a beat still missed a pass. No cutoff is guaranteed. The [musical safeguards](late-additions.md) leave external MIDI, overdub, ties, slides and ambiguous scene transitions alone.

[Original click rows](edit-latency-2.12.json) · [Click and recording harness](test_edit_latency_ui.cjs) · [Queue tests](test_late_additions.cjs)

## Recovering a device

The [360-pixel browser test](test_reconnect_ui.cjs) used a simulated input and two outputs. Internal playback continued after the input disappeared. A matching name on a different ID and a different name on the same ID both failed automatic matching. Replacing a device during review invalidated the selection. Review opened no ports. Applying the route opened all three. The project stayed unchanged, Overdub stayed off and resetting audio did not rearm the route.

See [reviewing ports](reconnect.md) for devices with new IDs. A matching ID and name cannot establish physical identity. This test used simulated ports and device events. Physical MIDI, sleep, interface removal and external clock recovery still need hands-on tests.

## Mac clocks and one-minute rehearsals

The [clock monitor](clock-stability.md) checks whether audio time advances in step with host time. After two consecutive samples of substantial drift it can schedule busy local steps earlier. The Mac desktop app also asks the operating system to keep the app active during audible playback and the muted timing test. Neither change alters song tempo or forces an output clock to advance faster.

All 18 recordings captured all 160 probes. The Apple silicon desktop took 84.61 seconds for 60.21 audio seconds in Balanced, down from 105.70 seconds in the 2.11 run. Its Live result took 88.92 seconds, up from 87.08. Intel desktop Live registered **41 late voices, one restart and a 194.467 ms peak**. Even bare clock probes took 106–130 seconds on the hosted Macs. The slower clocks persist across loads and with a visible foreground tab. A completed probe count alone would hide the problem.

Each row covers 32 bars with 160 probes. The standard workload uses 23 parts and 5,504 voices including the probes. **Electron** is the packaged desktop app. Other rows use Chromium. A **probes only** row omits the backing parts. The control ran after Balanced and before Live. **F/V** counts four-bar blocks with focus and visibility respectively, each out of eight. A complete recording can still have late voices, a long wake gap or slow clock progress. Measure those separately.

| Host and test | Mode | Elapsed s | Audio s | F/V | Attacks | Late voices | Restarts | Peak ms | Gap ms | Status |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Local Windows x64 | balanced | 60.22 | 60.22 | 8/8 | 160 | 0 | 0 | 0.285 | 53.7 | ok |
| Local Windows x64 | stage | 60.2 | 60.19 | 8/8 | 160 | 0 | 0 | 0.285 | 59.6 | ok |
| Ubuntu x64 | balanced | 60.2 | 60.21 | 8/8 | 160 | 0 | 0 | 0.295 | 41.9 | ok |
| Windows x64 | balanced | 60.2 | 60.21 | 8/8 | 160 | 0 | 0 | 0.295 | 33.9 | ok |
| Apple silicon | balanced | 102.26 | 60.21 | 8/8 | 160 | 0 | 0 | 0.285 | 164.6 | ok |
| Apple silicon Electron | balanced | 84.61 | 60.21 | 0/8 | 160 | 0 | 0 | 0.285 | 142.9 | ok |
| Apple silicon probes only | balanced | 129.42 | 60.12 | 8/8 | 160 | 0 | 0 | 0.285 | 176 | ok |
| Intel Mac | balanced | 95.47 | 60.22 | 8/8 | 160 | 0 | 0 | 0.295 | 235.2 | ok |
| Intel Mac Electron | balanced | 95.03 | 60.21 | 0/8 | 160 | 3 | 0 | 0.295 | 616 | ok |
| Intel Mac probes only | balanced | 112.34 | 60.14 | 8/8 | 160 | 0 | 0 | 0.249 | 168.2 | ok |
| Ubuntu x64 | live | 60.1 | 60.11 | 8/8 | 160 | 0 | 0 | 0.295 | 35.1 | ok |
| Windows x64 | live | 60.1 | 60.11 | 8/8 | 160 | 0 | 0 | 0.295 | 20.4 | ok |
| Apple silicon | live | 103.27 | 60.11 | 8/8 | 160 | 0 | 0 | 0.285 | 81.9 | ok |
| Apple silicon Electron | live | 88.92 | 60.11 | 0/8 | 160 | 0 | 0 | 0.285 | 82.3 | ok |
| Apple silicon probes only | live | 122.69 | 60.11 | 8/8 | 160 | 0 | 0 | 0.285 | 83.3 | ok |
| Intel Mac | live | 95.4 | 60.1 | 8/8 | 160 | 0 | 0 | 0.295 | 107.4 | ok |
| Intel Mac Electron | live | 95.81 | 60.3 | 0/8 | 160 | 41 | 1 | 194.467 | 640.3 | ok |
| Intel Mac probes only | live | 106.7 | 60.11 | 8/8 | 160 | 0 | 0 | 0.295 | 79.1 | ok |

[Block measurements](rehearsals-2.12.json) · [Importable rehearsal](../docs/studio-2.12/Rehearsal-2.12.json) · [Open Mac investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

### Comparing the installed Mac apps on one host per architecture

The [comparison job](../.github/workflows/studio-macs-212.yml) verified each DMG against its release checksum, copied the app, checked its local signature and version and started its own Electron test. The two versions used the same machine within each job. The first eight measurements describe one dense Live minute. F/V uses the same four-bar blocks as above. The last four cover shorter tests in all three modes. The job ran 2.12 first on Intel and 2.11 first on Apple silicon. One observation per edition per chip cannot separate order effects from host load.

| Host | App | F/V | Elapsed s | Audio s | Attacks | Late | Restarts | Peak ms | Gap ms | Short aligned | Short late | Short restarts | Short peak ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50566306345/job/156027908371) | 2.12.0 | 0/8 | 100.05 | 60.10 | 160/160 | 0 | 0 | 0.295 | 79.9 | 24/24 | 0 | 0 | 0.295 |
| [Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50566306345/job/156027908371) | 2.11.0 | 0/8 | 103.55 | 60.10 | 160/160 | 0 | 0 | 0.295 | 79.3 | 24/24 | 0 | 0 | 0.295 |
| [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50566306345/job/156027908129) | 2.11.0 | 0/8 | 84.28 | 60.11 | 160/160 | 0 | 0 | 0.285 | 58.3 | 18/18 | 0 | 0 | 0.287 |
| [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50566306345/job/156027908129) | 2.12.0 | 0/8 | 115.89 | 60.11 | 160/160 | 0 | 0 | 0.285 | 154.1 | 18/18 | 0 | 0 | 0.295 |

The same-host tests captured 640/640 Live probes and all 84 short recordings aligned. Neither app recorded late voices or restarted. Elapsed time moved in opposite directions. Intel took 3.50 seconds less on 2.12. **Apple silicon took 31.61 seconds longer**, with 115.89 seconds elapsed for 60.11 audio seconds. The four apps reported visible but unfocused documents in every block. The build jobs above reported hidden documents. These results support checking the clock on the actual output device. They do not establish an improvement across Macs.

[Original app measurements and trials](mac-apps-2.12.json) · [Workflow run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50566306345)

## Short timing tests

Both editions captured 3,200 attacks. In 2.12 one Intel desktop Live recording had an unmatched trace, so only 383 of 384 traces contribute to the peak. Browser late voices fell from 31 to 4, while desktop late voices rose from 8 to 82. The 929.4 ms scheduler gap and both restarts occurred on [one Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156013353292). The short hosted tests show a regression in the observed results. They cannot establish a cause.

Each edition has two hosted rounds of 96 paired sets on four host types. The desktop and browser rows split the same observations by engine. The mode rows split them by scheduling choice. Peak is the largest absolute residual after removing the common offset of an aligned trace. Gap is the longest scheduler delay. Host loads and virtual audio devices vary between rounds. The 2.11 baseline retains the original timing data described in its report.

| Version | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.11 | all | 384/384 | 384 | 3200/3200 | 39/72672 | 0 | 85.918 | 402.1 |
| 2.11 | desktop | 228/228 | 228 | 1872/1872 | 8/41952 | 0 | 65.601 | 402.1 |
| 2.11 | browser | 156/156 | 156 | 1328/1328 | 31/30720 | 0 | 85.918 | 314.2 |
| 2.11 | Balanced | 192/192 | 192 | 1600/1600 | 12/36336 | 0 | 46.27 | 314.2 |
| 2.11 | Live | 152/152 | 152 | 1360/1360 | 27/29416 | 0 | 85.918 | 402.1 |
| 2.11 | Stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 101.5 |
| 2.12 | all | 384/384 | 383 | 3200/3200 | 86/72672 | 2 | 160.544 | 929.4 |
| 2.12 | desktop | 228/228 | 227 | 1872/1872 | 82/41952 | 2 | 160.544 | 929.4 |
| 2.12 | browser | 156/156 | 156 | 1328/1328 | 4/30720 | 0 | 80.499 | 141.9 |
| 2.12 | Balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 1 | 160.544 | 423.6 |
| 2.12 | Live | 152/152 | 151 | 1360/1360 | 57/29416 | 1 | 128.073 | 929.4 |
| 2.12 | Stage | 40/40 | 40 | 240/240 | 29/6920 | 0 | 137.619 | 327.9 |

## Same-machine comparisons

The three studies alternated 2.11, 2.12, 2.12 and 2.11 in Chromium. Intel tested dense and sustained music. Windows compared sustained playback. The separate button test used eight openings in counterbalanced order with four observations per edition and condition. These small samples describe specific runs. The button times include software setup and are measured at the first internal signal.

Intel Chromium captured all 208 attacks per edition in each comparison. Both editors peaked at 0.295 ms in Live, 0.283 ms in Balanced and 0.272 ms in Stage. Three voices were late in the 2.12 repeat. Windows captured 160 attacks per edition, with Live peak deviation moving from 2.370 to 0.287 ms and Balanced holding at 0.291 ms. Neither Windows nor Intel restarted. Cold Play with a sparse part improved in all three comparisons. Cold Record took longer in both Intel comparisons.

| First signal, median ms, 2.11 → 2.12 | Windows | Intel Mac | Intel repeat |
| --- | ---: | ---: | ---: |
| Play · sparse · cold | 277.8 → 246.4 | 568.3 → 405.1 | 546.8 → 327.8 |
| Play · dense · cold | 332.8 → 343.6 | 582.3 → 572.8 | 571.8 → 519.4 |
| Play · sparse · pre-opened | 43.6 → 44.1 | 42.6 → 42.5 | 42.7 → 42.6 |
| Play · dense · pre-opened | 136.9 → 136.8 | 135.4 → 135.4 | 135.5 → 135.4 |
| Record · dense · cold | 358.3 → 358.0 | 528.8 → 553.3 | 509.3 → 562.0 |

Twelve separate cold starts injected at least 116.1 ms of preparation work per trial. All twelve applied the guard, kept the original start time and recorded all six attacks without a late voice. The largest absolute residual was 0.283 ms.

Under **MIDI → Timing → Compare saved timing**, load one comparison into A. Choose **Compare editions in A**. The separate click and fault files are for inspection.

| Comparison | Data |
| --- | --- |
| Hosted machines | [First round](../docs/studio-2.12/Hosted-2.11-vs-2.12.json) · [Repeat](../docs/studio-2.12/Repeat-2.11-vs-2.12.json) |
| Same-machine trials | [Intel](../docs/studio-2.12/Intel-2.11-vs-2.12.json) · [Intel repeat](../docs/studio-2.12/Intel-repeat-2.11-vs-2.12.json) · [Windows](../docs/studio-2.12/Windows-2.11-vs-2.12.json) |
| Clicks and injected delay | [Windows clicks](../docs/studio-2.12/First-note-Windows.json) · [Intel clicks and all injected trials](clicks-2.12.json) |

## Interrupted upgrades

Windows setup and the portable ZIP each run on a separate machine. Each job has its own progress log, application exits and installation receipt. The release gate requires both Windows records for the same revision. An unavailable host can still lose its log. [Issue #171](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) records the earlier stall.

Each package passes a clean installation check. The upgrade test then uses a pinned Studio 2.11 package. After the first close the driver exits deliberately. The test restores the saved profile, reopens it with the previous version and retries the upgrade. The [checks](../desktop/install_check.md) require the same saved and restored profile digest, six application exits per package and successful removal. This scenario leaves an actual power cut during installer writes untested.

| Platform | Exercise | Release | Repeat |
| --- | --- | --- | --- |
| Windows x64 setup | Upgrade the per-user copy | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156031927392) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561647263/job/156029101544) |
| Windows x64 portable | Replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156018283220) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561647263/job/156019916749) |
| macOS Intel | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156025129758) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561647263/job/156019916732) |
| macOS Apple silicon | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156018282869) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561647263/job/156019916802) |
| Ubuntu amd64 | Upgrade the DEB and replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156018282877) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561647263/job/156019916730) |

[The first Intel installation job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156018282871) completed the clean launch. Three connections timed out fetching the pinned 2.11 image and artifact upload also failed. That attempt never reached the upgrade.

[The first Windows setup job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156018282889) did not report completion of its 12-minute upgrade step or publish progress. We requested cancellation after 14 minutes. There was no phase record to identify the cause. The [portable job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156018283220) finished independently. [The independent repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561647263/job/156019916710) also stopped reporting during setup. The [same 2.12 build on a new host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561647263/job/156029101544) finished the full upgrade sequence. [Another setup attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926/job/156025129840) stopped reporting after the same step started. We requested cancellation after the deadline again.

All four Windows Server 2025 traces recorded the six expected exits in order. The successful installer checks took 87.9 and 75.6 seconds, and the portable checks took 31.7 and 39.7 seconds. Separate jobs isolated setup interruptions from portable checks. They did not eliminate the interruptions.

An [extra Server 2022 check](../.github/workflows/studio-setup-212.yml) verified the original build archives against their hashes before extracting them. The [published EXE](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50566303896/job/156027901515) passed again with the same digest. [The other build on Server 2022](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50566303896/job/156027901206) stopped reporting and exceeded its deadline. [A second host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50566303896/job/156035036837) also stopped reporting during that check. We requested cancellation after 14 minutes on each. Neither host uploaded a progress record. Both attempts used the separately built repeat EXE. The Server 2025 check for those bytes passed. [Additional records](installer-2022-2.12.json) keep the diagnostic workflow revision separate from the release revision it checked out.

[Installation receipts](installations-2.12.json) · [Download checks and rollback](distribution.md#browser-support-and-upgrades). Desktop builds lack publisher signatures. Keep operating system protections enabled.

## Preservation and reproduction

The [Bass and Keys coverage audit](../recovery/coverage_review.md) detects holes masked by duplicate ranges in existing reports. An 8,192-byte total can hide a repeated 128-byte region and a missing 128-byte tail. The test uses fictional records and leaves [independent physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) unverified.

The release checkpoint passed 524 Python and 412 Node tests locally. [Eight standalone editors](rc-continuity.md) passed the project, MIDI and audio comparisons. The live editor reproduced all 20 comparison CSV files byte for byte. Run the separate [saved evidence checks](../DEVELOPMENT.md#studio-212-checks) to audit these observations.

[release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561644926) · [repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561647263) · [web](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561649854) · [recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561627635) · [Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561652520) · [Intel repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50561655414)
