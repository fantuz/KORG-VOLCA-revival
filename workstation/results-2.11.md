# Studio 2.11 on Windows, macOS and Linux

[Open the guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.11/) · [Downloads and checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.11.0) · [Tested source](https://github.com/fantuz/KORG-VOLCA-revival/tree/56517a4db8926442c144319a495ebbf0a54d7602) · [2.10 baseline](results-2.10.md)

**For performance, try Balanced first.** Leave the output device connected, run a [one-minute rehearsal](long-rehearsal.md) and check elapsed time against the audio clock. If they diverge, a clean recording alone is insufficient evidence for live use. Choose Live for a shorter scheduling window or Stage for a prepared set. See [how to recover audio](audio-recovery.md) if playback stops.

## Live edits and wake-up

| Trial on Windows Chromium | Observation |
| --- | --- |
| Nine short loops in the [development comparison](live-edits.md) | 31/63 advance removals cancelled the note in 2.10 and 63/63 in 2.11. |
| Two continuous minutes in the same development build | All 68 advance removals worked. Two late clicks left their attacks audible. Of 70 additions, 43 sounded immediately and 27 waited another loop. |
| Nine more trials on the release editor | All 62 advance removals worked, including 36 already prepared. One click at the beat left the attack audible. All 63 steps were silent on the next pass and all 27 control attacks played. |
| Release Play and Record trials | Median first signal was 325.8 ms on a fresh page and 41.8 ms on a running clock after five seconds idle. From **Restore audio** through a second automated click it was 330.9 ms. Each median covers 12 observations across Play, Record and two opening chords. |

The [first build](resume-2.11.md) and [release rerun](wake-2.11.json) have distinct editor digests. The latter includes the metronome reset, pre-wake MIDI checks and explicit release of overdue notes. [Interruption checks](test_audio_health_ui.cjs) cover a pending recording, an interrupted WAV, synthetic MIDI, a suspended and closed context and deliberate restart. A click at the beat has no cancellation guarantee. Already sounding voices play out. When transmitting notes to hardware, the local and MIDI schedules stay together.

These are 48 kHz Windows Chromium 151.0.7922.34 software measurements. Physical sleep, unplugging an interface, loudspeaker delay and external instrument response remain unmeasured.

## Mac clock stability

A nominal minute contains 32 bars and 160 probes. The 23-part workload prepares 5,504 voices including those probes. The probe-only Chromium control removes the backing parts. The mixer now shares an envelope across a cymbal’s sources, avoiding 512 gain nodes and 2,048 automation events over a loaded minute. The [seven-editor render check](rc-continuity.md) covers audio compatibility.

On the Apple silicon Balanced host, the first three loaded Chromium blocks each took about 7.5 seconds. The last four each took 17.8 to 18.6 seconds for roughly 7.5 seconds of audio. The tab recorded focus and visibility throughout. The probe-only control also slowed. This identifies when the clocks separated while leaving the cause unresolved. [Mac follow-up #170](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) needs physical foreground tests with known output devices.

In the table, **F/V** counts the four-bar blocks reporting focus and visibility throughout, out of eight. The app runs a muted Electron smoke test. Other rows use muted Chromium. Loaded and probe-only runs are sequential on each Mac, with the control last on Balanced and first on Live. A status of **ok** concerns the recorded probes and can coexist with slow audio. Peak is the largest absolute timing residual after removing the common offset. Gap is the longest scheduler delay.

| Host and test | Mode | Elapsed s | Audio s | F/V | Attacks | Late voices | Restarts | Peak ms | Gap ms | Status |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Local Windows x64 | balanced | 60.27 | 60.21 | 8/8 | 160 | 0 | 0 | 0.285 | 75.9 | ok |
| Local Windows x64 | stage | 60.22 | 60.18 | 8/8 | 160 | 0 | 0 | 0.285 | 80.6 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.23 | 8/8 | 160 | 0 | 0 | 0.295 | 43.8 | ok |
| Windows x64 | balanced | 60.2 | 60.21 | 8/8 | 160 | 0 | 0 | 0.295 | 43.8 | ok |
| Apple silicon | balanced | 104.52 | 60.21 | 8/8 | 160 | 0 | 0 | 0.285 | 151.8 | ok |
| Apple silicon Electron | balanced | 105.7 | 60.21 | 0/8 | 160 | 0 | 0 | 0.285 | 162.3 | ok |
| Apple silicon probes only | balanced | 120.59 | 60.12 | 8/8 | 160 | 0 | 0 | 0.285 | 173.6 | ok |
| Intel Mac | balanced | 98.03 | 60.22 | 8/8 | 160 | 0 | 0 | 0.295 | 148.3 | ok |
| Intel Mac Electron | balanced | 94.63 | 60.22 | 0/8 | 160 | 0 | 0 | 0.295 | 220.2 | ok |
| Intel Mac probes only | balanced | 109.61 | 60.13 | 8/8 | 160 | 0 | 0 | 0.249 | 171.5 | ok |
| Ubuntu x64 | live | 60.1 | 60.11 | 8/8 | 160 | 0 | 0 | 0.295 | 30.5 | ok |
| Windows x64 | live | 60.1 | 60.11 | 8/8 | 160 | 0 | 0 | 0.295 | 27.5 | ok |
| Apple silicon | live | 109.57 | 60.11 | 8/8 | 160 | 0 | 0 | 0.285 | 86.2 | ok |
| Apple silicon Electron | live | 87.08 | 60.1 | 0/8 | 160 | 0 | 0 | 0.285 | 47 | ok |
| Apple silicon probes only | live | 125.29 | 60.11 | 8/8 | 160 | 0 | 0 | 0.285 | 88 | ok |
| Intel Mac | live | 97.93 | 60.1 | 8/8 | 160 | 0 | 0 | 0.295 | 71.8 | ok |
| Intel Mac Electron | live | 100.12 | 60.1 | 0/8 | 160 | 16 | 0 | 20.317 | 261.2 | ok |
| Intel Mac probes only | live | 109.23 | 60.11 | 8/8 | 160 | 0 | 0 | 0.295 | 149.3 | ok |

[All rehearsal blocks](rehearsals-2.11.json) · [Importable Windows example](../docs/studio-2.11/Rehearsal-2.11.json)

## Short timing tests

Across all 384 takes, Studio captured all 3,200 attacks. Live recorded 27 late voices, down from 35 in 2.10. Its largest aligned deviation rose from 45.283 ms to 85.918 ms on different hosts. The latter occurred in sustained Chromium playback on the [Intel release runner](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554122076/job/155989577681). The largest desktop deviation was 65.601 ms. These mixed results support a local timing check before each set.

The [repeat Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554124416/job/155989585748) completed the short tests and all three minutes before a DNS error during artifact upload. The tables retain its original logs so the sample stays comparable. Its desktop Live minute recorded all 160 probes with 16 late voices. The installation receipts below refer to separately verified packages.

Each release has two hosted rounds. Each includes 96 paired sets on Windows, Ubuntu, Apple silicon and Intel Mac. The Desktop and Browser rows split the same observations by engine. The other rows split them by scheduling mode. Peak uses aligned traces. Host loads and virtual devices vary. Compare the [separate same-machine Intel studies](../docs/studio-2.11/Intel-2.10-vs-2.11.json) before attributing differences to Studio.

| Version | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.10 | all | 384/384 | 383 | 3200/3200 | 43/72672 | 0 | 45.283 | 316.9 |
| 2.10 | desktop | 228/228 | 228 | 1872/1872 | 19/41952 | 0 | 31.587 | 316.9 |
| 2.10 | browser | 156/156 | 155 | 1328/1328 | 24/30720 | 0 | 45.283 | 172.8 |
| 2.10 | Balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.295 | 316.9 |
| 2.10 | Live | 152/152 | 151 | 1360/1360 | 35/29416 | 0 | 45.283 | 300.9 |
| 2.10 | Stage | 40/40 | 40 | 240/240 | 8/6920 | 0 | 27.324 | 166.3 |
| 2.11 | all | 384/384 | 384 | 3200/3200 | 39/72672 | 0 | 85.918 | 402.1 |
| 2.11 | desktop | 228/228 | 228 | 1872/1872 | 8/41952 | 0 | 65.601 | 402.1 |
| 2.11 | browser | 156/156 | 156 | 1328/1328 | 31/30720 | 0 | 85.918 | 314.2 |
| 2.11 | Balanced | 192/192 | 192 | 1600/1600 | 12/36336 | 0 | 46.27 | 314.2 |
| 2.11 | Live | 152/152 | 152 | 1360/1360 | 27/29416 | 0 | 85.918 | 402.1 |
| 2.11 | Stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 101.5 |

## Same-machine comparisons

Each Intel experiment alternated 2.10, 2.11, 2.11, 2.10 in Chromium. Each block tested dense and sustained playback, with each mode first once. Windows used the sustained comparison. The separate button test used eight openings in counterbalanced order with four observations per edition and condition. These small samples describe specific runs.

The first Intel comparison showed the same 0.295 ms Live peak in both editions. The second showed 0.295 ms for 2.10 and 4.649 ms for 2.11. One additional 2.11 trace contained all 20 attacks with a timing offset, so its roll comparison stays unscored. On Windows the Live peak changed from 0.289 to 0.287 ms. Both Windows editions recorded all 160 probes without a restart. Cold starts moved in both directions on Intel. Pre-opened controls changed by at most 0.3 ms across these comparisons.

| First signal, median ms, 2.10 → 2.11 | Windows | Intel Mac | Intel repeat |
| --- | ---: | ---: | ---: |
| Play · sparse · cold | 382.2 → 295.9 | 556.8 → 449.1 | 465.7 → 545.2 |
| Play · dense · cold | 437.4 → 371.1 | 502.7 → 534.2 | 539.1 → 485.9 |
| Play · sparse · pre-opened | 43.7 → 44.0 | 42.7 → 42.7 | 42.4 → 42.4 |
| Play · dense · pre-opened | 137.1 → 136.9 | 135.3 → 135.4 | 135.2 → 135.1 |
| Record · dense · cold | 448.7 → 407.9 | 585.1 → 414.2 | 655.1 → 585.6 |

A separate 116.1 ms minimum delay during the opening chord exercised the preparation margin. All 12 trials across both editions retained six attacks with no late voices or measured shift. The artificial delay stays out of the ordinary trials.

Load each comparison under **MIDI → Timing → Compare saved timing**. Choose **Compare editions in A** to generate matching tables. The individual click and fault files are for inspection.

| Compare | Source |
| --- | --- |
| Hosted machines | [First round](../docs/studio-2.11/Hosted-2.10-vs-2.11.json) · [Repeat](../docs/studio-2.11/Repeat-2.10-vs-2.11.json) |
| Same-machine trials | [Intel](../docs/studio-2.11/Intel-2.10-vs-2.11.json) · [Intel repeat](../docs/studio-2.11/Intel-repeat-2.10-vs-2.11.json) · [Windows](../docs/studio-2.11/Windows-2.10-vs-2.11.json) |
| Clicks and injected delay | [Windows clicks](../docs/studio-2.11/First-note-Windows.json) · [Intel clicks and all injected trials](clicks-2.11.json) |

## Separate Intel retry

After the failed upload, [another Intel Mac](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554124416/job/155996321866) ran the same checks. Its [additional measurements](intel-retry-2.11.json) stay outside the tables above and outside the original comparison files. There were 512 of 512 attacks, 48 aligned takes out of 48, 0 late voices and 0 restarts. The peak aligned deviation was 0.295 ms.

| Test | Mode | Elapsed s | Audio s | Attacks | Late voices | Restarts | Peak ms | Gap ms | Status |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Electron | live | 100.26 | 60.1 | 160 | 0 | 0 | 0.295 | 79.6 | ok |
| Chromium probes only | live | 97.48 | 60.12 | 160 | 0 | 0 | 0.295 | 76.2 | ok |
| Chromium | live | 97.08 | 60.11 | 160 | 2 | 0 | 13.356 | 587.5 | ok |

The [first Windows repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554124416/job/156001329589) stopped reporting progress beyond the 12-minute step limit. GitHub had no downloadable step log or Windows progress artifact. We cancelled that attempt and retried only Windows with the same packages. Its [new job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554124416/job/156007403767) passed. The original release check took 112.0 seconds and the successful repeat took 93.8 seconds from job start to completion in the driver logs. Both recorded 12 clean exits, six for setup and six for portable. The stalled host remains unexplained in [#171](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

## Interrupted upgrades

Each job used a clean environment and the pinned 2.10 download. Clean install and removal were checked separately. On upgrade the driver exited deliberately after first close, restored the saved profile, reopened 2.10 and repeated the upgrade to 2.11. The snapshot and restored digests matched. Each package recorded six successful application exits. The [receipt verifier](../desktop/upgrade.py) checks exit order and the identity of both packages. The [Windows checks](../desktop/install_check.md) also cover an occupied destination, blocked rollback, a temporary handle and a permanent lock in disposable directories.

| Platform | Exercise | Release | Repeat |
| --- | --- | --- | --- |
| Windows x64 | Install over the per-user copy and replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554122076/job/155992925580) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554124416/job/156007403767) |
| macOS Intel | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554122076/job/155992925436) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554124416/job/156001329618) |
| macOS Apple silicon | Replace the entire app bundle and verify its signature | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554122076/job/155992925704) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554124416/job/156001329632) |
| Ubuntu amd64 | Upgrade the DEB and replace the portable folder | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554122076/job/155992925536) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554124416/job/156001329606) |

[Installation receipts](installations-2.11.json) · [What was checked](../desktop/install_check.md) · [Rollback instructions](distribution.md#browser-support-and-upgrades)

These checks do not reproduce loss of power during an installer write or establish hardware recovery. The [Bass and Keys service record review](../recovery/record_reconciliation.md) uses synthetic observations and leaves [physical recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) open. The desktop packages lack publisher signatures. Keep system protections enabled.

## Reproduce and audit

The release checkpoint passed 512 Python and 392 Node tests locally. All 42 compatible Edge checks passed against the deployed editor. The live editor reproduced all 20 comparison CSV files byte for byte. Run [the evidence tests](../DEVELOPMENT.md#studio-211-checks) separately to replay these comparisons. Two older release candidates remain archived with their original files.

[release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554122076) · [repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554124416) · [web](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554127151) · [recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554104032) · [Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554129937) · [Intel repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50554132651)
