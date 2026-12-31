# Studio 2.39 · Rehearse the whole show

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Complete downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.36.0)

## Try the set list

1. Stop playback and finish recording. Open **Set lists**. Save an existing list first. Choose **Try Evening set**, open a set file or add songs with **Add current**.
2. Expand **Rehearse the whole show**. The order in the list determines playback. Filters only affect what you see. Select **Two passes** to hear the transition back to the first song.
3. Leave **Listen to the mix** off for a silent check. To monitor, start at low volume. **Start rehearsal** plays a copy of each song with its meter, tempo map, scene chain and automation. Controller messages go to a local counter. No MIDI device is opened by this rehearsal.
4. Use **Pause** and **Resume** to keep your place. **Stop**, closing the dialog or a page freeze cancels the rehearsal. Keep Studio in the foreground. If the system interrupts audio, check the output before resuming.
5. After the last song, choose **Save report**. Save the **set** separately if you want the music. Rehearsal leaves the draft alone. The report contains positions, scene letters, counts and timing, with titles, artist, notes, pitches and controller values omitted. Treat the timing and order as private if needed.

## Read the report

| Field | What it tells you |
| --- | --- |
| Bar markers | One pulse per bar on a separate audio input. The expected order includes repeated letters. Song boundaries are separate from scene changes inside a song. |
| Intended and actual times | Times since the first scheduled downbeat on the audio clock. A pause can increase wall time while that clock stands still. |
| Timing resets and shift | If an unscheduled step is already in the past, move the remaining timeline forward and count the reset. A reset can coexist with a perfect marker order. |
| Marker error | Frames between a scheduled pulse and the worklet observation. Marker precision does not measure speaker latency. Check the mix signal, late voices and shifts too. |
| Longest gap | Longest measured interval between active scheduling callbacks, excluding deliberate suspension. |
| CC messages | Scheduled controller events counted locally. The automated study makes six temporary edits. Ordinary rehearsal adds none. |

Use a modern desktop browser with AudioWorklet on HTTPS or the extracted local file. Chromium is the reference for this check. A silent song can have correct markers and no mix signal. The set-list player has its own audio context. Check actual live routing and monitoring separately.

## Reconnect MONOTRIBE

After a cable loss, inspect the receiver for held notes and clear them there if necessary. Select the output again, check clock and CC choices, then restart explicitly. The last eight route events are kept in this session. If the original port ID still has an outstanding release deadline and the queue could not be cleared, wait for the displayed time and press Play again, or send Start or Continue from the clock source.

This protects against a queued release cutting off a fresh note on that same port. A new port ID, new page, a driver dropping events or a receiver holding a key can defeat software assumptions. Cancellation requests and the queue history cannot confirm physical delivery. [Inspect the last incoming clock pulse](guide-2.38.md#incoming-clock-loss) before retrying.

## Keep a recoverable set

**Save set** stores editable songs. Artist and project notes are optional. Keep a second private copy and [rehearse a selective restore](guide-2.38.md#seven-instruments) for each instrument’s records. A set file alone is insufficient to reconstruct a rig. The recovery checks use copies and synthetic records. They do not update firmware.

If a Windows upgrade reports a sharing conflict, preserve the original error, project, profile and backup. Close the application and any known reader before a fresh check. A file can become busy again immediately after a clear observation. The validation exercise deliberately recreates this on a disposable installation. It never retries a refused upgrade automatically.

Both Mac builds are on hold. The Windows and Linux validation packages are unsigned. The most recent complete download set remains 2.36.
