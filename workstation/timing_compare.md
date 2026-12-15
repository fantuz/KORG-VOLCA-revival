# Compare Studio timing across versions

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Run a silent comparison](benchmark.md) · [Intel Mac measurements](intel.md) · [Trace alignment investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/118)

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

Stop playback and recording, disconnect MIDI and choose the workload and pair. **3 pairs** alternates the first mode. Choose **Compare timing**, then **Save results**. Open this file as A. Repeat the check and choose **Use latest as B**, or load a second saved file. The latest buttons reference the last finished check in this tab. Save each run before leaving. A comparison does not persist after closing the tab.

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

Run `node --test workstation/test_timing_compare.cjs` for historical file imports, late and missing attacks, clock jumps and bounded input checks. With Playwright Chromium installed, run `node workstation/test_timing_compare_ui.cjs studio.html` for a local isolated browser check.
