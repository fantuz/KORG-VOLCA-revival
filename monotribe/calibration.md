# Calibrate a MONOTRIBE Live MIDI output

[Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Clock and automation](motion.md) · [Offline comparison tool](../recovery/monotribe_offset.md)

Open **MIDI notes & clock out → Output calibration**. A fixed correction can help when an output consistently arrives early or late. It cannot fix jitter, missing events or clock drift. The panel sends no test sequence. You can review a report without enabling MIDI or connecting any equipment.

## Set a manual offset

1. Choose **Enable note output**, then select the destination. If several outputs share one name, the numbers in parentheses distinguish them in the current list. Check your routing each time you reconnect.
2. Set **Output offset** in whole milliseconds. Start at zero. If a receiver is consistently 4 ms late, try **−4 ms**. If it is 4 ms early, try **+4 ms**. The range is −50 to +100 ms. Changing the value stops playback and clears queued output.
3. Switch between connected outputs as needed. Each retains its own correction until it disconnects, you close MIDI output or you reload the page. Live matches the current browser port object. A replacement with the same name or ID starts at zero.

The correction applies to the selected **MIDI output**, including all its channels, pitch bends, recorded controllers and outgoing clock. If two units share the same port, they share this setting. Internal playback delays the initial audio start enough to schedule early events. External events that are already due send immediately. Stop and Panic cancel pending messages, including any delayed tail.

## Reuse a profile

Enter an alias such as **Blue synth** and choose **Save profile**. Later, select the output, choose the saved alias and press **Use profile**. Choosing a profile alone leaves the current value unchanged. To replace a saved value, select the profile, adjust the offset and press **Update profile**. **Delete** removes the saved entry and leaves the current correction in place.

Only an explicit save writes to browser storage. Each profile contains the alias you type and one offset. Use a short, nonpersonal alias. Saved profiles are local to the browser and are outside the project. Live does not store device IDs, detected device names, capture files or reports in them. Profiles never request permission, reconnect a device or turn on clock output. You can store up to 32 profiles with aliases of up to 32 characters. If browser storage is unavailable, manual session offsets still work.

## Review an existing measurement

From the repository root, try the synthetic example first. Write the JSON as UTF-8 in a private working folder. The filenames below are examples.

```console
python -m recovery.monotribe_offset demo > demo-offset.json
```

Choose **Open report** and select the file. Its 16 invented note events arrive about 4 ms late. Live displays a **−4 ms** correction as a preview only. The demo cannot be applied.

For a measured correction, compare two existing [normalized MIDI byte logs](../recovery/midilog.md). The reference gives the desired message completion times. The observation must cover the same passage and output route at **0 ms** compensation. Use at least eight different note attacks with matching releases spanning at least one second. Both streams need identical bytes in the selected direction.

Only supply `--same-timebase` when the timestamps use one clock, one origin and the same byte timestamp convention. Independently zeroing each recording removes the shift. A round trip includes both directions and cannot isolate output latency.

```console
python -m recovery.monotribe_offset compare reference.csv observed.csv --same-timebase > offset.json
```

Both directions default to `OUT`. For a capture labeled `IN`, add `--reference-port IN` or `--observed-port IN` as appropriate. Keep raw logs and reports private.

1. Choose the matching output and open the JSON report. Live reads up to 16 KiB and displays the matched event count, median signed delay, 95th percentile of the absolute deviations and candidate offset.
2. Check the route and zero-offset baseline. A positive median means late arrival. The correction reverses that sign and rounds to the nearest millisecond, with halves away from zero.
3. Confirm the route, baseline and timebase, then choose **Apply**. This replaces the current offset. It does not add a second correction or update any saved profile.
4. Verify with another passage before saving. A successful correction should bring the median closer to zero without increasing variation. Treat a new result measured with compensation enabled as a residual, never as another zero-baseline profile.

Live checks the report format, event counts, [stability limits](../recovery/monotribe_offset.md#read-the-report), rejection reasons and sign calculation. Unstable or incomplete reports leave the active offset unchanged. The report cannot independently establish its source, physical route, capture duration or timebase. Review the original logs if uncertain. These tests use synthetic MIDI data. They establish no audio, analog SYNC, hardware timing or firmware recovery result.

## Reproduce the checks

With the simulator page built and Playwright Chromium available, run the following tests from the repository root. The browser suite uses fake ports in a temporary profile. Its optional final argument is the exact URL of the page to check.

```console
python -m unittest recovery.test_monotribe_offset
node --test monotribe/test_ports.cjs monotribe/test_clock.cjs
node monotribe/test_calibration_ui.cjs
```
