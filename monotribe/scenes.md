# Launch and record scenes in MONOTRIBE Live

[Studio 2.32 clock history](../workstation/guide-2.32.md#reading-the-outgoing-midi-clock) covers the 50 ms launch buffer on cancellable internal overdubs, ordinary 25 ms playback and the separate saved scene replay path.

[Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Record a turn](overdub.md) · [Measure the clock](rehearsal.md) · [Exchange projects](studio.md)

## Compare a take with the original order

[Open the 12-second example](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html#scenes) or choose **Try scene take** in Live. Save any existing project first. The example opens stopped. **Play** follows the saved 1 → 2 → 1 order. Stop, choose **Replay take** and open **Launch history**. The two units now follow four changes, then stop. A jump to either occurrence of pattern 1 sounds the same at first. What plays next depends on the slot you chose.

| Step | Slot | Pattern | Launch grid |
| ---: | ---: | ---: | --- |
| 9 | 02 | 2 | Turn |
| 25 | 01 | 1 | Turn |
| 33 | 03 | 1 | Pattern |
| 73 | 02 | 2 | Turn |

## Record a performance

1. Enable **Chain** with two or more slots. Stop the transport and choose **Record scenes**. With the internal clock, playback begins from the first step. With a MIDI clock selected, send **Start** followed by clock pulses. **Continue** cancels the arm because it could resume in the middle of a phrase.
2. Queue slots as you play. The counter advances only when the launch actually lands. You can replace or cancel a pending cue. If an overdub delayed the jump, the history shows the step where the jump occurred.
3. Press **Stop** or send MIDI Stop. The take includes the last step you reached, even if you stopped partway through it. A lost clock or disconnected input keeps the steps confirmed by incoming pulses. A pending jump that never reached its boundary is omitted. Recording stops automatically at 4,096 steps.
4. Choose **Save take** to download `Monotribe-scenes.json`. This contains the complete final Live set and a separate record of the jumps. **Save project**, ordinary chain exports and Studio exchange retain the original order. Keep the take file as well. One take stays in the open page until replaced or closed.
5. **Replay take** plays the recorded route once. Use the current internal clock or arm the replay and send MIDI Start. Manual launches are disabled during replay. **Play** remains available for the original order. If you have edited the set since recording, save those edits first, then use **Open** on the take file to hear its saved version.

The take preserves musical steps and slot choices. It uses the final patterns for every pass, including any completed Flux or controller overdubs. It omits the timing of edits, live tempo changes, the sound of monitored notes, MIDI device identifiers and physical audio. To preserve the exact evolving performance, keep an audio recording alongside the take.

## If the browser stalls during replay

Studio 2.31 opens the same `monotribe-scenes/1` files and uses the same buttons as 2.28 through 2.30.

**Internal clock.** On **Replay take**, Live can prepare 2.25 seconds of the known route ahead of playback. Audio changes slots at the scheduled time even if the display freezes. MIDI outputs with a queue that can be cleared also receive advance timestamps for notes, bends, controllers, clock and the final releases and Stop. The reserve moves with playback, so a long take does not need thousands of scheduled steps at startup. **Stop** clears future events and releases the keys due to be sounding, even when another appearance of the same key is already scheduled. At a natural end a positive MIDI offset can leave the transport active briefly while the last releases run.

The extended queue applies only to a saved route. Recording, ordinary playback and MIDI ports without a clear function retain a shorter MIDI window. A pause longer than the available lead can still interrupt the music. On return the internal player seeks the current slot and sounding gates, skipping missed attacks. If output clock has fallen behind, it resumes at a sixteenth with song position and Continue.

**Incoming clock.** Audio and MIDI wait for the actual scene launch pulse, even with negative output trim. If pulses stop, the audio renderer fades out at the earlier of the estimated take end or 250 ms after the last pulse. A late batch cannot restart a lost clock.

- **Cancellable output.** During a sustain, once all musical messages already sent are due, Live schedules emergency note-offs and pitch wheel resets 250 ms ahead. Each fresh pulse can cancel these emergency messages and renew the deadline. This leaves confirmed attacks and automation in place. The guard waits while future musical messages are queued. Positive trim or dense automation can shorten the time it is available.
- **Output without cancellation.** A scheduled release cannot move. One pulse before a recorded jump, once all preceding events have been scheduled, Live can queue the old slot's releases at the predicted boundary with the current output trim. A sudden slowdown can shorten the last sustain. A missing pulse still cannot start the next slot. If the clock disappears earlier in a sustain, the release needs the page to respond. If **Stop** cannot retract a future attack, Live schedules a matching release for an otherwise open note. You can still hear a short transient.
- **End of a take.** In a final sustain with no more attacks or jumps, the player first estimates the release within 250 ms of the end. Once all earlier events are due, a cancellable port can move a future release when measured tempo changes by at least 5% and the estimate shifts by at least 12 ms. A note that already ended stays silent.

Use a dedicated output for this replay. Clearing an output queue can also cancel future messages sent through that output by another part of the page.

| Beside Replay take | What it means |
| --- | --- |
| **MIDI release pending** | At least one scheduled note still needs a release time. A lost input clock during a frozen page can leave an external note sounding after local audio stops. |
| **MIDI release guarded** | The output has a renewable emergency note-off for the held notes. Check the actual instrument if the clock stops. |
| **MIDI release queued** | All scheduled notes have release times and at least one release is still in the future. The port has accepted the request. Hardware delivery is unconfirmed. |

The status follows the output queue, including upcoming notes. The display also pauses when the browser stalls. If clock loss interrupts a pending release, Live requests note-off when the page responds. Check any held notes, use **Panic** if needed, then arm **Replay take** again and send a fresh Start.

### File conventions

`monotribe-scenes/1` stores `set`, `clock` (internal or MIDI), `steps`, `end` and `launches`. File indices start at zero. The history displays steps and slots starting at one. Each jump stores the landed step `at`, destination `slot` and grid of 8 or 32. At a jump, start at source step `slot × 32`. Between jumps, advance one step at a time and wrap at the length of the saved order. For example, slot 03 at step 33 is stored as `{"at":32,"slot":2,"grid":32}`.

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
- **Files.** Launches during ordinary playback are temporary. **Record scenes** keeps them in a separate take. Neither action changes the selected pattern or saved order. Recorded edits still belong to their original pattern.

## Reproduce the checks

With Node and Playwright Chromium installed, use the following commands from the repository root.

```console
node --test monotribe/test_scenes.cjs monotribe/test_scene_take.cjs
node monotribe/test_scenes_ui.cjs
node monotribe/test_scenes_ui.cjs --long
node monotribe/test_scene_take_ui.cjs
node monotribe/test_scene_take_ui.cjs --long
node monotribe/test_scene_stalls_ui.cjs
node monotribe/scene_receiver_ui.cjs
node monotribe/scene_receiver_ui.cjs --long
node monotribe/scene_receiver_ui.cjs --extended
node monotribe/scene_delay_ui.cjs
```

Append the published Live URL or a local HTML path to a browser command. The browser uses simulated MIDI ports and a muted Web Audio graph. It samples the backing after gain changes. An independent pitch check distinguishes both units of both patterns, while the visible slot distinguishes repeated occurrences. The deterministic checks also cover 40–240 BPM, output offsets from −50 to +100 ms, worker revisions, the step limit and a stalled scheduler.

### Longer pauses and clock loss in 2.31

The **--extended** option repeats the partial turn experiment with a frozen page and a separate Worker acting as the MIDI receiver. These are observations from one local muted Chromium run on Windows. No physical MIDI interface was involved.

| Pause | Receiver or audio observation |
| --- | --- |
| 1,500 ms over two changes | 119 of 119 due messages processed during the pause |
| 2,000 ms over two changes | 160 of 160 processed |
| 2,000 ms across the end | 87 of 87 processed |
| Stop before a 2,000 ms pause | Two confirmed attacks and releases. No attacks after Stop. |
| Incoming 192 → 156 BPM, clock lost at pulse 239 | Guarded MIDI release received after 262.095 ms. Local audio stopped after 252.101 ms. |
| Same loss on a port without cancellation | The existing slot's release arrived after 17.795 ms, about one pulse. Local audio stopped after 251.089 ms. |
| Same port, loss earlier at pulse 215 | The page was blocked for 2,000 ms. The pending release arrived after 2,010.910 ms. Local audio stopped after 252.588 ms. |

All three internal replays finished on the target audio frame with eight note pairs, 366 clocks and one Start and Stop each. All three dropout trials played just the five confirmed notes. The launch at pulse 240 stayed silent. No trial missed audio frames or echoed clock. The timing of the Worker is a separate measurement from the timestamp requested by Live.

The [offline checks](test_scene_take.cjs) also freeze the scheduler for exactly 2.25 seconds, then test two longer pauses where advance scheduling runs out. A later resume skips missed jumps and rejoins the current slot. The immediate stop tests cover repeated pitches, bends and delayed attacks on an output without cancellation.

### A 1.2 second pause in 2.30

The [receiver rehearsal](scene_receiver_ui.cjs) uses a 61-step take that ends partway through a turn. A separate Worker consumes simulated MIDI while the page stalls. The longer test uses overlapping delayed copies of the muted audio monitor to sample more than one analyser window. This keeps the audio measurement independent of UI updates. No MIDI device or speaker is required.

| Test | What to check |
| --- | --- |
| Pause before two internal launches | Both changes land. The receiver hears all eight note pairs, 366 clocks and one Start and Stop. Check the requested and processed message counts inside the pause. |
| Pause before the ending | The last release is queued before the pause. Audio ends on the recorded step. The receiver ends with an empty queue. |
| Stop before a pause | Only the first two notes play. No future slot sounds during the pause or afterwards. |
| Incoming 192 → 156 BPM, pause one pulse before launch | Only five notes play. Local audio fades after about 250 ms. In 2.30 the MIDI release waited for the browser. In 2.31 check for a guarded release in the Worker. No output clock is echoed. |

Worker delays reflect software scheduling. A message due very close to a pause boundary can land on either side. The rehearsal reports raw counts and checks individual delivery within the pause for deadlines at least 40 ms from both edges. The offline tests also check the final sustain at slower and faster tempos, negative and positive trim, and a 2.83-second gap that exhausts the reserve.

### Replaying through a blocked browser in 2.29

The [stall test](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/monotribe/test_scene_stalls_ui.cjs) uses a 64-step take at 192 BPM. It blocks the browser thread before the launch at pulse 240 or before the end at pulse 384. The test samples the muted audio after all fades and the clock-loss gate, checks the pitch at each turn midpoint and records requested MIDI timestamps. The [delay probe](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/monotribe/scene_delay_ui.cjs) reproduces the four internal cases from [2.28](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/results-2.28.md#what-happens-during-a-longer-pause).

| One local Chromium pass | Applied pause | Audio launch error | MIDI launch error | Audio end error | MIDI release error |
| --- | ---: | ---: | ---: | ---: | ---: |
| Internal, six pulses before launch | 250 ms | 0 ms | −3.318 ms | 0 ms | +2.963 ms |
| Internal, twelve pulses before launch | 500 ms | 0 ms | −0.297 ms | 0 ms | −2.074 ms |
| Internal, twelve pulses before end | 500 ms | 0 ms | −3.156 ms | 0 ms | −3.392 ms |
| Incoming, twelve pulses before end | 500 ms | +4.800 ms | +4.054 ms | +10.542 ms | +10.929 ms |

Each run produced the expected eight attacks and eight releases. All midpoint pitches matched and the sampler lost no frames. The internal runs each sent 384 clocks, one Start and one Stop. The incoming run echoed no clock. In a fifth test a 500 ms pause twelve pulses before an incoming launch triggered clock loss. Only the five confirmed attacks played. Local audio ended 254.95 ms after the last simulated pulse. MIDI release followed at 506.283 ms when the page resumed. These software measurements do not establish physical MIDI or speaker timing.

### Recording and replay in 2.28

Each extended pass exercises 32 eight-step turns. The internal clock runs at 192 BPM. Incoming clock cycles through 192, 156, 216 and 180 BPM. Both recordings include a unit B controller overdub that delays the first launch, a cancelled cue, a replacement and repeated occurrences of pattern 1. The test saves the take, checks that the original order remains unchanged and compares the actual slots, pitch and outgoing MIDI on replay. It also reopens an interrupted performance from disk.

The first local run overlapped other test suites. Recording passed, then **internal replay failed**. The audio sampler missed 77,056 frames. The last three slot checks saw a stopped display, and the simulated output logged only 29 of the 32 expected attacks. The missing samples prevent conclusions about the sound of the final turns. The test stopped before the external passes. This remains a scheduling risk under heavy load.

The same test repeated without the competing suites. Its own 230 main-thread tasks of about 6 ms each remained enabled. All 128 turns passed on that run. No clock was echoed. Every pass had zero wrong pitches, zero missing samples and a longest near-silence of 0.042 ms.

| Clock | Pass | Turns | Saved launches | MIDI attack error p95 / peak |
| --- | --- | ---: | ---: | ---: |
| Internal | Record | 32 | 16 | 5.762 / 6.267 ms |
| Internal | Replay | 32 | 16 | 4.700 / 5.464 ms |
| Incoming | Record | 32 | 15 | 16.421 / 18.552 ms |
| Incoming | Replay | 32 | 15 | 18.124 / 18.452 ms |

The internal recording reached step 257 and landed the final cue. The incoming run stopped on the last pulse of step 256 before that boundary, so the cue was excluded. Additional checks stopped incoming clock just before and disconnected it just after a launch. Both saved only the confirmed steps. The figures describe a muted browser and virtual ports. Physical latency and device playback remain unverified.

### Extended 2.27 rehearsal

The 16 internal loops ran at 192 BPM. The 16 external loops cycled through 192, 156, 216 and 180 BPM. Both runs included a CC 11 recording on unit B, cue replacement, cancellation and launches onto repeated slots. The main thread performed 233 competing tasks of about 6 ms across the two passes.

| Clock | Turns | Wrong pitches or slots | Missed samples | MIDI attack error p95 / peak | Longest near-silence |
| --- | ---: | ---: | ---: | ---: | ---: |
| Internal | 64 | 0 | 0 | 5.071 / 5.452 ms | 0.042 ms |
| External | 64 | 0 | 0 | 8.847 / 10.111 ms | 0.042 ms |

The internal clock sent a single Start and Stop. Its interval error over 3,074 intervals was 0.340 ms at the 95th percentile and 0.627 ms at peak. The external run had zero clock echoes. The short browser run also checked Continue after a pending cue, clock loss, absolute locate and fresh Start. These are observations of one synthetic setup. Physical output, sound-card latency, MIDI wiring and device recovery remain unverified.
