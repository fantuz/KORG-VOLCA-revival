# Compare Studio timing across versions

Studio 2.10 can shorten the initial wait for local Balanced playback. See [cold starts and timing fields](startup.md) to read the preparation times. Test longer passages separately with [one-minute rehearsal](long-rehearsal.md).

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Run a silent comparison](benchmark.md) · [Intel Mac measurements](intel.md) · [Trace alignment investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/118)

## First attack and timer gaps

Studio 2.9 adds [the wait to first audio](first-audio.md). In **First attack & timer gaps**, choose **Longest wait to first audio**. The starts CSV adds `actionToAudioMs`, `actionToNoticeMs` and `sustainedGuards`. Older trials have blank fields. A delayed notification can coexist with an on-time note. See [repeated delays](stalls-2.9.md).

Use this view to find a late opening note, check whether later notes stayed in time and see what was due after the longest timer gap. It uses saved measurements. Opening a file never starts playback or requests MIDI access.

1. Download the [hosted 2.6 and 2.7 study](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.7/Hosted-2.6-vs-2.7.json). In **MIDI → Timing → Compare saved timing**, choose **Open A**, then expand **First attack & timer gaps**.
2. Choose **Late first setups**. One take appears from [Intel Mac Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50522111760/job/155889573549). In the dense test, Stage played first and Balanced played second in pair 2. All six attacks were detected. The first was 83.617 ms late relative to the take's median offset. The largest deviation among the other five was just 0.193 ms at step 14.
3. Inspect the margins. Step 1 began with 35 ms left. By the time the first probe began setup its deadline had passed by 81.1 ms. Studio shifted the source by 81.1 ms. The longest timer gap was 433.8 ms, but the audio clock still had 183.18 ms left before step 3. These observations alone cannot identify the cause of the late note.
4. **Open B** with the [independent repeat](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.7/Repeat-2.6-vs-2.7.json). Choose **Unconfirmed starts**. Across both files and both editions, 16 takes had full attack counts but unreliable marker associations. Review the trace warnings and clock gaps. Studio leaves the step deviations blank.
5. **Save starts CSV** includes every take in both files, regardless of filters or the two source selectors. A single file with both editions only needs to be loaded once. Loading it on both sides duplicates the rows with separate A and B labels.

