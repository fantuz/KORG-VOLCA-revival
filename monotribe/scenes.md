# Launch scenes in MONOTRIBE Live

[Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Record a turn](overdub.md) · [Measure the clock](rehearsal.md) · [Exchange projects](studio.md)

## Try a change

1. Choose **Try Flux demo** and press **Play**. The chain reads **1 2 1**. Every slot plays a 32-step pattern. The small numbers identify slots and the larger P labels identify patterns.
2. Choose **Turn · 8 steps**, then tap **02 P2**. The filled button shows your cue. At the next safe eight-step boundary, pattern 2 starts at the beginning of its current window. Its button gets the playing outline. Both units now play together.
3. Tap **03 P1** to return to the linked pattern. After this slot comes **01 P1**, then **02 P2**. Launching **01 P1** goes straight to the first occurrence instead. This lets you repeat or skip a section without rewriting the order.
4. For a longer phrase, choose **Pattern · 32 steps**. The new slot starts at the next 32-step boundary on the running transport. If a turn launch moved a pattern off that grid, the next pattern boundary can arrive before all of its 32 steps have played.

The launch row appears when **Chain** is on and the order contains at least two slots. It works during playback. Tap a different slot to replace a cue, or choose **Cancel**. Once the display says **Launching**, audio and MIDI are committed. **Stop** cancels an unplayed launch and clears pending sends as usual.

The queued step number counts from the start of the transport, starting at 1. It keeps increasing across loops. A late tap moves to the following boundary. The scheduling margin is a quarter of a step plus 100 ms. This gives Web MIDI time to send a negative output offset without retracting messages or interrupting the clock.

## What stays in sync

- **Audio.** The player reuses the already checked chain buffer. Under the internal clock the next clip starts at a scheduled audio time. Under an external clock it waits for the incoming boundary pulse. A short release on the outgoing audio reduces clicks.
- **MIDI.** Output uses the same scene boundary. Held keys release and pitch bends return to center before the new clip's automation and notes. The running clock keeps its original timebase. A jump sends no extra Start, Stop, Continue or song-position command. External clock input still prevents clock output.
- **Recording.** If **Overdub** or **Record CC** is armed, a launch waits for that turn to finish. A new pass can start after the launch or after cancelling the cue. The pattern picker still selects the recording destination. Choose the desired pattern and unit before playback. Normal edits that stop playback still cancel a cue.
- **Transport.** MIDI Stop or clock loss drops pending choices. Continue resumes the last landed position in the order. MIDI Start or an absolute song-position message returns to the chain's original alignment. Pressing Stop locally resets the alignment.
- **Files.** Launches are temporary performance choices. They leave the selected pattern, underlying notes and saved chain order intact. Recorded edits still belong to their original pattern. To reproduce a launch order in a file, enter that order before exporting a chain or bringing it into Studio.

## Reproduce the checks

With Node and Playwright Chromium installed, use the following commands from the repository root.

```console
node --test monotribe/test_scenes.cjs
node monotribe/test_scenes_ui.cjs
node monotribe/test_scenes_ui.cjs --long
```

Append the published Live URL or a local HTML path to either browser command. The browser uses simulated MIDI ports and a muted Web Audio graph. It samples the backing after gain changes. An independent pitch check distinguishes both units of both patterns, while the visible slot distinguishes repeated occurrences. The four deterministic checks also cover 40–240 BPM, output offsets from −50 to +100 ms, worker revisions and a stalled scheduler.

### Extended 2.27 rehearsal

The 16 internal loops ran at 192 BPM. The 16 external loops cycled through 192, 156, 216 and 180 BPM. Both runs included a CC 11 recording on unit B, cue replacement, cancellation and launches onto repeated slots. The main thread performed 233 competing tasks of about 6 ms across the two passes.

| Clock | Turns | Wrong pitches or slots | Missed samples | MIDI attack error p95 / peak | Longest near-silence |
| --- | ---: | ---: | ---: | ---: | ---: |
| Internal | 64 | 0 | 0 | 5.071 / 5.452 ms | 0.042 ms |
| External | 64 | 0 | 0 | 8.847 / 10.111 ms | 0.042 ms |

The internal clock sent a single Start and Stop. Its interval error over 3,074 intervals was 0.340 ms at the 95th percentile and 0.627 ms at peak. The external run had zero clock echoes. The short browser run also checked Continue after a pending cue, clock loss, absolute locate and fresh Start. These are observations of one synthetic setup. Physical output, sound-card latency, MIDI wiring and device recovery remain unverified.
