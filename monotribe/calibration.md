# Calibrate MIDI input and output in MONOTRIBE Live

[Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Clock and automation](motion.md) · [Offline comparison tool](../recovery/monotribe_offset.md)

Open **MIDI notes & clock out**. Use **Input calibration** if a recorded gesture lands early or late on the grid. Use **Output calibration** if an external receiver plays early or late. A fixed correction cannot fix jitter, missing events or clock drift. The panel sends no test sequence. You can review a report without enabling MIDI or connecting any equipment.

## Measure input jitter

Expand **Input calibration → Measure input jitter**. Choose **Try example** first. No MIDI permission is needed. The example simulates a 120 BPM clock with slight variation and 32 straight notes about 4 ms late. The displayed **−4 ms** is an example. No setting changes.

To measure an existing source, choose **Enable note input** and select its port. The meter listens to this input, even if a different port controls playback under **MIDI sync**. Keep the transport on Internal if you want to inspect an external clock without following it. The meter sends no MIDI. Ordinary note monitoring and any armed recording still operate.

Choose a mode and press **Measure**.

| Mode | Send from the selected input | What the graph uses |
| --- | --- | --- |
| Clock pulses | A steady clock for eight beats. Start is optional. | 192 timing pulses at 24 per quarter note |
| Even notes | 32 programmed sixteenth notes on the selected A or B channel. Turn off swing and humanization. | Positive note-ons only |
| Notes against clock | Start or Continue followed by clock and one programmed note on each sixteenth, beginning on the first pulse. Both signals must arrive on this input. | 192 timing pulses. Note timing is compared separately with every sixth pulse. |

**Finish** ends early. Stop, Reset, another transport start or a 30-second timeout also end a capture. A partial passage can show spacing with at least two events. Changing the timing mode, input route or device discards the measurement. **Clear** cancels a pass or removes the result. No port is reopened automatically.

### Read the result

The bars run from oldest to newest. Above the line means a longer interval than the median. Check the vertical scale before comparing graphs. At 120 BPM, expect a pulse about every 20.83 ms and a sixteenth note every 125 ms.

| Reading | Interpretation |
| --- | --- |
| Jitter · p95 | The 95th percentile of absolute interval deviations from the median. A rare large outlier may appear only under **Largest deviation**. |
| Dispatch · p95 | Delay between a usable browser event timestamp and the note input callback. Compare this with spacing under the same load. Steady timestamps with slow dispatch suggest a delay after timestamping. |
| Short or long interval | Under half, or over one and a half times, the median. Nonpositive spans also count as short and suppress tempo estimation. Batching, missing events and intentional tempo changes can look similar. |
| Notes minus clock | Median signed note offset from the corresponding clock pulse. Positive means late. Drift compares the median of the last 16 offsets with the first 16. |

**Only a complete, stable Notes against clock test can suggest a relative trim.** Live reads raw timestamps before any input correction. It requires all 32 notes and 192 pulses, 40–240 BPM, no substituted timestamps, no short or long intervals and each note within half a sixteenth of its reference. For clock intervals and note offsets, median absolute deviation must be at most 1 ms, p95 deviation at most 2 ms and peak deviation at most 3 ms. Absolute drift must stay within 1.5 ms. A candidate reverses the median signed offset and rounds to whole milliseconds within the input range.

