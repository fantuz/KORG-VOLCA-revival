# Studio 2.10 verification

[Release and checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.10.0) · [Interactive guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.10/) · [Reproduce the checks](../DEVELOPMENT.md#studio-210-checks)

Measurements use muted synthetic audio. They start at the control click or the benchmark action, after Studio opens. They omit speaker, driver, MIDI cable and instrument delay. The old editor is [Studio 2.9](https://github.com/fantuz/KORG-VOLCA-revival/commit/aefbd5372ba5d48e72a444ff2ca5332704957982). The new editor is [Studio 2.10](https://github.com/fantuz/KORG-VOLCA-revival/commit/46d68b47dbe8f694c8bf49a470b6a60b700591c9). Both run without opening a physical port.

**What improved** · On the same Windows host, median cold Balanced Play fell from 501 to 208 ms for a sparse start and from 506 to 285 ms for a dense start. Both final Intel Mac comparisons also favored 2.10 for Play. Recording and first desktop trials were mixed on Intel. In the two release matrices, Balanced had zero late setups across 36,336 voices.

**What still needs work** · Across all three modes, 43 of 72,672 voice setups were late in 2.10, up from four in 2.9. All 43 were in Live or Stage on hosted Macs. One Intel Live minute missed a probe. The hosted Mac audio clocks needed 90–125 seconds to play the minute. These runs cannot establish real-time performance on a physical Mac.

## Interrupted upgrades

[Two independent rounds](installations-2.10.json) used four fresh installation runners each. Every job also tested a clean install, launch and removal. The release round uses macOS 26 on Apple silicon. The repeat uses macOS 15. Both use macOS 15 on Intel, Windows 2025 and Ubuntu 22.04.

| Host | Update under test | Release | Repeat |
| --- | --- | --- | --- |
| Windows x64 | Install over the per-user copy and replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155951678359) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155962160970) |
| macOS Intel | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155951678336) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155953412572) |
| macOS Apple silicon | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155951678338) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155953412592) |
| Ubuntu amd64 | Upgrade the DEB and replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155951678343) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155953412566) |

Each of the six package types starts with the previous public 2.9 binary. The harness saves a profile with Studio closed, launches 2.10 in place and deliberately exits before accepting the update after Studio closes. It reinstalls 2.9, restores the verified profile into a separate directory, reopens the project in 2.9, upgrades again and verifies the result after a restart. The project contains three samples. Draft, checkpoint and separately saved Project MIDI digests must survive. Every release binary must match its own installation receipt.

