# Adding a step close to the playhead

Studio 2.12 can play a new local note on the current pass even if it
has already read that step. Click an empty grid cell or turn on a step
in the editor. Studio places the attack at its position in the music.
Use a live pad if you want sound immediately.

## Try it

1. Disconnect Studio’s MIDI routes, turn overdub off and choose **Stage**
   under **MIDI → Timing**. Use a slow tempo such as 60 BPM.
2. Start a blank pattern and click an empty Bass step just before the
   playhead reaches it. At that tempo a sixteenth note lasts 250 ms,
   inside the 400 ms Stage scheduling window.
3. Switch off the cell before its attack to [cancel it](live-edits.md).
   Switch it back on with enough time left and Studio can put it back
   once. Short loops can have several occurrences waiting in the queue.

This works in **Live**, **Balanced** and **Stage**, including while
recording the local mix with **Record set**. Adding a cell keeps the
original step time and tempo map, and applies the lane’s current
instrument, locks, chord, offsets, roll, stutter and pass conditions.
Other parts, automation, metronome clicks and the transport keep their
existing schedules. A sustained note already sounding keeps its gate.

## When to allow another pass

Studio needs more than **6 ms** left on its audio clock when it starts
preparing a new batch of notes for an already queued step. A click can
take time to reach the grid and update the project. This margin cannot
guarantee a deadline. If the step is due or past, Studio stores the edit
and waits for its next eligible occurrence. This applies to the whole
step, including an offset chord or roll.

- **MIDI and overdub.** Extra insertions require local playback with
  overdub off both when Studio reads the step and when you edit it.
  A MIDI input, output or external clock route leaves already scheduled
  steps alone. Incoming notes and pad overdubs keep their existing paths.
- **Slides and ties.** An edit on a tied or sliding cell, or directly
  before one, waits for normal scheduling. This avoids changing an
  envelope that started on a previous step.
- **Scenes and loops.** Studio skips a queued step if a different scene
  is already scheduled after it, if the lane length or Monotribe link
  has changed, or if Undo has replaced the project since scheduling.
  Inactive cells beyond the lane length stay stored.
- **Other edits.** In 2.12, turning a cell on or off was the only way
  to update the existing local queue. Studio 2.13 also supports selected
  [Keys, Kick and Beats edits](queued-phrases.md) before the first attack.
  Whole-lane changes and undo still take effect as Studio reads later steps.

## Reproduce the checks

Run from the repository root with Node and, for the browser checks,
Playwright and Chromium installed.

```sh
node --test workstation/test_late_additions.cjs
node workstation/test_edit_latency_ui.cjs studio.html --queue
node workstation/test_edit_latency_ui.cjs studio.html --two-minutes
```

The [score tests](test_late_additions.cjs) use a controlled clock. The
[browser test](test_edit_latency_ui.cjs) uses a muted Chromium window,
blocks network requests and fails on any MIDI permission request.
The queue check schedules two Bass occurrences, a Keys chord, Monotribe
note and half step, Beats stutter and Kick roll. Turning the cells off
removes 13 pending voices. Turning them back on inserts 12 because the
Monotribe’s half step is cleared by switching the cell off. Repeating
the Bass toggle keeps the count unchanged. The same test checks that
note output, overdub and following MIDI clock suppress extra insertions.

The two-minute test repeats the [Studio 2.11 Live study](live-edits.md#two-uninterrupted-minutes-in-live)
with trusted pointer clicks, an independent audio recording and
four-second loops. A first-pass addition has `add: true` and a nonempty
`onsetMs`. The new `readBeforeClick` field tells whether Studio had
already visited that step when the click arrived. A nonempty `readyMs`
records how much time remained when voice setup finished. Both fields
describe the current pass. `clickToAttackMs` includes the full wait for
the next loop if the addition missed that pass.

Use the detected attacks to assess note presence. The worklet clock can
advance in blocks and the recording can have frame jumps. The test is
sparse and synthetic. It does not measure external MIDI, speakers or
the response of a physical instrument.