Verify the pattern really sends one note exactly on each grid line. A misplaced source note, intentional groove or serial message ordering can bias the result. The comparison cannot reveal a delay shared by notes and clock, measure one-way hardware latency or calibrate audio. Confirm a repeatable result with a second run. To try it, enter the suggested value manually as the entire input offset, then compare a recording against the grid. The raw meter should still show the original difference. For a one-way reference, use the [independent log comparison](#review-an-existing-measurement).

**Save summary** downloads a `monotribe-jitter/1` JSON file with aggregate statistics, sample counts, end condition and example flag. It excludes device names and IDs, channels, keys, raw timestamps and the graph. Live keeps this analysis outside the project and saved profiles. This file cannot be applied as a `monotribe-offset/1` calibration report.

## Set a manual offset

1. Choose **Enable note input** or **Enable note output**, then select a port. Numbers in parentheses distinguish duplicate names in the current list. Check the route each time you reconnect. Keep note input and output on separate devices to avoid echoes.
2. Set **Input offset** or **Output offset** in whole milliseconds. Start at zero. For a consistent 4 ms delay, try **−4 ms**. For events arriving 4 ms early, try **+4 ms**. The range is −50 to +100 ms in either direction.
3. Switch between connected ports as needed. Each retains its own correction until it disconnects, you close that MIDI direction or you reload the page. Live matches the current browser port object. A replacement with the same name or ID starts at zero. Two units sharing a port share that direction's offset.

### Input timing

The input offset changes **where MIDI events are stored**. Note monitoring stays immediate. The correction leaves pointer and keyboard gestures, incoming clock, outgoing MIDI and playback speed unchanged. The first eligible MIDI event in each take sets its offset for the rest of that pass. Changing it mid-take affects the next pass.

| Capture | Timing reference |
| --- | --- |
| **Record** | The first key or ribbon contact starts the eight-position window. Incoming note starts, bends and releases use their event timestamps at the selected recording speed. A positive trim can add a leading rest. |
| **Overdub** | MIDI events follow the current internal audio position or the latest external clock pulse and estimated tempo. Each pitch change and release receives the same trim as the attack. |
| **Record CC** | Enable **CC input**, choose the unit and controller, then record. The selected controller follows the same internal or external reference as Overdub. The last value at a tick wins. |

Live places corrected attacks and controller values within ticks 0–191. A release can reach tick 192. A gesture cannot move backwards past a point already written. A note held before the selected unit's turn can start at its boundary. No correction reopens a completed take.

Live uses the browser MIDI event timestamp to compensate for delayed dispatch. A missing timestamp, one at least 250 ms old or one more than 1 ms ahead of the page clock falls back to receipt time. Under external sync, a raw event can project at most one pulse ahead. The signed recording correction can extend farther within the take.

The grid resolution is **24 ticks per sixteenth**. At 120 BPM one tick lasts about 5.2 ms. Two nearby millisecond settings can land on the same tick. Use several notes across a passage when judging a correction.

### Output timing

The output offset shifts notes, pitch bends, recorded controllers and outgoing clock together. Changing it stops playback and clears queued output. Internal playback delays the initial audio start enough to schedule early events. External events that are already due send immediately. Stop and Panic cancel pending messages, including any delayed tail.

## Reuse a profile

Input and output profiles have separate lists. Enter an alias such as **Blue synth** and choose **Save profile** in the relevant panel. Later, select the port, choose the saved alias and press **Use profile**. Choosing a profile alone leaves the current value unchanged. To replace a saved value, select the profile, adjust the offset and press **Update profile**. **Delete** removes the saved entry and leaves the current correction in place.

Each saved profile contains the alias you type and one offset. Use a short, nonpersonal alias. Profiles are local to the browser and remain outside the project. Live does not store device IDs, detected device names, capture files or reports in them. Profiles never request permission, reconnect a device or turn on clock output. You can store up to 32 profiles per direction with aliases of up to 32 characters. If browser storage is unavailable, manual session offsets still work.

## Review an existing measurement

From the repository root, try the synthetic example first. Write the JSON as UTF-8 in a private working folder. The filenames below are examples.

```console
python -m recovery.monotribe_offset demo > demo-offset.json
```

Choose **Open report** and select the file. Its 16 invented note events arrive about 4 ms late. Live displays a **−4 ms** correction as a preview only. The demo cannot be applied.

For a measured correction, compare two existing [normalized MIDI byte logs](../recovery/midilog.md). The reference gives the desired message completion times. The observation must cover the same passage and measured route at **0 ms** compensation. Use at least eight different note attacks with matching releases spanning at least one second. Both streams need identical bytes in the selected direction.

Only supply `--same-timebase` when the timestamps use one clock, one origin and the same byte timestamp convention. Independently zeroing each recording removes the shift. A round trip includes both directions and cannot isolate either one. Applying the same round-trip result to both offsets would double the error.

```console
python -m recovery.monotribe_offset compare input-reference.csv input-observed.csv --observed-port IN --same-timebase > input-offset.json
python -m recovery.monotribe_offset compare output-reference.csv output-observed.csv --same-timebase > output-offset.json
```

The tool defaults both selections to `OUT`. For a reference labeled `IN`, add `--reference-port IN`. Input calibration requires an `IN` observation. Confirm it measures the one-way delay to the input timestamps used for capture. An external wire tap alone cannot establish browser delivery timing. Keep raw logs and reports private.

1. Select the matching port and open the JSON report in that direction's calibration panel. Live reads up to 16 KiB and displays the matched event count, median signed delay, 95th percentile of the absolute deviations and candidate offset.
2. Check the route and zero-offset baseline. A positive median means late arrival. The correction reverses that sign and rounds to the nearest millisecond, with halves away from zero.
3. Confirm the route, baseline and timebase, then choose **Apply**. This replaces the current offset. It does not add a second correction or update any saved profile.
4. Verify with another passage before saving. A successful correction should bring the median closer to zero without increasing variation. Treat a new result measured with compensation enabled as a residual, never as another zero-baseline profile.

Live checks the report format, event counts, [stability limits](../recovery/monotribe_offset.md#read-the-report), rejection reasons and sign calculation. Unstable or incomplete reports leave the active offset unchanged. The report cannot independently establish its source, physical route, capture duration or timebase. Review the original logs if uncertain. These tests use synthetic MIDI data. They establish no audio, analog SYNC, hardware timing or firmware recovery result.

## Reproduce the checks

With the simulator page built and Playwright Chromium available, run the following tests from the repository root. The browser suite uses fake ports in a temporary profile. Its optional final argument is the exact URL of the page to check.

```console
python -m unittest recovery.test_monotribe_offset
node --test monotribe/test_ports.cjs monotribe/test_clock.cjs
node --test monotribe/test_jitter.cjs
node monotribe/test_jitter_ui.cjs
node monotribe/test_calibration_ui.cjs
node monotribe/test_input_calibration_ui.cjs
```