The interruption is a controlled test-driver exit. No installer was killed during a write. No power was cut. The [test boundary](../desktop/install_check.md) excludes personal profiles, quarantine, interactive prompts, signing and notarization. Keep backed-up work separate and follow the [rollback advice](distribution.md#browser-support-and-upgrades).

The [workflow draft step](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155953353730) received HTTP 403 after verifying the files. The same four artifacts and their four installation receipts went through the [same stager locally](../desktop/staging.md). The release uses those tested binaries. The browser ZIP matched all four build digests. The independent matrix left the draft step disabled. Its [original Windows install job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155953412621) stopped responding and was cancelled after exceeding the 20-minute job limit. No step log was available to establish a cause. The Windows repeat link above refers to a fresh runner using the same artifacts. The [first retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155961218776) completed the installer cycle. Windows denied the rename of the previous portable folder after closing 2.9, before activating 2.10. The log does not identify the process holding the folder.

The [follow-up test harness](https://github.com/fantuz/KORG-VOLCA-revival/commit/7a9ad552d005a4ebe622946cda4f60685a4e2420) retries only selected Windows folder errors for up to ten seconds. It checks the destination each time and restores the previous tree if activation fails with an empty destination. It never forces an unlock. The [separate Windows check](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50545474310) was outside both release matrices. It exceeded its 15-minute limit without a receipt, so a cancellation was requested. A [local test with a real Windows directory handle](../desktop/test_install_check.py) blocked a rename in a temporary folder and released the handle on the first retry. The new copy then occupied the original path and the previous copy remained available. This narrower test leaves [hosted Windows reliability](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) open. The release app and packages are unchanged. Extract the portable ZIP to a fresh folder and retain the original.

## From the controls to the first signal

The [button test](test_first_audio_ui.cjs) runs in Chromium. Each host group has four clicks per condition per version. Release order is 2.9, 2.10, 2.10, 2.9 followed by the reverse order. Each trial uses a fresh page. Pre-opened means the audio clock has run for at least 550 ms without starting the transport. A separate Stop then Play assertion verifies 35 ms lead on the same clock in 2.10.

The median in milliseconds estimates the interval from click to the first signal above threshold. It uses the time before scheduling plus the captured frame offset. Notification time also includes delivery to the page. A silent observer branch and clock polling add some overhead. [Raw Windows clicks](../docs/studio-2.10/First-note-Windows.json) · [Intel clicks and injected delays](clicks-2.10.json) · [Interpret the fields](startup.md)

| Control | Windows · 2.9 → 2.10 | [Intel A](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540901346) | [Intel B](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540903999) |
| --- | ---: | ---: | ---: |
| Play · sparse · cold | 500.587 → 208.038 | 641.424 → 505.324 | 612.574 → 555.725 |
| Play · dense · cold | 505.792 → 285.242 | 644.936 → 513.586 | 614.786 → 508.386 |
| Play · sparse · pre-opened | 42.488 → 42.838 | 42.624 → 42.624 | 42.374 → 42.674 |
| Play · dense · pre-opened | 135.392 → 135.592 | 135.236 → 135.636 | 135.286 → 135.486 |
| Record · dense · cold | 502.792 → 324.192 | 638.986 → 648.386 | 595.986 → 531.686 |

The table below splits 2.10 cold dense Play into median durations in milliseconds. The first progress observation is measured from the click and overlaps setup. The remaining interval includes clock settling. The last column counts early starts across all 12 cold actions on that host, including Record.

| Host | Context | Mixer and setup | Resume | First clock progress | Remaining | Early starts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Windows | 12.3 | 4.3 | 0 | 67.35 | 134.05 | 12/12 |
| Intel A | 5.1 | 7.15 | 0 | 84.4 | 365.25 | 5/12 |
| Intel B | 4.05 | 6.15 | 0 | 72.2 | 364.65 | 5/12 |

The fixed warm-up remained necessary on seven of twelve cold starts per Intel host. On Intel A, the longest sparse 2.10 click took 843 ms. Record improved on Intel B but took 9 ms longer on Intel A. The pre-opened medians shifted by less than 1 ms. The sample is too small to predict the result for an individual computer.

The pre-release trials also show why the results need context. Before the rehearsal timer change, the [first Intel host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50539902452) improved from 629 to 408 ms for dense Play. On its [independent repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50539905062) the median rose from 539 to 577 ms. Those preliminary clicks do not enter the final tables.

The [delayed opening test](test_opening_ui.cjs) holds the first dense voice for at least 116.1 ms. Across 12 separate trials on the three hosts, actual holds ranged from 117.333 to 119.002 ms. 12 openings had zero measured shift. The smallest remaining margin was 6.095 ms. These injected cases do not enter the ordinary results.

### Short trials on the same Intel hosts

Both versions ran in Chromium in alternating order. The largest aligned residual and timer gap are in milliseconds.

| Job | Edition | Takes | Aligned | Probes | Late setups | Restarts | Peak | Gap |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Intel A | Studio 2.9 | 16 | 15 | 208/208 | 7/6888 | 0 | 47.982 | 578.2 |
| Intel A | Studio 2.10 | 16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 148.8 |
| Intel B | Studio 2.9 | 16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 99.9 |
| Intel B | Studio 2.10 | 16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 96.7 |

## Ordinary short trials

[Release matrix](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412) · [Independent repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972) · [2.9 reference](results-2.9.md)

Each release has 192 pairs. The 384 takes include Electron and Chromium on Linux x64, Windows x64, Intel Mac and Apple silicon. Windows and Linux run two native packages. The browser runs once on the same build host. Host assignments and load change between releases. The two engines and three modes below each partition the total independently. The peak uses aligned traces only, after removing each recording’s median offset. The gap is the longest wake interval. All times are milliseconds. Last column is the median estimated action-to-audio interval across workloads.

| Studio | Subset | Complete | Aligned | Attacks | Late setups | Restarts | Peak | Gap | To audio |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.9 | all | 384/384 | 384 | 3200/3200 | 4/72672 | 0 | 6.906 | 116.1 | 425.674 |
| 2.9 | desktop | 228/228 | 228 | 1872/1872 | 1/41952 | 0 | 6.906 | 100.4 | 422.948 |
| 2.9 | browser | 156/156 | 156 | 1328/1328 | 3/30720 | 0 | 0.295 | 116.1 | 429.998 |
| 2.9 | Balanced | 192/192 | 192 | 1600/1600 | 1/36336 | 0 | 6.906 | 105.6 | 456.324 |
| 2.9 | Live | 152/152 | 152 | 1360/1360 | 3/29416 | 0 | 0.295 | 116.1 | 72.254 |
| 2.9 | Stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 94.8 | 492.667 |
| 2.10 | all | 384/384 | 383 | 3200/3200 | 43/72672 | 0 | 45.283 | 316.9 | 222.722 |
| 2.10 | desktop | 228/228 | 228 | 1872/1872 | 19/41952 | 0 | 31.587 | 316.9 | 221.272 |
| 2.10 | browser | 156/156 | 155 | 1328/1328 | 24/30720 | 0 | 45.283 | 172.8 | 248.172 |
| 2.10 | Balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.295 | 316.9 | 237.623 |
| 2.10 | Live | 152/152 | 151 | 1360/1360 | 35/29416 | 0 | 45.283 | 300.9 | 70.654 |
| 2.10 | Stage | 40/40 | 40 | 240/240 | 8/6920 | 0 | 27.324 | 166.3 | 493.217 |

### 2.10 exceptions

An aligned probe recording can still have late load voices. A timing mismatch does not establish that a note was absent. The table lists every incomplete or unaligned trace, restart or late setup in the release matrices.

| Job | Engine | Workload | Pair | Mode | Capture | Trace | Attacks | Late | Restarts | Residual ms | Gap ms |
| --- | --- | --- | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| 155948204851 | electron | sustained | 2 | live | ok | aligned | 20 | 8 | 0 | 10.839 | 153.5 |
| 155948212608 | electron | sustained | 1 | live | ok | aligned | 20 | 2 | 0 | 0.291 | 65 |
| 155948212529 | electron | reference | 1 | live | ok | aligned | 6 | 1 | 0 | 28.277 | 59.8 |
| 155948212529 | electron | dense | 2 | live | ok | aligned | 6 | 5 | 0 | 27.868 | 68.7 |
| 155948212529 | electron | sustained | 1 | live | ok | aligned | 20 | 3 | 0 | 31.587 | 300.9 |
| 155948212529 | chromium | reference | 2 | live | ok | offset | 6 | 0 | 0 | 0.249 | 66.9 |
| 155948212529 | chromium | dense | 2 | stage | ok | aligned | 6 | 8 | 0 | 27.324 | 166.3 |
| 155948212529 | chromium | sustained | 2 | live | ok | aligned | 20 | 3 | 0 | 0.295 | 62.8 |
| 155948212529 | chromium | sustained | 4 | live | ok | aligned | 20 | 13 | 0 | 45.283 | 87.4 |

### First versus later Intel desktop measurements

The first Balanced reference take runs in a newly launched Electron process after functional checks. Later is the median of the other three Balanced reference takes in that process. Each take creates its own context. This comparison omits OS launch time.

| Intel Mac | First arm | First audio | Later audio | First context | First prepare and wait | Clock |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 2.9 release | 1651.7 | 1692.974 | 596.674 | — | — | — |
| 2.9 repeat | 988.1 | 1029.574 | 647.474 | — | — | — |
| 2.10 release | 1023.6 | 1064.974 | 641.374 | 276.1 | 738.1 | fallback |
| 2.10 repeat | 1320.4 | 1361.874 | 691.274 | 369.7 | 939.4 | steady |

The [Intel desktop Live exception](https://github.com/fantuz/KORG-VOLCA-revival/issues/56#issuecomment-7875029268) in the release round occurred at the opening. The first probe slipped by 10.83 ms. Its longest timer gap came later, before step 29. The repeat also had an Intel Chromium Live reference take with all six attacks but an offset trace. No per-step conclusion relies on that alignment. The 2.10 release matrices contained 118 early exits and 74 fallbacks across 192 Balanced starts.

In the same-host short Intel comparisons, the two 2.10 editors together recorded 416 probes without late setups. The broader matrix used different machines and included desktop runs. The comparison does not isolate a cause for the higher number of late voices. The Live and Stage clock rules are unchanged. [Scheduling stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and [trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118) remain open.

## Longer rehearsals

One generated 32-bar score each in Chromium. Each [report](rehearsals-2.10.json) covers 448 steps, 5,344 load voices and 160 isolated probes. Playback time measures the interval from arming to the stop request. Audio time is the change in the audio clock over that same interval. Both include the lead and tail. The peak and the shortest setup margin are measured on the audio timeline. All durations below are in milliseconds. Counts are separate from the short trials.

| Host | Mode | Capture | Attacks | Late | Restarts | Peak | Gap | Margin | Elapsed | Audio |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Local Windows x64 | balanced | ok | 160 | 0 | 0 | 0.285 | 44.1 | 47.5 | 60201.1 | 60208 |
| Local Windows x64 | stage | ok | 160 | 0 | 0 | 0.285 | 51.9 | 100 | 60180.9 | 60181.333 |
| [Ubuntu x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155948204742) | balanced | ok | 160 | 0 | 0 | 0.295 | 51.5 | 45.846 | 60200.2 | 60209.342 |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155948204628) | balanced | ok | 160 | 0 | 0 | 0.295 | 43.9 | 48.51 | 60220.2 | 60220.952 |
| [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155948204813) | balanced | ok | 160 | 0 | 0 | 0.285 | 204.2 | 88.333 | 125064.3 | 60216 |
| [Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155948204851) | balanced | ok | 160 | 0 | 0 | 0.295 | 164 | 54.536 | 98936.2 | 60215.147 |
| [Ubuntu x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155948212527) | live | ok | 160 | 0 | 0 | 0.295 | 37.6 | 24 | 60104.2 | 60110.658 |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155948212289) | live | ok | 160 | 0 | 0 | 0.295 | 26.8 | 16.16 | 60104.6 | 60110.658 |
| [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155948212608) | live | ok | 160 | 0 | 0 | 0.285 | 81.9 | 24 | 101360.6 | 60106.667 |
| [Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155948212529) | live | incomplete | 159 | 14 | 1 | — | 615.9 | -208.092 | 90101.3 | 60191.927 |

The first two build attempts ([release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50539832929), [repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50539835452)) exposed a 76-second capture limit on hosted Macs. Those jobs stopped without a complete report. They are excluded from the table. The [revised check](long-rehearsal.md) aborts after ten seconds without audio-clock progress and caps the full capture at 150 seconds. It flags a slow clock separately from attack alignment.

The [Intel Live repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540872972/job/155948212529) has a 615.9 ms wake gap, one restart and 14 late voices in bars 13–16. The step 202 probe was set up 208.092 ms late. The file records 159 of 160 attacks. Its overall residual is unavailable. We have no proof that the late probe is the missing attack.

All four Mac runs took substantially longer than their nominal score. The Apple silicon Balanced capture aligned all 160 probes with a peak of 0.285 ms on its own audio timeline while taking 125 seconds of elapsed time. [Clock progress on hosted Macs](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) needs separate testing.

### Changes during playback

In [nine local edit trials](edit-latency.md), Live dropped 16 of 21 removed notes before the first pass, Balanced dropped 12 and Stage dropped three. All 63 edits took effect on the next pass. Clock jumps appeared in eight of nine recordings, so use these results to judge whether a note played. They do not define a precise last safe instant for edits.

## Try the evidence

In **MIDI → Timing → Compare saved timing**, load one file in A. Choose **Match across releases → Compare editions in A**. The [interactive guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.10/#studies) links all five files. Open the separate minute-long report in **One-minute rehearsal**. Click measurements and installation receipts are research records outside the timing importer.

| Data | What it compares |
| --- | --- |
| [Windows](../docs/studio-2.10/Windows-2.9-vs-2.10.json) | Eight sustained pairs in version order 2.9, 2.10, 2.10, 2.9 on one Windows computer |
| [Intel A](../docs/studio-2.10/Intel-2.9-vs-2.10.json) · [Intel B](../docs/studio-2.10/Intel-repeat-2.9-vs-2.10.json) | Sixteen dense or sustained pairs per host in the same order, with both modes first |
| [Hosted](../docs/studio-2.10/Hosted-2.9-vs-2.10.json) · [Repeat](../docs/studio-2.10/Repeat-2.9-vs-2.10.json) | 192 pairs in each file, half from each edition on separate runners |

The deployed editor reproduced all 20 CSV exports from the five studies. Local checks covered the guide at seven viewport widths, the 41 supported live interface tests and both 1.0 candidates. Use `node --test workstation/test_studies210.cjs` to check the five imports, click order, edit outcomes, rehearsal reports and rollback evidence from the main branch. The tagged release predates the results. Its offline ZIP includes the older studies as examples.

## Continuity and preservation

- [All six editors](rc-continuity.md#follow-up-in-studio-210) produced the same Project MIDI and sequence hashes. Studio 2.10 reopened the five earlier Project MIDI files. The largest group or part render difference was one 16-bit unit.
- [Browser tests](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540894434) cover standalone and deployed Studio. No live port was opened.
- [Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870010) includes [eleven service record tests](../recovery/test_board_records.py). The [Bass and Keys reviewer](../recovery/board_records.md) checks both boards for conflicts. A family match or matching byte count cannot verify physical recovery. [Hardware testing remains open](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).
