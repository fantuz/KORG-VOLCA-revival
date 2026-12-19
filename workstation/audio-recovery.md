# Returning after sleep or an audio interruption

If the audio interface disconnects or the computer wakes up, look for **Restore audio**. Studio stops transport, asks connected MIDI outputs to release notes, disconnects its MIDI routes and turns **Write** off. This happens only when Studio detects an interruption. An unplugged instrument may miss those messages. Check external gear and stop any remaining sound there.

1. If the banner offers a partial WAV, download it before starting another recording or closing the window. Save the project separately. The WAV contains only the complete audio blocks the recorder already delivered. The tail can be missing. If none arrived, Studio leaves your previous take alone.
2. Check the operating system’s output device and volume. Reconnect the interface if needed, then press **Restore audio**. Studio opens a fresh audio connection and checks that the clock advances. If the warning remains, check the device and retry.
3. Confirm position and tempo, reconnect the MIDI devices you intend to use and re-enable Write only when needed. **Play** or **Record set** starts the next pass. Restore never presses either for you.

This works in an open session. If the process was terminated or the page was discarded, use the [saved project and draft](../recovery/crash.md). An unsaved WAV does not survive process loss.

## Detection limits

The desktop wrapper reports power suspension and resume. In the browser Studio also listens for page freeze and page exit, observes the audio state, checks for a stopped audio clock for three seconds and treats a gap of five seconds between checks as a possible suspension. Background throttling or a large wall-clock jump can trigger that precaution. The first incoming MIDI packet and the transport also check for missed wake events. Studio discards stale triggers, releases tracked notes even if their planned end has passed, and rebuilds the metronome on the new context. A slowly advancing clock can remain playable. Use the [one-minute rehearsal](long-rehearsal.md) to inspect its speed. Output muted downstream of a running clock is invisible to this check.

The Chromium test uses simulated MIDI, freeze and timing signals, a real suspended and closed Web Audio context and an interrupted recording start. It checks the recovered file and verifies that no new notes are sent automatically. Hardware unplugging and physical sleep still need testing on each system.
