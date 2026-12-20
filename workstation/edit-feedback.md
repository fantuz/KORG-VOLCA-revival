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
| **Queued for scene return** | Another scene intervened. Studio already prepared the updated local sound in the returning scene. |
| **Waiting for scene return** | The scheduler moved to another scene before the edit could be read. It may stay there until you launch the original scene. |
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
   close to the beat, protected steps, edits waiting across scene changes
   and removals that left a MIDI queue unchanged. The filter applies to the same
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

## Find the next read

**Deferred only** keeps the original decision visible. A second line on
each deferred row follows the next time Studio reads that scene, part and
lane step. For example, set a Keys lane to two steps and add a chord just
after step 1. **#8 · 01.01** and **Read 01.03 · 3 attacks** mean the edit
was made on the first step of bar 1. Studio found three notes on the
lane's next turn at song step 3. The read can appear *before* the playhead
arrives because Studio prepares sound in advance.

| Second line | How to interpret it |
| --- | --- |
| **Waiting for read** | The scheduler has yet to revisit the address. Another scene, a shorter lane or a linked Monotribe handoff can delay that visit indefinitely. |
| **Read 01.03 · 3 attacks** | The pattern produced three attacks, including individual notes in a chord or pulses in a roll. Muted parts still count. |
| **Read 01.03 · no attack** | The step was on but produced no new attack, for example when a pass condition skipped a drum. The first read remains visible even if a later pass plays. |
| **Read 01.03 · step off** | The cell was off when Studio read it. Earlier queued notes can still play. |
| **Read 01.03 · changed · 1 attack** | A step value differed from the edit, for example after a pad recording. The count describes what Studio actually read. It does not compare mixer settings, locks or adjacent notes. |
| **Edited again before read** | Another logged edit targeted this address first. Check its newer row. |
| **Stopped**, **Paused**, **Interrupted**, **Undo** or **Redo before read** | Tracking ended before the next visit. Starting again leaves that result intact. |

Studio also counts an accepted update to an already prepared local
step as a read. For instance, in a short loop the closest beat can miss
the deadline while a later queued repetition immediately accepts the
change. Protected occurrences stay untouched. The first accepted read
wins, even when it yields silence. A later cancellation, stop or timing
reset can still prevent playback.

**MIDI queue unchanged** refers to messages already queued. The read
describes only the pattern. Studio neither resends notes for review nor
checks audio output or MIDI delivery. Follow-up results update quietly,
without repeating the live announcement or moving keyboard focus.

Undo and Redo leave previous decisions in the list. Opening another
project or reloading Studio clears the history. It stays out of autosave,
project files and exports.

## Follow a step across scenes

Try a two-bar **AB** chain. Turn on Keys step 1 just after the playhead
passes it in scene A. Open **Live edits** and select **Deferred only**.

1. **Waiting for read · A → B** means the scheduler reached B. Even if
   Keys step 1 plays there, the edit belongs to A.
2. **Read 03.01 · 3 attacks · A → B → A** means Studio found the chord
   on the return to A, at bar 3, step 1. If the entire transition fits in
   the queue, you may see the completed read immediately.
3. To try a manual launch, turn off **Chain**. While A plays, queue B
   and quickly replace it with C. If C reaches the scheduler first, the
   row shows **A → C**. Launch A to revisit the original step.

The arrows show the sequence Studio prepared. Repeated visits to the
same scene share one letter. **…** marks earlier changes omitted from
a long route. **In B** means the scheduler was already in B when the
grid still showed your target in A. Preparing a scene can precede
playback, and stopping can still cancel its sound.

A short bar may end before a step that looked on time. When a new
scene interrupts that wait, the row joins **Deferred only**. Its
original **In pattern · on next read** message stays visible. Queueing
a scene alone never cancels the edit. A read on the original lane
before the scene change ends the wait normally.

### A/B rehearsal

The [A/B rehearsal tool](rehearsal.md) plays local snapshots on a
separate loop. Pause the main transport before opening it. **Paused
before read** remains final even if the rehearsal repeatedly plays
that step in the current version or pinned reference. Resume the main
transport and make another live edit to follow a new read.

## Check it offline

Run from the repository root with Node, Playwright and Chromium.

```sh
node --test workstation/test_edit_feedback.cjs
node workstation/test_edit_feedback_ui.cjs studio.html
```

The [clock tests](test_edit_feedback.cjs) exercise the deadline, multiple
queued occurrences, exact beat boundaries, changing scenes, pass
conditions, linked phases, scene changes, long routes, changed cells,
repeated edits and history eviction. The
[muted browser test](test_edit_feedback_ui.cjs) checks keyboard focus,
live-region attributes, the deferred filter, five screen widths, project
changes, short loops, queued chords, pending voice counts, chained
scene returns, replacement launches and an alternating A/B rehearsal.
It uses a synthetic queue and simulates the MIDI routing flag while
denying MIDI access. Spoken output, physical latency and hardware
delivery need separate tests.
