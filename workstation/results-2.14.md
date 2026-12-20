# Studio 2.14 timing and installation results

[Open the editor](https://fantuz.github.io/KORG-VOLCA-revival/) · [Interactive guide](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.14/) · [Release files](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.14.0) · [Tested source](https://github.com/fantuz/KORG-VOLCA-revival/tree/a4802124e2dd405ac7bb7d9fa5b0c802061e8671) · [2.13 results](results-2.13.md)

## Mac browser progress

The [matched browser study](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50628869832) finished all twelve Live minutes across Intel macOS 15 and Apple silicon macOS 15 and 26. Each 2.14 run detected 160/160 attacks with no late voices or restarts. Those six runs took 60.36–61.81 seconds. A separate Apple silicon macOS 15 run advanced **30.72 audio seconds over 149.84 elapsed seconds** and timed out. A good marker count alone cannot establish real-time performance.

In **MIDI → Timing → One-minute rehearsal**, choose **Live**, **23 parts**, then **Run 60 s**. The progress bar counts bars scheduled in advance. The new readout counts observed audio time and elapsed time. It updates once per second and at each completed four-bar boundary. The clock samples come from the timing test itself.

Use **Save partial JSON** if a rehearsal stops early. Open this file with **Open rehearsal JSON**. It keeps the requested buffer, the completed block times and an unfinished portion. No attack count is inferred. The earlier report is still available. [A muted Chromium check](test_partial_clock_ui.cjs) cancels one real capture and shortens the deadline of a second capture for testing. It verified that both partial files could be saved and that reopening an interrupted one preserved the previous complete report. [Instructions and file format](partial-clock.md).

### Same Mac, two browser launches

Each [job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50628869832) ran 2.13 and 2.14 against the same 32 bars under Live. **Window** uses Chromium with a visible window on the runner. **Headless** uses Playwright's separate Chromium headless shell. Both ran muted with a fresh browser context per editor. macOS 15 on Apple silicon ran the shell first. The other two hosts ran the window first. The first configuration ran 2.13 then 2.14 and the second ran 2.14 then 2.13. A launch comparison changes more than visibility. Each cell is one observation and cannot isolate the cause of a difference.

The two percentages divide the sum of audio times by the sum of elapsed times within each half, using four measured blocks. Each completed block spans four bars. At 100% the clocks advance together. The elapsed column covers the capture only. A trace can miss alignment despite detecting all 160 markers. The measurements cannot predict speaker delay or the response of a physical MIDI instrument.

| Host | Launch | Editor | Bars 1–16 | Bars 17–32 | Blocks | Elapsed s | Audio s | Attacks | Late voices | Restarts | Result |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| macOS 15 · Apple silicon | headless | 2.13 | 100% | 100% | 8 | 60.11 | 60.11 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | headless | 2.14 | 98.4% | 99.9% | 8 | 60.63 | 60.11 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | window | 2.14 | 98.1% | 97.5% | 8 | 61.45 | 60.11 | 160 | 0 | 0 | ok |
| macOS 15 · Apple silicon | window | 2.13 | 95.8% | 100% | 8 | 61.41 | 60.11 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | window | 2.13 | 99.7% | 100% | 8 | 60.19 | 60.11 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | window | 2.14 | 100% | 99.2% | 8 | 60.36 | 60.12 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.14 | 99.8% | 99.2% | 8 | 60.40 | 60.11 | 160 | 0 | 0 | ok |
| macOS 26 · Apple silicon | headless | 2.13 | 97.6% | 98.3% | 8 | 61.39 | 60.11 | 160 | 8 | 0 | ok |
| macOS 15 · Intel | window | 2.13 | 97.8% | 99.7% | 8 | 60.88 | 60.10 | 160 | 8 | 0 | ok |
| macOS 15 · Intel | window | 2.14 | 96.6% | 97.9% | 8 | 61.81 | 60.11 | 160 | 0 | 0 | ok |
| macOS 15 · Intel | headless | 2.14 | 99.3% | 99.4% | 8 | 60.51 | 60.10 | 160 | 0 | 0 | ok |
| macOS 15 · Intel | headless | 2.13 | 99.3% | 99.6% | 8 | 60.45 | 60.10 | 160 | 0 | 0 | ok |

[Interactive comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.14/#clocks) · [Saved observations](mac-browser-2.14.json) · [Open investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)

### First comparison and test correction

The [first comparison](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627590159) exposed an error in the Node validation script. On macOS 15 the 2.14 window returned 160 markers, 16 late voices and an unmatched trace. The validator tried to check a late marker without loading the reference score. The [three-line fix](https://github.com/fantuz/KORG-VOLCA-revival/commit/d30c57c8b83c4440dbcd78cd3b2f3d2ef85c41b4) loads that dependency. We repeated the comparison on the same editor hashes. The [original observations](mac-first-2.14.json) are preserved separately. There are no substituted readings for trials that never ran.

The same missing import also interrupted the macOS 26 job after the initial headless 2.14 capture reported 13 late voices and a 40.039 ms peak. All four Intel captures finished with no late voices. The ten available recordings are retained separately from the complete matched set, including the incomplete macOS 15 trace.

## Live edits

The [status under the grid](edit-feedback.md) distinguishes future local attacks, removed hits, queued rests and changes that need a later read or loop. It describes the queue at the moment of the edit. It does not claim to hear a hardware synthesizer. The [keyboard test](test_edit_feedback_ui.cjs) exercises the announcement without moving focus.

In four two-minute muted Chromium runs on Windows, 2.14 sounded **139/140** additions on their first pass. The one miss arrived **4 ms before the beat**, inside the six-millisecond cutoff. It sounded on the next loop. The 2.13 runs sounded 137/140. All 140 removals per version stayed silent. Two observations per edition do not establish a general improvement in latency.

| Studio | Same pass | Click before beat | Already read before click | Removals silenced | Next pass | Controls | Frame jumps |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.14 | 70/70 | 70/70 | 21/21 | 70/70 | 70 | 31 | 91 |
| 2.13 | 69/70 | 69/70 | 18/19 | 70/70 | 70 | 31 | 116 |
| 2.13 | 68/70 | 68/70 | 17/19 | 70/70 | 70 | 31 | 102 |
| 2.14 | 69/70 | 69/70 | 19/20 | 70/70 | 70 | 31 | 63 |

The third numeric column is the subset of additions already read by the scheduler. The final column counts discontinuities between worklet frames, which can occur even with intact markers. [Recorded onsets](edits-2.14.json) · [Click protocol](test_edit_latency_ui.cjs)

## Reconnecting MIDI after sleep

[Refresh ports → Review previous ports → Apply routing](midi-wake.md) lets you check the keyboard and each output as devices return. Restart the clock and Overdub separately. For a reviewed wake route, Studio rejects incoming events whose supplied timestamp predates the new connection. A driver can re-stamp queued data. Manual changes clear the remembered shortcut.

The [browser test](test_midi_wake_ui.cjs) exercised old permission replies, delayed input and output opens, replaced ports, interrupted review and stale versus fresh transport. [Desktop tests](../desktop/test_power.cjs) simulated power transitions. Physical sleep, driver behavior and USB timing remain open in [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).

## Short tests on four host types

All 3,200 expected attacks were detected in each edition. Across 72,672 voices per edition the count of late voices fell from 13 to 10. **The Live peak got worse**, from 0.295 to 13.356 ms on aligned traces. The ten 2.14 late voices all came from a single sustained Intel desktop Live measurement. A different Intel desktop Live take was offset. There were no short-test restarts on the hosted machines. A local Edge restart appears in the next section.

The two hosted rounds per version each used 96 pairs. Electron and Chromium split the measurements by engine. Balanced, Live and Stage split the same observations by scheduling mode. **Peak** is the maximum absolute timing residual after removing the common offset on aligned traces. **Gap** is the longest scheduler wake delay. Neither measures the time from pressing a keyboard key to hearing sound. The two release pools use different hosted machines and cannot establish causality.

| Studio | Group | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2.13 | all | 384/384 | 384 | 3200/3200 | 13/72672 | 0 | 22.39 | 204.8 |
| 2.13 | electron | 228/228 | 228 | 1872/1872 | 7/41952 | 0 | 22.39 | 204.8 |
| 2.13 | chromium | 156/156 | 156 | 1328/1328 | 6/30720 | 0 | 0.295 | 101.3 |
| 2.13 | live | 152/152 | 152 | 1360/1360 | 12/29416 | 0 | 0.295 | 204.8 |
| 2.13 | balanced | 192/192 | 192 | 1600/1600 | 1/36336 | 0 | 22.39 | 143.7 |
| 2.13 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 134.1 |
| 2.14 | all | 384/384 | 383 | 3200/3200 | 10/72672 | 0 | 13.356 | 113.5 |
| 2.14 | electron | 228/228 | 227 | 1872/1872 | 10/41952 | 0 | 13.356 | 113.5 |
| 2.14 | chromium | 156/156 | 156 | 1328/1328 | 0/30720 | 0 | 0.295 | 107.9 |
| 2.14 | live | 152/152 | 151 | 1360/1360 | 10/29416 | 0 | 13.356 | 113.5 |
| 2.14 | balanced | 192/192 | 192 | 1600/1600 | 0/36336 | 0 | 0.295 | 107.9 |
| 2.14 | stage | 40/40 | 40 | 240/240 | 0/6920 | 0 | 0.272 | 96.4 |

## Same-machine short checks

Matched Windows runs used sustained playback. The first order was 2.13, 2.14, 2.14, 2.13. The Windows repeat and Chromium study used the reverse. Each Intel job used the first order with both the dense and sustained scores.

Local Edge had one 2.14 Balanced restart during a 736.6 ms gap, with a 529.478 ms peak. The reverse-order repeat had no restart. One Balanced trace in the first round did not align. The second round also had one unaligned 2.14 trace. In local Chromium all captures aligned and no scheduler restarted. For this Windows setup Chromium is the better starting point for a rehearsal. Repeat it on the actual interface before performing.

The two Intel Chromium studies detected all 416 expected markers per edition. All 32 Studio 2.14 traces aligned. Neither version reported late voices or restarts in these matched short tests. Cold starts varied in both directions.

| Study | Studio | Complete | Aligned | Attacks | Late / voices | Restarts | Peak ms | Gap ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Windows · Edge | 2.13 | 8/8 | 8 | 160/160 | 0/5504 | 0 | 0.289 | 25.9 |
| Windows · Edge | 2.14 | 8/8 | 7 | 160/160 | 0/5504 | 1 | 529.478 | 736.6 |
| Edge repeat | 2.13 | 8/8 | 8 | 160/160 | 0/5504 | 0 | 0.289 | 24.1 |
| Edge repeat | 2.14 | 8/8 | 7 | 160/160 | 0/5504 | 0 | 0.289 | 40.8 |
| Windows · Chromium | 2.13 | 8/8 | 8 | 160/160 | 0/5504 | 0 | 0.291 | 35.8 |
| Windows · Chromium | 2.14 | 8/8 | 8 | 160/160 | 0/5504 | 0 | 0.291 | 33.3 |
| Intel · Chromium | 2.13 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 131.3 |
| Intel · Chromium | 2.14 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 96.6 |
| Intel repeat | 2.13 | 16/16 | 15 | 208/208 | 0/6888 | 0 | 0.295 | 209.9 |
| Intel repeat | 2.14 | 16/16 | 16 | 208/208 | 0/6888 | 0 | 0.295 | 118.9 |

### The Intel desktop outlier

A [separate experiment](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50630742012) used the same macOS 15 Intel runner and the verified Intel disk image for each edition. The app was copied and its local signature and version checked before each launch. The first three data columns cover only short Live takes, excluding the Balanced and Stage controls. The remaining columns describe one continuous Live minute per launch.

| Studio | Short aligned | Short late | Short peak ms | Elapsed s | Audio s | Attacks | Late | Restarts | Peak ms | Result |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 2.13.0 | 10/10 | 0 | 0.295 | 60.73 | 60.11 | 160 | 0 | 0 | 0.295 | ok |
| 2.14.0 | 10/10 | 3 | 0.295 | 60.42 | 60.10 | 160 | 0 | 0 | 0.295 | ok |
| 2.14.0 | 10/10 | 0 | 0.295 | 60.11 | 60.10 | 160 | 0 | 0 | 0.295 | ok |
| 2.13.0 | 10/10 | 0 | 0.295 | 60.29 | 60.10 | 160 | 0 | 0 | 0.295 | ok |

All 40 short Live takes aligned. The 13.356 ms peak did not recur. One sustained take in the first 2.14 launch reported three late voices and detected all 20 probes. All four long rehearsals had a peak of 0.295 ms with no late voices or restarts. This sample leaves the intermittent Intel timing issue open. [Raw observations](intel-apps-2.14.json) · [Compare your own Mac in the browser](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.14/intel.html)

### Time to first internal audio

In a separate Chromium test we alternated eight openings, with four observations per condition and version. Play and Record include initialization time. A pre-opened context was already running.

| Button · context · chord | Windows | Intel Mac | Intel repeat |
| --- | ---: | ---: | ---: |
| Play · cold · sparse | 276.9 → 237.4 | 447.3 → 548.2 | 522.2 → 458.8 |
| Play · cold · dense | 347.1 → 319.6 | 593.8 → 593.5 | 501.2 → 547.7 |
| Play · warm · sparse | 43.3 → 43.1 | 42.5 → 42.6 | 42.5 → 42.6 |
| Play · warm · dense | 136.8 → 136.0 | 135.4 → 135.4 | 135.6 → 135.5 |
| Record · cold · dense | 338.0 → 312.8 | 548.5 → 632.9 | 579.4 → 520.6 |

The table shows median milliseconds from 2.13 → 2.14. The twelve separate trials with a 116.1 ms minimum first setup delay all engaged the startup guard and detected all six probes. There were no late voices or shifts, with a maximum residual of 0.283 ms. This checks a delayed opening. It does not exercise a stall in the middle of playback.

### Recheck a saved comparison

Under **MIDI → Timing → Compare saved timing**, open the JSON in A and choose **Compare editions in A**. The click and fault reports are separate.

| Test | Data |
| --- | --- |
| Hosted | [Release](../docs/studio-2.14/Hosted-2.13-vs-2.14.json) · [Independent repeat](../docs/studio-2.14/Repeat-2.13-vs-2.14.json) |
| Intel | [First](../docs/studio-2.14/Intel-2.13-vs-2.14.json) · [Second](../docs/studio-2.14/Intel-repeat-2.13-vs-2.14.json) |
| Local Windows | [Edge](../docs/studio-2.14/Windows-2.13-vs-2.14.json) · [Edge repeat](../docs/studio-2.14/Edge-repeat-2.13-vs-2.14.json) · [Chromium](../docs/studio-2.14/Chromium-2.13-vs-2.14.json) |
| Clicks and injected delay | [Windows clicks](../docs/studio-2.14/First-note-Windows.json) · [Intel clicks and injected trials](clicks-2.14.json) |

## One-minute rehearsals

All 18 completed rehearsals detected 160/160 attacks and reported no restarts. The Apple silicon control in Balanced had one late voice with a 58.076 ms peak. The Intel desktop Live run had two with a 5.578 ms peak. None of the full-score browser captures in this completed set reported late voices. A failed macOS 15 attempt is detailed below.

### Inspect a real timeout

On the [first macOS 15 repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627587702/job/156218895350), the 23-part Live browser run timed out. **30.72 seconds of audio advanced in 149.84 seconds** of observed time. Studio recorded four complete blocks plus a 0.696-second partial block. All observations reported visible and focused. The longest observed scheduler gap was 87 ms. The same host took 60.74 seconds for the desktop app and 62.25 seconds for the probes-only browser control. This slowdown was present in the first block. It differs from the second-half slowdown seen in the [2.13 investigation](results-2.13.md).

[Download the partial file](../docs/studio-2.14/Partial-macOS-15.json), open it in One-minute rehearsal and expand **Block times**. The [other results from that attempt](timeout-2.14.json) stay outside the two complete rounds. The timed-out trial has no validated recording or attack totals. The retry used the same app revision and deadlines.

The dense score uses 23 parts with 5,504 voices including 160 probes. Each control omits the backing parts. **Focus** gives the number of four-bar observations with page focus out of eight. Electron rows use the desktop build. Other rows use muted Chromium. The first two observations are local. The build hosts measured Balanced on the release round and Live on the repeat.

| Host | Mode | Elapsed s | Audio s | Speed | Focus | Attacks | Late | Restarts | Peak ms | Gap ms | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Local Windows x64 | live | 60.11 | 60.1 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 52.6 | ok |
| Local Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.285 | 44.4 | ok |
| Ubuntu x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 42.2 | ok |
| Windows x64 | balanced | 60.22 | 60.22 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 31.3 | ok |
| Apple silicon | balanced | 61.76 | 60.22 | 97.5% | 8 | 160 | 0 | 0 | 0.285 | 155.1 | ok |
| Apple silicon Electron | balanced | 60.4 | 60.22 | 99.7% | 0 | 160 | 0 | 0 | 0.285 | 104.9 | ok |
| Apple silicon probes only | balanced | 60.3 | 60.16 | 99.8% | 8 | 160 | 1 | 0 | 58.076 | 173.6 | ok |
| Intel Mac | balanced | 60.34 | 60.22 | 99.8% | 8 | 160 | 0 | 0 | 0.295 | 415.8 | ok |
| Intel Mac Electron | balanced | 60.34 | 60.21 | 99.8% | 0 | 160 | 0 | 0 | 0.295 | 159.1 | ok |
| Intel Mac probes only | balanced | 60.38 | 60.14 | 99.6% | 8 | 160 | 0 | 0 | 0.249 | 104.5 | ok |
| Ubuntu x64 | live | 60.1 | 60.11 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 34.2 | ok |
| Windows x64 | live | 60.1 | 60.11 | 100.0% | 8 | 160 | 0 | 0 | 0.295 | 23.7 | ok |
| Apple silicon | live | 60.59 | 60.1 | 99.2% | 8 | 160 | 0 | 0 | 0.285 | 78.3 | ok |
| Apple silicon Electron | live | 62.29 | 60.11 | 96.5% | 0 | 160 | 0 | 0 | 0.285 | 85 | ok |
| Apple silicon probes only | live | 61.31 | 60.13 | 98.1% | 8 | 160 | 0 | 0 | 0.285 | 76.9 | ok |
| Intel Mac | live | 60.38 | 60.11 | 99.6% | 8 | 160 | 0 | 0 | 0.295 | 130.1 | ok |
| Intel Mac Electron | live | 60.51 | 60.1 | 99.3% | 0 | 160 | 2 | 0 | 5.578 | 258.9 | ok |
| Intel Mac probes only | live | 60.17 | 60.1 | 99.9% | 8 | 160 | 0 | 0 | 0.295 | 70.3 | ok |

[All block readings](rehearsals-2.14.json) · [Importable Live example](../docs/studio-2.14/Rehearsal-2.14.json)

## Installation, refusal and retry

The [Windows preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627059252) compiled the production guard and blocked setup while each of three files was held open in turn. The unlocked retry succeeded. Both installed app trials also held the existing executable open. Setup returned exit code 7 before replacing it. The host verified the installation tree, shortcut and profile matched their original digests.

Each setup test has ten steps. The separate portable test uses folder replacement. The [test procedure](../desktop/install_check.md) deliberately interrupts the driver after the first close. It checks the 2.13 snapshot, verifies the upgraded project and samples, restores 2.13 on a separate profile copy and retries 2.14. Six verified app exits are required for every package.

| Package | Release | Separate repeat |
| --- | --- | --- |
| Windows x64 installer | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627585315/job/156221479727) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627587702/job/156229953003) |
| Windows x64 portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627585315/job/156221479686) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627587702/job/156228026906) |
| macOS Apple silicon | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627585315/job/156221479715) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627587702/job/156228026857) |
| macOS Intel | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627585315/job/156221479688) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627587702/job/156228026876) |
| Ubuntu DEB and portable | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627585315/job/156221479691) | [Passed](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627587702/job/156228026837) |

