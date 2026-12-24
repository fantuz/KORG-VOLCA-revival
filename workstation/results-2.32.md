# Studio 2.32 · Release measurements

[Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Downloads and checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.32.0) · [Source](https://github.com/fantuz/KORG-VOLCA-revival/tree/d9c1c23063877bd7448149cadc61ed3d2d3e4b18) · [How to use the new features](guide-2.32.md) · [Roadmap through 2.40](roadmap-2.40.md)

**All 2,880 timing markers arrived in the [release run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589777147). The scheduler recorded no late voices and no restarts.** An Intel desktop minute took 4.23 seconds longer by the wall clock than by the audio clock. A clean sequence of attacks does not establish steady playback speed.

## Release matrix

[Measurements and package hashes](timing-2.32.json) · [2.31 measurements](results-2.31.md) · [Offline verification](check_release232.cjs)

| Build host | Short trials | Short markers | Minute markers | Largest absolute residual |
| --- | ---: | ---: | ---: | ---: |
| [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589777147/job/159492055934) | 36 | 272 | 480 | 0.295 ms |
| [Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589777147/job/159452020648) | 48 | 512 | 480 | 0.295 ms |
| [Windows](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589777147/job/159452021158) | 54 | 408 | 160 | 0.295 ms |
| [Linux](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589777147/job/159452021110) | 54 | 408 | 160 | 0.295 ms |

The 192 short trials compare the desktop app and Chromium. The eight Balanced minutes each contain 160 reference attacks. Residuals show displacement from the fitted audio grid. They cannot measure elapsed wall time or physical output latency.

| Host and runtime | Workload | Longest callback gap | Wall minus audio time |
| --- | --- | ---: | ---: |
| Apple silicon desktop | Dense | 152.0 ms | +465 ms |
| Apple silicon Chromium | Dense | 355.8 ms | +819 ms |
| Apple silicon Chromium | Reference | 120.2 ms | +638 ms |
| Intel desktop | Dense | 351.7 ms | +4,230 ms |
| Intel Chromium | Dense | 284.8 ms | +734 ms |
| Intel Chromium | Reference | 491.5 ms | +973 ms |
| Linux Chromium | Dense | 44.2 ms | −0.75 ms |
| Windows Chromium | Dense | 43.0 ms | +0.35 ms |

The [independent build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51591472971) completed the same 2,128 markers on Windows, Linux and Intel with no late voices or restarts. The Intel desktop minute lost just 20 ms on that machine. Its first attempt [failed a no-stall unit test](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51591472971/job/159457643592) before packaging. The test used real wall time with simulated audio. An unchanged retry passed. [A separate test correction](https://github.com/fantuz/KORG-VOLCA-revival/commit/243cd71b7f29b2f895db6fb4305831ad1220a78a) now drives both clocks deterministically and also checks the maximum gap. Eight loaded local repetitions passed.

Both attempts to acquire the independent macOS 15 ARM64 build machine expired. On the release run the first two Apple silicon jobs expired in the queue before the third acquired a machine. Keep the original job IDs when reviewing retries. Only the full release run supplies packages.

## Local browser control

[Windows Chromium observations](local-2.32.json) · [Reproduction driver](browser_pair232.cjs)

This additional comparison used Chromium 151 on one Windows host. Both versions delivered all 640 minute markers each without late voices or restarts. The four prepared dense starts per version gave the following results.

| Version | Median preparation | Median Play to signal | Smallest of 48 setup margins |
| --- | ---: | ---: | ---: |
| 2.31 | 166.65 ms | 31.742 ms | 16.000 ms |
| 2.32 | 160.75 ms | 52.242 ms | 33.333 ms |

That trades 20.5 ms more waiting after Play for extra time to prepare all voices. The sparse control kept a 24 ms lead in both versions. The cold dense control kept 44 ms. To repeat, give `node workstation/browser_pair232.cjs` the paths of the exact 2.31 and 2.32 release editors, in that order. The driver verifies their hashes and writes a new local JSON Lines record.

## Paired Mac starts

[Paired observations](paired-2.32.json) · [Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51603435115/job/159497673395) · [Test driver](../desktop/mac232.cjs)

The Intel host captured all 24 first signals. For each engine, four pairs of warm dense starts alternated which edition ran first. A sparse prepared pair and a cold dense pair followed. All 96 prepared dense voice margins in each version were positive. The late voice in [the original 2.31 run](https://github.com/fantuz/KORG-VOLCA-revival/issues/281) did not recur in this sample.

| Runtime | Edition | Median preparation | Median Play to signal | Worst Play to signal | Lowest voice margin |
| --- | --- | ---: | ---: | ---: | ---: |
| Intel desktop | 2.31 | 306.7 ms | 46.689 ms | 51.042 ms | 12.390 ms |
| Intel desktop | 2.32 | 334.5 ms | 83.362 ms | 106.390 ms | 32.390 ms |
| Intel Chromium | 2.31 | 218.0 ms | 32.073 ms | 32.423 ms | 12.390 ms |
| Intel Chromium | 2.32 | 183.0 ms | 52.823 ms | 53.723 ms | 32.390 ms |

The 20 ms increase in minimum margin matched the lead adjustment. In Chromium, median Play to signal increased by 20.750 ms. Desktop added 36.674 ms. The slowest desktop start used only 1.9 ms to arm. In the sparse control, desktop time rose from 48.040 to 66.455 ms with the same 24 ms lead. A single sparse control pair is insufficient to locate that extra time. [Issue #286](https://github.com/fantuz/KORG-VOLCA-revival/issues/286) tracks independent repetitions. Preparation is separate from the wait after Play.

## Paired Mac minutes

Each version ran two reference and two dense minutes per engine on each host. The second round reversed version order. Each row represents 640 expected markers. Elapsed differences include **all** minutes, including any restart.

| Host | Runtime | Edition | Markers | Late voices | Restarts | Maximum gap | Wall minus audio, range |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Intel | Desktop | 2.31 | 640/640 | 0 | 0 | 468.1 ms | 719 to 2898 ms |
| Intel | Desktop | 2.32 | 640/640 | 0 | 1 | 1459.3 ms | 118 to 3406 ms |
| Intel | Chromium | 2.31 | 640/640 | 0 | 0 | 238.5 ms | 202 to 775 ms |
| Intel | Chromium | 2.32 | 640/640 | 0 | 0 | 342.4 ms | 437 to 2615 ms |
| Apple silicon | Desktop | 2.31 | 640/640 | 0 | 0 | 172.7 ms | 4 to 126 ms |
| Apple silicon | Desktop | 2.32 | 640/640 | 0 | 0 | 144.4 ms | 43 to 162 ms |
| Apple silicon | Chromium | 2.31 | 640/640 | 13 | 0 | 470 ms | 111 to 2530 ms |
| Apple silicon | Chromium | 2.32 | 640/640 | 0 | 0 | 174.1 ms | 114 to 2016 ms |

Across the 16 minutes for each edition, 2.31 delivered 2,560 of 2,560 markers with 13 late voices and 0 restarts. Studio 2.32 delivered 2,560 of 2,560 markers with 0 late voices and 1 restart. [Apple silicon job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51603435115/job/159524664091)

All 13 late voices in 2.31 came from a single Apple silicon Chromium dense minute with a 470 ms gap. The 2.32 Apple silicon trials had no late voices or restarts. Peak gaps and elapsed losses vary by run, so this sample cannot establish a general reduction in stall frequency.

The Intel desktop dense trial in the first round recorded a 1,459.3 ms gap. There were four queued steps on the preceding callback and none left on the next. Step 319 was due at 42,625 ms and was 726.365 ms late. A safe restart added the normal 35 ms lead. The resulting grid shift was 761.365 ms. In the same minute, wall time exceeded audio time by 3,406 ms. The opposite-order dense run had no restart. [The replay](check_release232.cjs) verifies the shift from the recorded deadline and wake margin.

The [2.31 rest trace](test_reference231.cjs) now keeps the following attack on the original grid in a controlled replay. The [1,495.2 ms Intel interruption](test_mac232.cjs) still requires a 278.457 ms restart. Neither replay can predict when a host will next stall. [Clock investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) stays open.

## MONOTRIBE clock and scene playback

[Raw clock and scene observations](clock-2.32.json) · [Paired browser experiment](compare_clock232.cjs) · [Deterministic queue, edit and Stop checks](../monotribe/test_clock232.cjs) · [2.31 intermittent restarts](https://github.com/fantuz/KORG-VOLCA-revival/issues/280)

The new queue stayed in sync through both 52 ms interruptions in this experiment. It still restarted after 85 ms. A longer queue also means a revision can have to wait an extra 25 ms. Restricting it to a locally started overdub on a cancellable clock output keeps ordinary playback, incoming clock and saved scene replay unchanged.

| Intended main-thread pause | 25 ms queue, restarts in two trials | 50 ms queue, restarts in two trials |
| --- | ---: | ---: |
| 45 ms | 1 | 0 |
| 52 ms | 2 | 0 |
| 85 ms | 2 | 2 |

In each pair, block once after scheduling pulse 113. Swap the queue order for the repeat. The 25 ms control changes just one constant in a memory copy of the current page. Both use the same simulated, cancellable output at 192 BPM. These are small samples. A main-thread pause differs from the gap between successive transport callbacks.

In the first 52 ms control, the measured callback gap reached 55.1 ms, the next pulse was 21.27 ms overdue and no scheduled time remained. The biggest interval between clock requests was 104.160 ms. The two 50 ms trials had maximum intervals of 13.634 and 13.688 ms. A normal interval here is about 13.021 ms. The 85 ms stalls rejoined using Stop, Song Position and Continue. No audio samples went missing in any of the 12 runs.

| Extended rehearsal | Turns | Internal pulses | Longest internal callback gap | Largest interval error | Internal resynchronizations |
| --- | ---: | ---: | ---: | ---: | ---: |
| Local page | 160 | 3,078 | 22.4 ms | 0.690 ms | 0 |
| GitHub Pages | 160 | 3,077 | 23.5 ms | 0.721 ms | 0 |

Each extended rehearsal comprised 64 internal, 64 follower and 32 Continue turns. No wrong turns, missing samples or clock echoes appeared. Both earlier 2.31 attempts remain in the [prior archive](scenes-2.31.json). A clean rehearsal alone cannot rule out intermittent stalls.

The seven [receiver cases](../monotribe/scene_receiver_ui.cjs) covered replay, cancellation and incoming pulse loss. All ended with no pending messages, missed frames or wrong pitches. One output without cancellation still needed 2,012.977 ms after the final pulse to release a note when the release was pending at the start of a two-second block. This remains a limit on live use.

For preservation, compare the [save, power and startup observations](guide-2.32.md#marking-evidence-for-two-monotribes) against the [manual and research notes](../recovery/research.md). The timeline preserves the source worksheets and ambiguity on each unit. No hardware backup, flash write or physical recovery was attempted.

## Installation and file locks

[Installation and rollback receipts](installations-2.32.json) · [Lock control](windows-2.32.json) · [Recovery procedure](../desktop/install_check.md)

All six desktop packages passed clean installation, upgrade from 2.31, interrupted-driver recovery, rollback, retry and removal. The Windows and Apple silicon [independent rechecks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51603456375) also passed using the same package hashes. Two release installation attempts, one independent recheck and one timing attempt on Apple silicon expired before they received a runner. The successful attempts used the original release files.

The same Windows Setup bytes ran on three disposable hosts. The table measures time from the observed application exit to the last available file. The two comparisons are signed differences for a project visit relative to a launch-only visit, with the order reversed on separate profile copies.

| Windows run | Exits | Maximum | Import after launch | Import before launch |
| --- | ---: | ---: | ---: | ---: |
| [Early recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51590890129/job/159455759312) | 12 | 27 ms | +1 ms | −2 ms |
| [Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589777147/job/159497297429) | 12 | 32 ms | −4 ms | 0 ms |
| [Independent](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51603456375/job/159497785730) | 12 | 31 ms | −3 ms | +2 ms |

All 36 pre-launch controls reported no users. The 108 file checks had no denials. That leaves [the intermittent upgrade lock](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) unexplained.

The [three-second reader](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589812101/job/159452142857) reproduced a refusal deliberately. An idle count of zero changed to one verified test process during refusal. Sharing denials at 2,250 and 2,500 ms bracketed the 2,250–2,265 ms observation. The first free read came at 3,250 ms. The final count was zero. The failed two-second decision stood. The separate [cross-drive rehearsal](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589812101/job/159452143242) passed. No process names, user paths or identifiers are stored here.

These are controlled interruptions and rollbacks on disposable installations. They cannot establish what happens if a disk write loses power. Export projects and a separate backup before upgrading. The desktop packages lack publisher signatures and Apple notarization.

## Repeating the checks

Run the archived measurement check from the repository root with `node workstation/check_release232.cjs`. It reads only the local observations. For a new controlled browser sweep, use Playwright 1.62.1 with its matching Chromium and run `node workstation/compare_clock232.cjs`. The output is one JSON record per trial. For a full rehearsal use `node monotribe/test_rehearsal_ui.cjs --long`. Repeat with the published MONOTRIBE URL as an extra argument only while that URL serves the release being measured.

The web suite's [initial run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589826074) stopped because a test still capped the release at 2.31. [The correction](https://github.com/fantuz/KORG-VOLCA-revival/commit/1ba2afc0c024044cbc94ccb812829d0afad0a207) retains the cue thresholds and checks each feature from its first supported edition. [Web verification](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51590807509) uses that correction with the unchanged editor. [Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51589739961) tests the release commit.

All audio measurements used muted test signals and software clocks. These results cannot establish USB, DIN, speaker or instrument latency. A failed or ambiguous tap stays in the data. The paired comparisons use different fresh processes on a shared host and cannot remove differences in host load.
