# Studio 2.30 · Release measurements

**24 December 2026** · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Downloads and checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.30.0) · [Release source](https://github.com/fantuz/KORG-VOLCA-revival/tree/47371b304a5ded656ef94db6c08f2b929c7ebb83) · [Previous results](results-2.29.md)

All 2,880 measured markers arrived in the release run, with no late voices or restarts. The highest residual was 0.295 ms. Intel cold starts varied widely. Apple silicon Chromium still lost 902.1 ms against wall time in the dense minute. Two independent Windows upgrade checks initially refused to proceed after a restart. See [installation results](#installation-and-file-locks) for the full record.

## How to read these results

* **Dense local playback.** [Balanced](mac-timing-2.30.md) can read an upcoming fill up to 400 ms ahead and briefly extend to 512 ms after two busy steps and a warning gap. Last-second edits may wait a pass. Live, overdub, external MIDI and manual launches keep their existing behavior.
* **Performance checks.** The [timing records](timing-2.30.json) include short summaries, matched Mac launches, complete minutes and the [published scene player](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html#scenes). A marker verifies recorded timing. A backing voice can miss its deadline even when the marker count is complete.
* **Scope.** The measurements use software audio, synthetic projects, simulated MIDI ports and disposable runners. They do not measure speakers, a USB interface or hardware recovery. Export a project and a separate Librarian backup before upgrading. Desktop packages lack publisher signing and Apple notarization.

## Short trials

The [release run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985) used the packaged desktop app and Chromium on each machine. Linux and Windows each tested two desktop packages. Counts pool the Live, Balanced and Stage trials. The last column is the Live median from a software action to a measured audio frame, including startup. It excludes any physical output device and MIDI interface.

| Host and log | Trials | Attacks / expected | Late voices | Restarts | Peak residual, ms | Live median to audio, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Apple silicon · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159037286688) | 18 | 136 / 136 | 0 | 0 | 0.287 | 185.27 |
| [Apple silicon · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159037286688) | 18 | 136 / 136 | 0 | 0 | 0.289 | 143.47 |
| [Intel Mac · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159024820605) | 24 | 256 / 256 | 0 | 0 | 0.295 | 185.25 |
| [Intel Mac · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159024820605) | 24 | 256 / 256 | 0 | 0 | 0.295 | 228.95 |
| [Windows · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159024820601) | 36 | 272 / 272 | 0 | 0 | 0.295 | 67 |
| [Windows · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159024820601) | 18 | 136 / 136 | 0 | 0 | 0.295 | 64.35 |
| [Linux · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159024820819) | 36 | 272 / 272 | 0 | 0 | 0.295 | 64.2 |
| [Linux · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159024820819) | 18 | 136 / 136 | 0 | 0 | 0.295 | 70.15 |

In the Live pairs, Intel desktop was faster in 6 of 10 (median advantage 43.36 ms). Apple silicon desktop was faster in 2 of 7 (median disadvantage 41.80 ms). Both comparisons used the same machine within each architecture. The Apple silicon build ran on macOS 26 after [one capacity cancellation](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159024820119). The Intel build ran on macOS 15. These are separate from the fresh-process experiments below.

## Balanced minutes

Each dense run schedules 5,504 voices, of which 160 are measured markers. The reference runs only play those markers. Residual is the largest displacement after a common offset is removed. Positive figures in the last column mean the wall clock advanced further than the audio clock. They include effects of the hosted environment.

| Host | App | Load | Attacks / expected | Late voices | Restarts | Largest gap, ms | Peak residual, ms | Wall minus audio, ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Apple silicon | Electron | dense | 160 / 160 | 0 | 0 | 95.2 | 0.285 | 195.7 |
| Apple silicon | Chromium | dense | 160 / 160 | 0 | 0 | 164.2 | 0.285 | 902.1 |
| Apple silicon | Chromium | reference | 160 / 160 | 0 | 0 | 129.5 | 0.285 | 226.7 |
| Intel Mac | Electron | dense | 160 / 160 | 0 | 0 | 130.8 | 0.295 | 505.3 |
| Intel Mac | Chromium | dense | 160 / 160 | 0 | 0 | 109.8 | 0.295 | 240.0 |
| Intel Mac | Chromium | reference | 160 / 160 | 0 | 0 | 274.7 | 0.249 | 385.4 |
| Windows | Chromium | dense | 160 / 160 | 0 | 0 | 31.3 | 0.295 | 0.6 |
| Linux | Chromium | dense | 160 / 160 | 0 | 0 | 38.8 | 0.295 | -0.9 |

In [2.29](results-2.29.md), Apple silicon Chromium had one late marker and 32.413 ms of residual. This time it had none late and 0.285 ms residual. The earlier Apple run used a different macOS image. The clock differences on dense Apple silicon desktop and Chromium changed from 342.4 and 943.5 ms to 195.7 and 902.1 ms. Intel changed from 838.5 and 327.0 ms to 505.3 and 240.0 ms. The unloaded control still lost 385.4 ms on Intel. These are single observations on different runners, and marker alignment does not guarantee correct tempo against an external clock.

### Where the time went

| Mac and app | Fills / tails | Entry to ready at step 94, ms | Step 95 | Step 146 | Largest setup, ms | Step |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Apple silicon desktop | 84 / 60 | 5.333 | 0 | 5.333 | 10.667 | 35 |
| Apple silicon Chromium | 10 / 69 | 5.333 | 2.667 | 5.333 | 13.333 | 392 |
| Intel desktop | 124 / 108 | 5.805 | 5.805 | 5.805 | 37.732 | 116 |
| Intel Chromium | 124 / 74 | 2.902 | 0 | 11.610 | 46.440 | 156 |

Fills and tails count steps read using the two new windows. At Apple silicon Chromium step 146, 383.5 ms remained on entry. All 20 backing voices, meter and marker were ready within 5.333 ms on the audio clock. Zero means no visible clock tick between measurements. [Replays of the original delays](mac-timing-2.30.md) still predict five late Intel voices under the old stall, even when the restart is avoided. The new live measurements cannot establish how the scheduler would fare under that exact delay.

A separate muted trial on the [deployed page](https://fantuz.github.io/KORG-VOLCA-revival/) captured 160 markers with no late voices or restarts. Maximum measured setup was 13.333 ms at step 188. In 20 alternating pairs of 64 collector-only traversals, the paired median overhead was 0.1875 ms per score (baseline median 0.2938 ms, traced 0.4797 ms). This measures observation work including 896 additional clock reads and excludes audio generation.

## Fresh Intel Mac launches

Each row contains eight new processes with separate profiles on one hosted Intel Mac per study. Within each study the releases ran in four passes, switching versions after the first and third. Each pass alternated desktop and browser order for two reference and two dense tests. The browser opened the editor from the verified disk image. The [harness](../desktop/intel_start230.cjs) recorded the first Live trial. Launch to ready includes automation. The audio measurement begins with the subsequent software action. Component medians are independent and do not add up to a median total.

| Study and log | Studio | Runtime | Ready, ms | Context | Graph | Clock wait | Live median | Live max | Late voices | Restarts |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [2.28 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460240518/job/159023472559) | 2.28 | desktop | 2895.86 | 12.3 | 22.9 | 265.95 | 348.38 | 936.05 | 0 | 0 |
| [2.28 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460240518/job/159023472559) | 2.29 | desktop | 3063.91 | 12.65 | 23.45 | 267.2 | 366.39 | 1002.05 | 13 | 1 |
| [2.28 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460240518/job/159023472559) | 2.28 | chromium | 1958.57 | 97.25 | 21.65 | 166.65 | 387.39 | 568.93 | 0 | 0 |
| [2.28 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460240518/job/159023472559) | 2.29 | chromium | 2063.49 | 18.35 | 28.1 | 191.95 | 413.85 | 526.15 | 0 | 0 |
| [2.29 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51463401930/job/159034191500) | 2.29 | desktop | 2315.93 | 9.5 | 16.9 | 202.25 | 270.85 | 953.65 | 0 | 0 |
| [2.29 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51463401930/job/159034191500) | 2.30 | desktop | 3143.68 | 13.1 | 34.45 | 214.1 | 320.24 | 1039.15 | 0 | 0 |
| [2.29 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51463401930/job/159034191500) | 2.29 | chromium | 1460.75 | 18.6 | 19.25 | 184.05 | 307.1 | 568.75 | 0 | 0 |
| [2.29 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51463401930/job/159034191500) | 2.30 | chromium | 1615.64 | 169.4 | 21.15 | 228.95 | 481.14 | 833.33 | 0 | 0 |
| [2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51464596003/job/159038237252) | 2.29 | desktop | 2575.7 | 11.85 | 17.45 | 229.1 | 332.95 | 694.83 | 0 | 0 |
| [2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51464596003/job/159038237252) | 2.30 | desktop | 2144.18 | 12.45 | 20.65 | 227.1 | 304.85 | 682.25 | 0 | 0 |
| [2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51464596003/job/159038237252) | 2.29 | chromium | 1480.93 | 30.55 | 27.05 | 125.35 | 295.9 | 424.53 | 0 | 0 |
| [2.30 first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51464596003/job/159038237252) | 2.30 | chromium | 1637.99 | 6.05 | 13.7 | 167.45 | 227.35 | 608.55 | 0 | 0 |

**The new version did not consistently start audio faster.** The [2.29-first run](intel-candidate-2.30.json) measured a paired median change of 0 ms on desktop and +156.89 ms in Chromium. In the [2.30-first run](intel-reverse-2.30.json) these became +11.50 and −0.40 ms. All 64 launches captured all 384 markers without late voices or restarts.

Pooling the paired differences, 2.30 was faster in **7 of 16** desktop comparisons (median +10.75 ms) and **7 of 16** browser comparisons (+21.65 ms). The calculation matches workload, ordinal and runtime within each machine. This differs from subtracting two row medians. Desktop changes ranged from −654.7 to +784.3 ms. Launch to ready moved by a paired median of −340.25 ms on desktop and +149.45 ms in Chromium. Two hosted runs cannot isolate version effects from load.

The slowest 2.30 desktop start took 1,039.154 ms from the action. Context creation took 102.5 ms, graph preparation 219.2 and clock waiting 666. Its neighboring Chromium launch took 833.331 ms, including 407.9 ms of context creation. Investigate these phases separately before reducing the clock threshold. The dense-passage reserve only affects later Balanced playback.

The [earlier 2.28 and 2.29 study](intel-2.30.json) measured a paired desktop change of −31.08 ms with 2.29 faster in 5 of 8 starts. The pass order changed the median from −36.33 to +78.02 ms. Chromium changed by +42.01 ms overall. One dense 2.29 desktop launch had 13 late voices and a restart with 125.147 ms residual despite finding all six markers. A different 2.29 desktop launch needed 918 ms waiting on the clock. These observations belong to the older study.

All three studies used Electron 45.7.0, Chromium 151.0.7922.34 and 44.1 kHz. Use the [comparison workflow](../.github/workflows/studio-intel-230.yml) with **compare_230** enabled for the newer pair and **reverse** to put the candidate first and last. The ordinary release run above uses a different mix of trials and host.

## Hearing a scene change during a browser pause

[Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html#scenes) and use **Replay take**. With its own clock, the editor can now prepare known audio and cancellable MIDI events 1.5 seconds ahead. Live launches and an incoming clock still require fresh input. See the [scene guide](../monotribe/scenes.md) for the boundaries.

The published page ran 128 turns with 232 bursts of main-thread work in muted Chromium. No missed audio samples, wrong pitches or clock echoes were observed. A separate simulated receiver on a worker checked which queued messages actually ran during each pause.

| Test | During the pause | At the end |
| --- | --- | --- |
| 500 ms, two runs | 40/40 and 13/13 due messages processed | No pending events |
| 1,200 ms, across a change | 96/96 processed, worker p95 delay 5.82 ms | 8 notes and releases, 366 clocks, one Start and Stop, audio ended on the target frame |
| 1,200 ms, across the end | 87/87 processed, worker p95 delay 5.45 ms | Same counts and exact audio ending |
| Cancel with future messages queued | Stop consumed the pending queue | No new attacks after Stop, local silence after 4 ms |
| Incoming clock lost before a jump | Only the five confirmed notes sounded | Local audio stopped after 251.189 ms. The worker saw MIDI release after 1,205.795 ms. |

The longest worker delay in the two long replays was 23.6 ms. Scheduled delivery can vary even with complete counts. A frozen main thread cannot promptly tell an external instrument that its clock has disappeared. Watch for **MIDI release pending** and test the external device's own stop behavior before using this live. All MIDI here is simulated.

## MONOTRIBE preservation

[Compare the example](guide-2.30.md) in [Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) or open the [saved pair](recordings-2.30.json). **A · 2** has four compatible assignments. On **A · 3** the Hat must differ. On **B · 3** at least one part changed, but the footage cannot identify it. The original unknowns and both references survive a save and reopen.

The [recovery notes](../recovery/research.md) distinguish a global ACTIVE STEP display, a held PART and the separate low-battery warning. The synthetic checks cover 1,944 combinations of view, light and notes, plus 256 fully observed transitions per unit. This is an offline comparison of human observations. It cannot verify hidden notes, boot code, memory contents or the result of a hardware restore.

## Installation and file locks

All five [release installation jobs](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985) passed on their first installations. Each used a fresh host to check upgrades from 2.29, interruptions, rollback, project preservation and removal. See the [receipts and stopped attempts](installations-2.30.json), [controlled readers](windows-2.30.json) and [method](../desktop/install_check.md).

| Package | Installation |
| --- | --- |
| Apple silicon DMG | [macOS 26](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159054018360) |
| Intel DMG | [macOS 15](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159054018495) |
| Linux DEB and tar.gz | [Ubuntu 22.04](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159054018431) |
| Windows ZIP | [Windows 2025](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159054018429) |
| Windows Setup | [Release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985/job/159054018309) · [Diagnostic](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51461777954/job/159032795415) · [Independent](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51469419068/job/159054590861) |

The table shows milliseconds from the observed exit to the last successful file check, including observer delay. Each completed Setup run checked all ten exits. Launch-only skips project import. The next three visits reopen the project alone, with a test reader, and with a busy Setup attempt.

| Successful host | Launch only | Project | Project + reader | Project + Setup | Restart | Retry restart | Slowest exit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Release | 22 | 9 | 21 | 6 | 4 | 1,618 | 1,618 |
| Diagnostic | 16 | 14 | 10 | 3 | 2 | 8 | 61 |
| Independent | 19 | 8 | 6 | 8 | 8 | 1 | 23 |

### Two stopped attempts

The release host needed 16 denials before the executable became available on the final restart. Two other hosts exceeded the limit. In both cases the test stopped safely after 21 sharing denials (Windows code 32). Later reads were diagnostic only.

| Failed diagnostic | Last denial → first success, ms from first read | Observer delay, ms |
| --- | ---: | ---: |
| [Restart after upgrade](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51461777954/job/159028741894) | 4,765 → 5,015 | 9 |
| [Restart after rollback and retry](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51461777954/job/159030091846) | 6,015 → 6,265 | 5 |

All four launch and reopen controls passed in both stopped runs. Restart Manager reported one console-category resource user near the deadline and none after the first successful read. A separate process check found zero matching Studio processes. Neither observation proves who held the lock or when it cleared. A successful rerun cannot erase the two refusals. [Keep tracking this issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

An [initial fixture](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460639676) correctly refused a held metadata file with exit 7. Its last sharing denial arrived at 1,968 ms, outside a test's assumed final sample range. The [revised test](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51461040093) kept the handle open for a separate read after the deadline and confirmed denial at 2,030 ms. A controlled three-second reader first allowed access at 3,250 ms. The installer deadline stayed at two seconds. If Setup refuses an upgrade, leave the original files in place, close readers, wait and rerun Setup.

[Additional macOS 15 Apple silicon check](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51469419068/job/159054590895) was still waiting for a runner when the study was prepared. The Apple silicon installation was verified on macOS 26.

## Reproduce the checks

* [Browser suite](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51462090758) · Chromium, Firefox and WebKit against the standalone editor and Pages. An [earlier run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460637044) caught an assumption in the historical worksheet tests. They now compare the 2.23 to 2.25 validation rules with the ranges those versions supported. The archived pages stayed unchanged.
* [Recovery suite](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460602293) · Four offline jobs. The [release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51460638985) also ran 576 JavaScript and 96 Python tests on each build host.
* From a checkout of the research revision on main, run `node workstation/check_release230.cjs`. It recomputes the paired launch comparisons, validates all minute reports, checks the scene and worksheet examples, and matches native receipts to package digests. Run `node --test workstation/test_mac230.cjs workstation/test_tribe_sync.cjs` for the modeled delays and recording comparison.
* For the actual files, use [the signed-in maintainer procedure](../desktop/RELEASE.md#verified-handoff-in-227) or verify a download against [SHA256SUMS.txt](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.30.0/SHA256SUMS.txt). The tag points to the [tested build](https://github.com/fantuz/KORG-VOLCA-revival/commit/47371b304a5ded656ef94db6c08f2b929c7ebb83). Subsequent test refinements, research and measurements live on main.
