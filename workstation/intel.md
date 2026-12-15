# Intel Mac timing and missing attacks

**Studio 2.2 · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Sustained workload](load.md) · [Intel investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/110) · [Repeated stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/57)**

## Check a live setup

1. Stop playback and recording, disconnect MIDI and open **MIDI → Timing**. Choose **Sustained · 4 bars**, Balanced and Live, then **3 pairs**. Keep the window visible and select **Compare timing**. The probe is silent.
2. Choose **Save results**. Repeat in the desktop preview on the same machine, power setting and audio output. Compare matching sample rates. Keep busy and idle runs separate. Repeat with Stage for a prepared set.
3. Count all attempts, including incomplete takes. Look for **20/20 attacks**, then check the first attack, the worst deviation, late voices and restarts. A complete take can still sound late. Start with Balanced for live edits if Live misses an attack.

These checks measure the post-master recording inside Studio. A MIDI loopback and an external audio capture are separate tests for the connected rig.

## What changed

In the [2.1 Intel Mac job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49656825716/job/152944398357), Chromium Live recorded 17 of 20 attacks at 44.1 kHz. The first voice finished setup 57.270 ms late. The 512.9 ms wake gap still left 181.795 ms before step 30. Matching the recording against the offline reference plus the expected 24 ms start lead suggests gaps at markers 1, 3 and 10. That job lacks the per-marker evidence needed to identify the cause.

A short gate can expire while the renderer builds other voices. Studio now starts an overdue voice and its envelope together at the current audio time. If building a synthesized voice itself overruns its deadline by more than 6 ms, Studio retries once before connecting or starting any source. Samples already started by the player are never retriggered. Another long stall can still lose the attack.

The scheduler keeps the original deadlines for measuring lateness. Subsequent beats, MIDI timestamps, the 24/35/100 ms Live/Balanced/Stage cold leads, the edit windows and the [repeated-gap policy](load.md) are unchanged. Stop still cancels queued voices.

## Read a saved comparison

The existing `studio-timing/1` JSON includes a `markerTrace` in performance order for each mode. Marker 1 is the first row. Times are in milliseconds.

| Field | Interpretation |
| --- | --- |
| `step`, `wakeMs` | One-based step and gap since the previous scheduling callback. The first wake has no gap. |
| `stepMs`, `entryMs`, `readyMs` | Margin at the start of the step, before the marker build and after it. Negative values mean late. The step margin precedes any transport restart. |
| `dueMs`, `shiftMs` | Requested onset relative to the first recorded frame and the extra delay applied to that voice. |
| `peak`, `attackMs` | Maximum absolute stereo sample in the first 60 ms from the scheduled source start, and the detected attack time from the beginning of the WAV. The detector uses a 0.002 threshold and at least 100 ms of preceding quiet between attacks. |

`unmatchedMarkers` lists rows with no unused detection within 60 ms of their scheduled start plus the offline onset delay. This diagnostic can miss a very late hit. It never fills gaps or adjusts the measured residual. If the counts differ, the report omits the median offset and worst residual.

Check `continuity.frames` against `wavFrames` to verify transfer from the recorder to the WAV. A mismatch makes the take incomplete. `emptyFrames` counts frames written as silence when there were no input channels. `firstFrame` anchors the recording to the worklet clock. `jumps`, `jumpFrames` and `driftFrames` report unexpected clock advances or repeats, their summed absolute size and their signed total. A clock jump alone cannot establish missing audio. In a complete local Live take we saw 22 jumps, zero net drift and all 365,312 transferred frames.

## Reproduce a late short note

The [fault test](test_attack_ui.cjs) holds just the first, third and tenth marker calls until at least 72 ms past their deadlines. Both graphs still schedule 688 voices on 56 steps. The audio clock, offline reference and detector keep running. Run these commands from the repository root with Playwright and Chromium available. Use a local copy of the [2.1 baseline](https://github.com/fantuz/KORG-VOLCA-revival/blob/b4b9d5f2309e666de18a1f0fb6b610a5e454f4c9/studio.html) for the first command.

```sh
node workstation/test_attack_ui.cjs build/studio-2.1.html --observe
node workstation/test_attack_ui.cjs studio.html
node workstation/test_benchmark.cjs studio.html --browser=chromium --sustained --runs=2 --observe
```

Keep injected failures separate from normal measurements. The following local results used Windows x64, Chromium 151.0.7922.34, 48 kHz, the baseline above and the same page with only the audio and diagnostic changes applied.

| Injected delays, Live first | Attacks | First detection | Late voice setups | Worst residual |
| --- | ---: | ---: | ---: | ---: |
| Baseline Live | 17/20 | 317.896 ms | 3 | Incomplete |
| Updated Live | 20/20 | 105.063 ms | 3 | 75.737 ms |
| Baseline Balanced | 17/20 | 328.938 ms | 3 | Incomplete |
| Updated Balanced | 20/20 | 116.063 ms | 3 | 75.402 ms |

Without injected delays, two alternating pairs per build each captured 20/20 in both modes. Both builds had a worst residual of 0.289 ms in Live and 0.291 ms in Balanced. First detections were 30.750–30.771 ms in Live and 41.438 ms in Balanced. This small controlled comparison shows that a recovered note remains visible as late. Intel Mac reliability still needs repeated measurements on that platform.
