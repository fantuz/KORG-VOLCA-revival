# Overdub while the backing keeps playing

[Studio 2.34](../workstation/guide-2.34.md#midi-releases) adds a local replay option while following an external clock on outputs without cancellation. It applies to saved scene replay only. Keep it off to send MIDI as before. Every sustained MIDI note then depends on the page if no release is already queued.

Run `node monotribe/scene_receiver_ui.cjs docs/monotribe.html --guard` for four simulated interruptions at pulse 215 plus a local replay. Compare the independent worker timer, audio tail and received Note Off. The timer never sends MIDI. Use `--extended` for the cancellable control, the last pulse before a jump, normal replay and Stop. Use `--drain` to hold the final Note Off and Stop in the receiver for an extra 60 ms. Each must arrive exactly once. The test records messages already due at collection and allows up to 150 ms for those callbacks only. Clearing a due event remains a failure. These tests use synthetic signals and a software receiver.

[Studio 2.33](../workstation/guide-2.33.md#check-an-overdub) shows the last tempo, output offset and covered gaps after Stop. If a delayed poll spans a sixteenth, a positive output offset can keep the next attack and pulse safely in the future. This exception requires the original tempo, a continuous clock, cancellable output, no pending revision and sufficient queue coverage. It never extends the launch buffer. A waiting release on a non-cancellable incoming route can still last as long as the callback interruption.

[Studio 2.32 clock history](../workstation/guide-2.32.md#reading-the-outgoing-midi-clock) covers the 50 ms launch buffer on cancellable internal overdubs, ordinary 25 ms playback and the separate saved scene replay path.

## Record a turn

1. Open **Live demo**. Select the pattern and unit you want to change. With internal clock, press **Play** to listen first or arm directly from stopped playback.
2. For notes, press **Overdub**. When your unit’s eight positions arrive, drag the ribbon, hold Space on it, or play its selected MIDI input. Lift to keep the original phrase on uncovered ticks.
3. For a controller pass, select the controller in the automation panel and press **Record CC**. Move **Value** or send the selected MIDI controller with CC input enabled. A completed pass replaces that controller’s lane. An empty pass leaves it alone.
4. Watch the message below the instrument. After the turn finishes, the edit is in the project and the previous backing continues while the new one renders. You can start another take. The newest render includes both completed edits.
5. Use **Save project** to keep the result. **Undo** stops playback and restores the previous edit.

For external sync, select a MIDI clock input and arm before Start or Continue, or arm during playback. The recorder waits for the next eligible turn. Each unit gets its own turn in Link mode. MIDI clock loss discards an incomplete turn and stops playback. An already completed edit remains in the project.

## When the edit becomes audible

The simulator checks the edited pattern, reuses the other verified pattern traces and sends a snapshot to a temporary local Web Worker. The worker renders the same mono PCM as WAV export. The single-file page contains the worker code and works offline.

The playing loop continues until the result is ready. The replacement starts at the musical position predicted for the handoff, with 12 ms scheduling lead and an 8 ms linear crossfade on the Web Audio clock. There is no fixed promise that a newly recorded event will be ready for its very next occurrence. If that position passes before preparation finishes, listen for it on the following turn.

MIDI output keeps its clock and previously queued messages. New events enter at the next scheduling opportunity. Clock output stays blocked during external sync. When the incoming tempo settles, the simulator can prepare a fresh backing at that tempo while the old one follows at an adjusted playback rate.

**Stop**, Undo, project edits, clock loss and a newer take cancel obsolete work. A late worker reply cannot restart playback. If the browser blocks workers, preparation fails or a job exceeds 15 seconds, the previous backing continues. Stop and press Play to render the saved take locally. Initial playback, file export, the edited pattern’s trace check and the final audio buffer copy still use the main thread. Heavy pages, audio suspension and device delays can still affect live timing.

## Reproduce the stress check

Run from the repository root with the simulator’s Python dependencies, Node, Playwright and its Chromium browser available. The test defaults to the built page in `docs/monotribe.html`. A URL argument selects another build.

```console
node monotribe/test_overdub_ui.cjs
node monotribe/test_overdub_ui.cjs https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html
```

To check a local build without updating the published file, create the temporary page and pass its file URL.

```console
python -c "from pathlib import Path; from monotribe.page import page; p=Path('build/monotribe-overdub-test.html'); p.parent.mkdir(exist_ok=True); p.write_text(page(),encoding='utf-8'); print(p.resolve().as_uri())"
```

Muted Chromium runs a 512-step chain with eight distinct patterns. The test adds 350 ms of CPU work **inside the real render worker** and checks internal and external timing for both Flux and CC takes. It counts main-thread callbacks and synthetic MIDI clocks while the worker is busy. It checks the scheduled fades and samples the mixed backing with an analyser across an 80 ms window around each handoff. The sustained test phrase must contain audible signal and no run of near-zero samples lasting 1 ms or more. The ribbon monitor is excluded.

The test also exercises overlapping edits, stale replies, blocked workers, Undo and lost external clock. All MIDI ports are synthetic. The results describe browser scheduling and graph output on that run. They do not measure USB, DIN, converters, loudspeakers or a physical Monotribe.

## Port changes during a take

[Reconnect each route](../workstation/guide-2.35.md#reconnect-midi) after a loss. A pending output may still hold timed messages. MONOTRIBE Live asks it to clear when possible, stops the transport and leaves clock and controller output disarmed. A sender log can establish that a release was queued. A receiver trace is needed to establish delivery.
