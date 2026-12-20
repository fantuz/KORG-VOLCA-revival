# Bring MIDI back after sleep in Studio 2.15

When Studio detects sleep or an audio interruption, it stops playback, disconnects MIDI and turns off **Overdub**. **Port list expired** means Studio discarded the device list. If a cable was already out, a receiver may have missed a release message. Check for held notes on the instrument.

## Reconnect in this window

1. Save any [partial WAV](audio-recovery.md) and check the system output. Close the MIDI dialog and choose **Restore audio** if offered. Studio checks the new audio clock.
2. Stop playback and recording. Open **MIDI → Live MIDI**. If Studio remembers a route, choose **Refresh ports**. Otherwise choose **Enable Web MIDI**. Both request the current list without SysEx. The browser may ask for permission. Neither opens an input or output.
3. Check the list of missing or changed devices. An input and several outputs may return at different times. Wait for the list to update or refresh again if a driver missed a notification.
4. Choose **Review previous ports** if available or select each port manually. Verify the keyboard, each instrument, the physical cables, channels and clock direction. Only then choose **Apply routing**.
5. Start your set deliberately. In **Follow input clock**, send a fresh Start or Continue from the master. Enable Overdub separately if needed.

The shortcut belongs to the last successful route in the current window. **Forget ports**, a deliberate disconnect, routing edits and switching projects clear the shortcut. If the list expired and you clear the shortcut before refreshing, choose **Enable Web MIDI** to request a fresh list. Projects, exported MIDI and set lists contain no port identities.

## Changing who leads the clock

**Last route** shows the previous clock direction and any output numbers that carried clock. After each interruption, check the actual master and every cable against that reminder.

| Intended clock | Before applying | Once connected |
| --- | --- | --- |
| External master | Choose the new input and **Follow input clock**. Clear **Clock** on all extra outputs. | Send Start or Continue from the master. Incoming clock pulses alone leave playback stopped. |
| Studio leads | Choose **Send clock to output 1** for the primary destination. Check **Clock** only on additional outputs that should follow. | Start playback in Studio. Input transport cannot start the set. |
| Local playback | Choose **Internal clock** and clear **Clock** on each extra output. | Press Play in Studio. Notes may still go to the selected outputs. |

To send clock only to an additional output, use **Internal clock** and check **Clock** on that row. The reminder will list that output. Keep clock return paths disconnected.

## If the connection changes again

| What you see | What to do |
| --- | --- |
| Refresh is waiting | Choose **Cancel refresh** or close MIDI. A permission result from the abandoned request cannot replace the current list. |
| Review is unavailable | Restore audio first if needed, then refresh. Check the named missing input or numbered output. A different ID, name or manufacturer requires manual selection. |
| The review clears | A selected port was replaced or changed. Inspect all selections again, even when the replacement has the same name. |
| An instrument takes too long to open | Choose **Cancel opening**. If a driver answers later, Studio asks it to close unused ports. [Opening and cancellation](reconnect.md) describes the timeout and existing routes. |
| Another sleep or interruption occurs | Restore audio if offered and request the list again. Reviews, pending opens and the isolated-cable confirmation expire, even if the driver reuses the same port objects. |

After the first interruption in a window, each new input rejects packets with a missing or invalid timestamp or one earlier than that connection. This includes manual reconfiguration. In **MIDI → Timing**, the **ignored after wake** count is part of the ignored total and appears only when nonzero. **Reset counters** clears it. A driver can re-stamp queued packets or omit notifications. The count cannot prove an empty queue.

A changed or closed port can disarm the route. Studio checks each output before sending, including during emergency releases. It skips an output that has closed or been replaced and still attempts to release notes and stop clock on surviving outputs. If an instrument holds a note, use its own stop or panic control.

## Reproduce the checks

Run from the checkout root. The browser tests require Playwright Chromium.

```sh
node --test workstation/test_multi.cjs workstation/test_ports.cjs workstation/test_perform.cjs desktop/test_power.cjs
node workstation/test_midi_wake_ui.cjs studio.html
node workstation/test_reconnect_ui.cjs studio.html
node workstation/test_audio_health_ui.cjs studio.html
```

The muted browser exercise changes keyboards and output pairs across **Follow → Send → Internal → Follow**. It checks that each clock destination gets one Start and one Stop, old packets stay out, and the project remains unchanged. It also simulates delayed permission, staggered device returns, replacement after review, interruption during opens, an unexpected close and a resume before audio setup. The desktop test repeats synthetic sleep and resume events on three platform configurations. No physical sleep, USB driver, hardware receiver or audio interface was tested.
