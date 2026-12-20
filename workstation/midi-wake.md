# Bring MIDI back after sleep in Studio 2.14

When Studio detects sleep or an audio interruption, it stops playback, disconnects MIDI and turns off **Overdub**. If a cable was already out, a receiver may have missed a release message. Check for held notes on the instrument.

## Reconnect in this window

1. Save any [partial WAV](audio-recovery.md) and check the system output. Close the MIDI dialog and choose **Restore audio** if offered. Studio checks the new audio clock.
2. Stop playback and recording. Open **MIDI → Live MIDI**. If Studio remembers a route, choose **Refresh ports**. This requests the current MIDI list without SysEx. The browser may ask for permission. Refresh opens no input or output.
3. Check the list of missing or changed devices. An input and several outputs may return at different times. Wait for the list to update or refresh again if a driver missed a notification.
4. Choose **Review previous ports**. Verify the keyboard, each instrument, the physical cables, channels and clock direction. Only then choose **Apply routing**.
5. Start your set deliberately. In **Follow input clock**, send a fresh Start or Continue from the master. Enable Overdub separately if needed.

The shortcut belongs to the last successful route in the current window. After **Forget ports**, a deliberate disconnect, a change to the routing settings or a project switch, choose the devices manually. After closing Studio, enable Web MIDI again. Projects, exported MIDI and set lists contain no port identities.

## If the connection changes again

| What you see | What to do |
| --- | --- |
| Refresh is waiting | Choose **Cancel refresh** or close MIDI. A permission result from the abandoned request cannot replace the current list. |
| Review is unavailable | Restore audio first if needed, then refresh. Check the named missing input or numbered output. A different ID, name or manufacturer requires manual selection. |
| The review clears | A selected port was replaced or changed. Inspect all selections again, even when the replacement has the same name. |
| An instrument takes too long to open | Choose **Cancel opening**. If a driver answers later, Studio asks it to close unused ports. [Opening and cancellation](reconnect.md) describes the timeout and existing routes. |
| Another sleep or interruption occurs | Restore audio and refresh again. A previous review and any unfinished attempt expire. |

After a reviewed wake, Studio ignores packets whose browser timestamp predates application of the route. A port that reports its connection closed can disarm the route even when the cable still appears present. A browser can reuse identifiers, omit notifications or timestamp buffered packets after wake. A matching list cannot establish physical identity or prove that a device queue is empty.

## Reproduce the checks

Run from the checkout root. The browser tests require Playwright Chromium.

```sh
node --test workstation/test_multi.cjs workstation/test_ports.cjs workstation/test_perform.cjs desktop/test_power.cjs
node workstation/test_midi_wake_ui.cjs studio.html
node workstation/test_reconnect_ui.cjs studio.html
node workstation/test_audio_health_ui.cjs studio.html
```

The muted browser exercise simulates one input and two outputs. It tests a delayed permission result, different return times, replacement after review, interruptions while opening each direction, stale and fresh external transport, and an unexpected driver close. The desktop test delivers synthetic power events on three platform configurations. No physical sleep, USB driver, hardware receiver or audio interface was tested.
