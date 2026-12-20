# Save an interrupted rehearsal in Studio 2.14

A transport can play every note in the right order while the audio clock falls behind. In **MIDI → Timing → One-minute rehearsal**, compare the elapsed time with the amount of audio rendered. Each completed group of four bars adds a clock reading. An unfinished block stays separate.

1. Stop recording and playback, switch off Overdub and disconnect MIDI. Select your usual system output. Start with the [Interactive buffer](output-check.md).
2. Choose **Live**, **23 parts** and **Run 60 s**. Keep Studio visible. The generated score is silent and independent of your song. The progress bar counts bars scheduled ahead. The live reading follows observed audio time and updates about once per second.
3. If the clock falls behind, note when it started. Repeat with **Probes only** on the same output. Test a full minute. A 100% reading over two seconds can miss a later slowdown.
4. After a cancellation, timeout or clock interruption choose **Block times** and **Save partial JSON**. The option appears once a clock sample exists. An interruption before the first sample produces no new file. Save before starting a fresh test or reloading.
5. Use **Open rehearsal JSON** to inspect either kind of file. The last full report remains available separately after a cancellation or when opening a partial file. Opening a complete report replaces the current view. Invalid files leave the current reports in place.

## What a partial file contains

`studio-clock-partial/1` records the reason, mode, load, requested buffer and planned number of blocks. Each observed block lists elapsed and audio milliseconds, the longest scheduler gap and whether the page stayed visible and focused. The final `tail` is a separate, possibly zero-length observation. If analysis failed after the last block, all clocks can be present and the tail is null. The times stop at the last sample. Hidden or unfocused observations are clues, not a diagnosis.

No attack count, audio recording, song data, port or hardware identifiers are in the file. A partial file cannot pass the [full rehearsal](long-rehearsal.md) checks. A 150-second capture limit and a separate ten-second check for a frozen clock bound the full rehearsal. Clock progress and note alignment say nothing about the physical delay between a key press and a speaker.

After a failed check, verify the output, close other busy tabs, [restore audio](audio-recovery.md) if needed and repeat in the foreground. After a sleep event [review MIDI](midi-wake.md) before arming external playback.