| Reading | Meaning |
| --- | --- |
| First deviation and later peak | Signed first deviation and largest absolute deviation among subsequent probes. Both use the same median offset for the entire take. Results use rounded timestamps and require a complete aligned trace for this score. |
| Arm / start lead | Time to arm the probe and the scheduling lead used for this take. A longer lead can allow more setup time. Compare both values when evaluating a new timing policy. |
| First detection in WAV | Time from the beginning of the recording. If an early note was missed, this can be a later probe. |
| Step 1, probe entry and ready margins | Time left at the start of scheduling the first step, immediately before building its probe voice and immediately after. **Late first setups** selects a negative ready margin. A positive source shift shows a postponed start. |
| Longest timer gap and next step | Largest elapsed interval between scheduler callbacks and the audio time left for the next pending step at that callback. **Overdue after gap** selects a negative margin. **No step pending** can occur in the recording tail. A dash means unavailable. |
| Median gap on WAV and on worklet clock | Median scheduled time minus detected onset on two different clocks. [Read a trace warning](#read-a-trace-warning) before interpreting either. No correction is applied. |

For an A/B test, compare the same workload, runtime, host, rate, injected delay, mode and order. This view ranks individual observations across all groups. For matched trials, use **Match across releases**. These internal recordings exclude acoustic and physical MIDI latency.

Run `node --test workstation/test_starts.cjs` to check archived timing and missing evidence. With Playwright Chromium installed, run `node workstation/test_starts_ui.cjs studio.html` for the two-file review, export and four screen widths.

## Compare roll starts across runs

Studio 2.7 shows whether a change affects one roll or the whole passage. You can practice without an instrument. Download the [Windows 2.5 and 2.6 study](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.6/Windows-2.5-vs-2.6.json) and open **MIDI → Timing → Compare saved timing**.

1. **Open A**, select the study and expand **Match across releases**. Choose **Compare editions in A**. You can also open a different timing file in B. The source selectors above choose the two editions and runtimes. Each source contributes all of its dense and sustained checks.
2. Set **Measure** to **Roll starts** and **Played first** to **Live or Stage**. Choose the sustained **Live** group. There are two Live-first takes per side. Each take has eight roll starts, four with a recorded probe.
3. Compare **All roll starts**, then **Roll 7 · Step 48**. A's peak at that step was 0.025 ms, B's was 0.023 ms. The change was −0.002 ms. **Roll 2 · Step 13** has no probe. B has setup evidence there, while A predates the load traces.
4. Switch to **Balanced** under **Played first**. Choose **Changed peaks** and the **Live** group. The overall peak is 0.025 ms on both sides. Steps 6 and 34 each show a 0.002 ms increase. The filter includes groups in which any individual step's peak changed.
5. **Save roll matches CSV** includes every dense and sustained group for the two sources, regardless of filter or order. The first row for each group summarizes all starts. Subsequent rows give every start separately. Sum counts on one level only. For a single take, use [Dense roll timing](#dense-roll-timing).

### Read the roll comparison

| Field | Interpretation |
| --- | --- |
| OK / all | Complete takes and total attempts. A complete recording can still have a displaced trace. |
| Probes | Measured and planned probe onsets. A dash means no probe was scheduled. Reference-only checks do not contain rolls. |
| Median peak and Worst peak | Each measured take contributes one maximum absolute deviation in ms after its median offset is removed. At a single step this is the absolute deviation of that probe. Peak pair / step points to the first maximum in file order. |
| Probe ready and Load ready | Smallest recorded setup margin in ms for the probes and the silent load mixer respectively. Negative means late. |
| Starts tracked | Start steps with load setup observations and all planned start steps. Late loads counts individual late voices at those starts. Early starts counts uses of the early scheduling window. |
| B − A | Signed change in ms or counts. A positive peak change means more deviation in B. A positive readiness change means more setup time to spare. |

The comparison uses the [same matching rules](#match-two-releases) as whole takes, including playback order. Restarts and incomplete probe evidence also block timing differences. Load differences require a trace for every compared start on both sides. Unprobed positions can still compare two complete load traces. Partial observations remain visible with their counts. Blank CSV cells and dashes indicate unavailable evidence. Warnings about the whole take may refer to voices outside these rolls.

For another rehearsal, load the [hosted run](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.6/Hosted-2.5-vs-2.6.json) in A and the [independent repeat](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.6/Repeat-2.5-vs-2.6.json) in B. Select the same edition and runtime on both sides. Check the host descriptions in the [study notes](https://github.com/fantuz/KORG-VOLCA-revival/issues/141). Matching labels on shared runners cannot guarantee the same physical computer. Small differences on a few runs cannot establish a speedup. The measurements cover internal audio only.

Run `node --test workstation/test_roll_matches.cjs` and, with Playwright Chromium, `node workstation/test_roll_matches_ui.cjs studio.html`.

## Dense roll timing

Open **MIDI → Timing → Compare saved timing → Open A** and select the [Intel Mac 2.4 and 2.5 timings](../docs/Studio-2.5-rolls.json). These are the eight sustained desktop pairs and the first short dense and reference pairs from [Studio 2.4](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49693709278/job/153073577591) and [Studio 2.5](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50513596679/job/155863078804). The file contains timing data only. You can also run **Dense** or **Sustained** locally and use the last check.

1. Expand **Dense roll timing**. Select **A · Pair 3 · Live**. The first step of the seventh roll, step 48, began 64.867 ms early. Probe 18 was ready 42.525 ms late and its recorded onset was 45.283 ms late relative to the take’s median offset. The selector opens at the first late setup or restart when present. Otherwise it starts at the first roll.
2. Choose another step to see its entry margin, probe setup margin, source start shift and signed deviation. Positive margins mean time to spare. Positive deviation means a later attack. Compare that probe across repetitions underneath. Check which mode played first and the sample rate before interpreting a difference.
3. Select the 2.5 sustained group in A, then pair 3 Live and step 48. Its probe was ready 180.967 ms early. Two isolated observations cannot establish a consistent speedup. Pair 4 Balanced in 2.4 also illustrates a full attack count with a displaced trace. The overall peak remains visible while the per-step deviations are withheld.
4. Choose the 2.5 reference group to see six isolated probes. The 2.5 dense group uses the same probe score with 167 additional voice starts. These short examples illustrate the display. For a release comparison, load all repetitions.
5. **Save roll CSV** writes every take in the groups selected in A and B, including unprobed roll steps and unavailable takes. A blank cell means no observation. No other groups are included.

### Reading the measurements

Only the probe is recorded. The load mixer schedules instruments on the same clock. Each seven-step phrase ends with a roll of 20 then 23 voice starts. The table separates the first and second roll steps, the step immediately afterwards, other loaded probes and isolated reference probes. The short dense check samples steps 6 and 14 inside rolls. Sustained samples four of eight starts at steps 6, 20, 34 and 48, with no probes at roll ends.

**Probes** counts measured attacks against planned probes. **Peak** is the largest absolute deviation in that phase after subtracting the take’s median offset. **Ready** is the smallest probe setup margin. Studio 2.6 also records the minimum setup margin, late setup count, early scheduling window and restart flag for **every roll step**, including those without probes. These describe scheduling. They cannot establish audible timing for an individual instrument, a MIDI cable or a speaker.

Older reports still show overall results. Step deviations require a complete take, an aligned marker trace in score order and a matching attack for each probe. Skipped, missing, extra, shifted or ambiguous detections never become zero errors. Per-step load setup data only appears when the saved report contains the new `rollTrace` fields.

Run `node --test workstation/test_rolls.cjs` and, with Playwright Chromium, `node workstation/test_rolls_ui.cjs studio.html`.

## Match two releases

1. Open **MIDI → Timing → Compare saved timing**. Choose **Open A** and load the [Windows 2.3 versus 2.4 study](../docs/Studio-2.4-matched.json) from Pages or the portable ZIP.
2. Expand **Match across releases** and choose **Compare editions in A**. Studio uses the first other edition with the same runtime details as B. For separate files, use **Open B** instead. The group selectors above choose which two sources to compare. The match view scans every workload recorded for those sources.
3. Choose a group to see its median, P95 and worst peak deviation, first attack, longest gap, late steps, late voice setups and restarts. **B − A** is the signed change. For example, a negative worst peak difference means the largest observed timing error was smaller in B. Each take contributes its worst absolute deviation after removing that take's median offset. Timing values are in milliseconds.
4. Filter for changed peaks, warnings or groups without a difference. **Save matched CSV** includes all groups for the two sources even when a filter hides some. Blank cells indicate unavailable observations. **Clear comparison** discards both selections.

The [same-machine control](https://github.com/fantuz/KORG-VOLCA-revival/issues/127#issuecomment-7755969165) used Chromium 151 on Windows x64 at 48 kHz. Two pairs ran per block, alternating which mode played first. Block order was 2.3, 2.4, 2.4, 2.3. Each edition detected 160 of 160 attacks across all four groups. The following maxima match across editions.

| Measured mode | Played first | Studio 2.3 peak | Studio 2.4 peak |
| --- | --- | ---: | ---: |
| Balanced | Balanced | 0.295 ms | 0.295 ms |
| Balanced | Live | 0.291 ms | 0.291 ms |
| Live | Balanced | 0.289 ms | 0.289 ms |
| Live | Live | 0.289 ms | 0.289 ms |

**What counts as a match.** For each measured mode, Studio matches workload, alternate mode, first mode, sample rate, injected delay and reported environment. The environment includes Web or Desktop when indicated, browser or runtime, version, host, platform and architecture. A different or missing field on one side leaves separate rows. Reports without runtime metadata on either side can still match. Check the computer, software versions and output settings yourself. Identical labels cannot establish that the hardware was the same.

Both groups need the same number of attempts, a known rate and complete takes for a numeric difference. An incomplete or unavailable take remains visible. An unavailable rate gets its own row. Warnings about marker alignment, absent traces, late scheduling and restarts remain separate from attack counts. A trace warning alone does not remove a valid recording. The general A/B table below the match view still permits manual comparisons between runtimes and playback orders. Use the stricter match view for cross-release analysis.

Studio 2.5 adds [early scheduling of dense steps](latency.md) during software playback and the corresponding timing check. Compare repeated recordings on the same host. The Windows example predates this policy and cannot measure its effect.

Run `node --test workstation/test_matched.cjs` for the fixture, matching rules and scheduling simulation. Run `node workstation/test_matched_ui.cjs studio.html` with Playwright Chromium for interaction, CSV, storage isolation and four screen widths.

## Compare the same workload in both playback orders

1. Save the [Studio 2.3 Intel Mac order example](../docs/Studio-2.3-order.json) or use the copy in the portable ZIP. It contains all eight sustained pairs from [one hosted job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49676015126/job/153012500970), four per runtime at 44.1 kHz.
2. In **MIDI → Timing → Compare saved timing**, open the same file as A and B. Leave A on **electron** and select **chromium** for B.
3. Expand **Repeats by order**. The heading names the mode being measured. **Played first** identifies which mode started the pair. Choose **Balanced first** to compare how Live performed when it played second. Pick **Both orders** to see all four combinations.

Each cell below gives the worst error in milliseconds among two complete takes in that order.

| Mode measured | Played first | A · Desktop | B · Chromium |
| --- | --- | ---: | ---: |
| Balanced | Balanced | 0.249 | 139.569 |
| Balanced | Live | 0.249 | 0.249 |
| Live | Balanced | 0.295 | 4.626 |
| Live | Live | 0.295 | 10.454 |

In **Inspect every take**, find B 1 Balanced, marker 19. That single 139.569 ms deviation drives the largest difference. B 1 Live has a separate trace warning. All 20 onsets were detected. The scheduled time minus the onset was 63.266 ms on the WAV timeline and −6.394 ms on the worklet clock. B 4 Live needs a marker alignment check. Even the consistent desktop results include late voice setups. A small residual alone cannot establish that every callback ran on time.

The [repeat job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49677099633/job/153016315263) measured 0.249 ms for Chromium Balanced in both orders and a 42.449 ms peak for Live when it played second. Two takes per order show where to look, but cannot establish a causal effect of order or a faster runtime.

### How to read repeated takes

- **OK / all** counts complete takes against attempts. Each complete take contributes one observation, its largest absolute deviation from its own median offset. **Median** summarizes those observations. **P95** uses the nearest rank, rounding 95% of the sample count up to a whole position in ascending order. Below 20 observations it always equals **Worst**.
- **Peak** identifies the first pair with that worst value, numbered from 1 within the selected group in file order, followed by the marker number. **Median first attack** uses the same complete takes. Attack counts, longest gap and scheduler diagnostics include available measurements from partial takes. Missing measurements remain blank in CSV.
- Use the group selectors to keep editions, runtimes, workloads, injected delays and mode pairs separate. The order tables also split takes by sample rate. Unavailable takes have their own unknown-rate row. Keep the two files' conditions and number of repetitions matched.
- **Save all groups CSV** writes one row per mode, order and rate for every group loaded on A and B, including groups and orders hidden by filters. Loading the same file twice exports each group twice with different side labels. Open it on one side only for a single export. **Save comparison CSV** below the main tables still exports individual takes from the selected groups.

## Try the two Intel Mac examples

Save these files or use the copies in the portable ZIP. They contain test measurements from hosted Chromium at 44.1 kHz.

| Side | Saved file | Original evidence |
| --- | --- | --- |
| A | [Studio 2.1](../docs/Studio-2.1-timing.json) | [First sustained pair, Balanced first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49656825716/job/152944398357) |
| B | [Studio 2.2](../docs/Studio-2.2-timing.json) | [Fourth sustained pair, Live first](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49664904274/job/152973218982) |

1. In **MIDI → Timing**, expand **Compare saved timing**. Choose **Open A** and **Open B**. Review runs without requesting a MIDI port, starting audio or changing your song.
2. Read **Live**. A detected 17 of 20 attacks. B detected 20 of 20, but one attack was 80.59 ms late relative to its usual offset. A has no valid worst residual. The comparison leaves that difference blank.
3. Expand **Inspect every take**. A single large deviation can be lost in an average. In B, marker 16 accounts for the worst Live deviation. The two examples use different machines and run orders. Neither establishes what caused the earlier gap.
4. Choose **Save comparison CSV** to keep one row per take for the selected groups. **Clear comparison** discards both selections from this tab. Your original files stay unchanged.

## Compare two of your own runs

Keep the computer, power settings, audio route, browser or desktop runtime, workload and mode pair the same when testing a version change. For a browser versus desktop comparison, use the same Studio version and hardware. Keep the window visible. Test normal and busy conditions separately.

Stop playback and recording, disconnect MIDI and choose the workload and pair. Select **4 pairs** to play each order twice. Choose **Compare timing**, then **Save results**. Open this file as A. Repeat the check and choose **Use latest as B**, or load a second saved file. The latest buttons reference the last finished check in this tab. Save each run before leaving. A comparison does not persist after closing the tab.

Studio reads one `studio-timing/1` report, an array of pairs or a JSON Lines file, up to 2 MiB and 256 pairs per file. A group selector appears for files with multiple sources, workloads, injected delays or mode pairs. The original reports from Studio 1.5 and 1.6 use the reference workload. Missing fields in older results stay unknown. Imported reports are observations supplied by their author. Keep original JSON files as evidence.

## Interpret the table

| Measurement | Meaning |
| --- | --- |
| Complete | Takes with valid playback and reference counts divided by all attempts. Unavailable and incomplete takes remain in the denominator. |
| Attacks | Total onsets detected in the WAV against all expected attacks. Missing measurements are marked separately. A complete count can include a late attack. |
| Arm, start lead and first attack | Median setup time, deliberate scheduling lead and time of the first detected onset from the beginning of the WAV. A missing opening note can make the first detected onset much later. |
| Offset | Median of the per-take median differences from the offline reference. Only complete takes contribute. |
| Worst residual | Largest absolute distance from a take's own median offset across all complete takes. The details give the one-based marker and approximate signed deviation from the rounded timestamps. |
| Longest gap | Largest gap between scheduling callbacks. Look at late setups, late steps and restarts too. |
| Late setups, late steps and restarts | Counts across measured takes. Setup counts include the dense workload. A source can start late despite zero late steps. |

**B − A** compares times in milliseconds. A positive change in start lead means more time before the first scheduled note. A negative change in worst residual means a smaller observed timing error. Studio suppresses differences for incompatible workloads, mode pairs, injected delays, sample rates and incomplete comparisons. Compare equal trial counts and inspect outliers before drawing conclusions. Internal recordings exclude speaker latency and physical MIDI timing.

## Read a trace warning

The timing probe counts attacks directly in the recorded WAV. Separately it tries to match a detection to each scheduled marker within 60 ms, including the planned source delay and offline onset. The comparison keeps those two observations separate.

- **Missing attacks** means the recording has fewer detections than expected. Studio leaves the offset and residual unavailable.
- **Trace misaligned** means attack counts agree but every marker is unmatched. The difference between scheduled times, including source shifts, and ordered detections exceeds 60 ms in the same direction, with a spread of at most 4 ms. This is evidence of a possible time origin discrepancy. A genuine large delay is also possible.
- **Check marker alignment** covers other unmatched rows when counts agree. Inspect the original timestamps before diagnosing a gap.

Studio 2.3 records up to 512 clock changes during the silent timing probe. Each `continuity.frameChanges` entry stores the number of stereo frames already written and the audio worklet's reported frame for the next block. `firstFrame` anchors the start. When `jumps` exceeds the stored entries, the mapping is partial.

The optional `traceCheck.mappedGapMs` is the median scheduled time minus the observed onset expressed on that worklet clock. It uses the last frame change before or at each detected onset. It is available only with a complete frame map and full counts. The separate `dueMinusAttackMs` uses the unadjusted WAV times. The probe preserves all timestamps, original attack counts, marker matches and residuals. No offset correction is applied to playback or to the reported result.

Run `node --test workstation/test_timing_compare.cjs workstation/test_timing_order.cjs` for historical imports, order statistics, late and missing attacks, clock jumps and input limits. With Playwright Chromium installed, run `node workstation/test_timing_compare_ui.cjs studio.html` and `node workstation/test_timing_order_ui.cjs studio.html` to exercise both views locally.
