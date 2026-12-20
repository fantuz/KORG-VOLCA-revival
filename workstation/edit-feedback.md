# Did the edit reach the next beat?

While Studio plays, look immediately below the grid after toggling a
step or [changing a chord or roll](queued-phrases.md). The new line
names the scene, part and step. It describes the last edit when you made
it. The message stays separate from playback and file warnings.

Start a slow local loop, turn off **Overdub** and choose **Live** in
**MIDI → Timing**. Tap an empty Bass step well ahead of the playhead,
then a different one as the playhead passes it. Try **Stage** to give
Studio a longer queue. You can also focus a grid cell and press Enter.
The feedback uses a polite, atomic status announcement. It leaves focus
on the control and does not speak on each beat.

| Message | What happened |
| --- | --- |
| **In pattern · on next read** | The score changed. Studio has no pending step to update yet. It can still play on this pass. |
| **Queued** | Studio prepared the local sound for an upcoming step it had already read. |
| **Queued for next loop** | The playhead reached this position and Studio has already prepared the updated sound for a later pass. |
| **Queued rest** | A pass condition leaves this occurrence silent. |
| **Removed pending hits** | Studio cancelled one or more future local attacks. Sounding notes can ring out. |
| **Next loop · too close to beat** | The upcoming step had at most 6 ms left for preparation. Another occurrence may already hold the edit. |
| **Next loop · step passed** | The current audio position has reached or passed that step. |
| **Next loop · queued step unchanged** | A prepared step was protected, for example by a MIDI route, Overdub, slide, tie, pending scene change or replaced score. |
| **In pattern · MIDI queue unchanged** | Turning off a step kept already transmitted notes and their local sounds together. |
| **In pattern · outside loop** or **step off** | The stored edit needs a longer lane or an active note to play. |

“Next loop” means the next eligible visit to that position in the lane.
The song can change scenes first. Linked Monotribes can pause a lane.
In short loops, several occurrences can be waiting. The earliest pending
occurrence determines the message even if a later one accepts the edit.
The [6 ms guard](late-additions.md) cannot guarantee audible timing.
Scheduling a voice does not override mute, solo, volume, audio buffering
or hardware routing. Pausing, stopping or moving through Undo and Redo
clears the message. No edit feedback is saved in the project.

## Review a busy passage

After the passage, pause or stop and open **Live edits** below the grid.
Studio keeps the **32 most recent** queue decisions for the open project,
newest first. You can leave this panel closed while you play. Studio adds
no history rows to the page until you open it.

1. Choose **Deferred only** to find steps that have passed, edits too
   close to the beat, protected steps, edits queued for the next loop and
   removals that left a MIDI queue unchanged. The filter applies to the same
   32 entries. Older edits eventually drop out, even with the filter on.
2. Read the edit number and the playhead position. For example, **#8 ·
   03.07** is the eighth edit, made at bar 3, step 7. **Lead-in** means
   no playback position was available yet. The scene, part and step that
   follow describe the **target**, which can be ahead of the playhead or
   in a shorter loop. Transport positions can repeat after a restart.
3. Check the action and the decision at the time of the edit. The list
   includes step toggles and the Pitch, Chord, Pass, Stutter, Depth,
   Accent and Roll controls. It leaves out stopped edits, pad recordings,
   fader moves and changes that never request live queue feedback.
4. Choose **Clear history** to empty the list and last message. This
   leaves the notes, Undo and Redo intact.

An entry records a decision once. It cannot confirm that a note sounded
or reached a MIDI device. Undo and Redo leave previous decisions in the
list. Opening another project or reloading Studio clears the history. It
stays out of autosave, project files and exports.

## Check it offline

Run from the repository root with Node, Playwright and Chromium.

```sh
node --test workstation/test_edit_feedback.cjs
node workstation/test_edit_feedback_ui.cjs studio.html
```

The [clock tests](test_edit_feedback.cjs) exercise the deadline, multiple
queued occurrences, exact beat boundaries, changing scenes, pass
conditions, linked phases and history eviction. The
[muted browser test](test_edit_feedback_ui.cjs) checks keyboard focus,
live-region attributes, the deferred filter, five screen widths, project
changes and actual pending voice counts. It uses a synthetic queue and
denies MIDI access. Spoken output and physical latency need separate tests.