A [previous Windows attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627587702/job/156228026807) passed the deliberate busy check, updated, rolled back and restored. On the next install, Setup returned code 7 again. The [saved sequence of events](windows-retry-2.14.json) shows when it happened. It does not identify the reason for this second refusal. A fresh runner repeated the same checks without changing the guard. For each accepted Setup run we compared all nine intermediate checkpoint files with the completed log.

Run these checks only on disposable profiles. Power failure during file writes, physical installations and the cause of earlier [host stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) remain open. Desktop builds lack publisher signatures and macOS notarization. [Receipts](installations-2.14.json) · [Downloads and verification](distribution.md)

## Preservation and reproducibility

The [Bass and Keys check](../recovery/byte_comparison.md) compares reported SHA-256 values for identically located spans with compatible coverage. In the synthetic example, both reports cover 8,192 bytes, 8,064 fall under matching digests and a 128-byte span is disputed. No number of individual byte changes follows from that disagreement. The [research notes](../recovery/research.md) distinguish independent acquisitions from repeated reports about one file. Neither controller was connected or restored.

The final package passed 518 Python and 438 Node regression tests locally. Eleven additional offline evidence tests verify the saved observations. [Ten editors](rc-continuity.md) include both 1.0 candidates and every stable release from 2.7. [Reproduction steps](../DEVELOPMENT.md#studio-214-checks) include the archive tests.

[release](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627585315) · [repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627587702) · [Mac browsers](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50628869832) · [Intel](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627592466) · [Intel repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627594777) · [recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627502731) · [web](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50627629325) · [apps](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50630742012)
