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

## Measure the previous read

Look under the queue decision for **Last read**. Studio takes a snapshot
of the audio clock when you edit. The times stay fixed while playback
continues. For example, **Last read 04.15 · 58.6 ms before edit · 14.7 ms
to that step** means Studio had already read bar 4, step 15. You edited it
58.6 ms later, with 14.7 ms remaining before its scheduled start.

- **Past that step** means its scheduled time had already elapsed.
  A zero interval can mean two operations shared the same clock reading.
  Values are rounded to a tenth of a millisecond. Actual audio clock
  resolution depends on the browser and device.
- Only a read of the same scene, part and lane step counts. An accepted
  local queue update also counts for the next edit. In short loops, the
  last read can be a later repetition than the earliest pending attack
  that determined the queue decision.
- **No prior read recorded** means Studio has no matching read since the
  start of this playback or the last history reset. Pause, Stop,
  interruption, Undo and Redo reset the clock measurements for future
  edits. Previous entries keep their measurements.

Studio checks local single-step changes against the **6 ms guard** before
copying the entire score for Undo. It keeps a copy of the old cell so that
Undo restores the whole previous score. The guard still uses the actual
time left at the queue check. A click with more than 6 ms to spare can
still miss if other work intervenes.

## Find the next read

**Deferred only** keeps the original decision visible. A follow-up on
each deferred row follows the next time Studio reads that scene, part and
lane step. For example, set a Keys lane to two steps and add a chord just
after step 1. **#8 · 01.01** and **Read 01.03 · 3 attacks** mean the edit
was made on the first step of bar 1. Studio found three notes on the
lane's next turn at song step 3. The read can appear *before* the playhead
arrives because Studio prepares sound in advance.

| Follow-up | How to interpret it |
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

## Replacing a scene near the downbeat

A scene choice applies to the **next unscheduled bar**. In Studio 2.19, look below the scene buttons while playing. **Next launch · Bar 02** tells you the earliest bar still open to a new choice. The transport at the top follows the playhead. The two bar numbers can differ by more than one with short measures.

1. Choose B during A. **Scene B · Bar 02 · Queued** means you can still replace B. Choose C now to see **Scene C · Bar 02 · Queued · Replaced B**.
2. If **Scheduled** appears first, Studio has already read that downbeat. Even with bar 1 still playing, choosing C can now show **Scene C · Bar 03 · Queued · B already scheduled for bar 02**.
3. **Reached** means the transport display reached the requested bar. The solid scene button follows that display. A dashed border marks the outstanding choice. Check the actual output separately.

Studio checks the scheduler again on each selection, including incoming Program Changes when scene selection is enabled. A click can cross the deadline between screen updates. Stop clears the display. Pause hides it and Resume shows the target again if a request remains in the queue. The display stays out of projects and exports.

Pause preserves the distinction between **Queued** and **Scheduled**. Suppose B is already scheduled for bar 2 while the last step of A is still ahead of the playhead. If you pause now, Resume repeats that pending step and keeps B in bar 2. A later C request still targets bar 3, even if you made it before pressing Pause. If B was still queued when you paused, you can replace it until Studio reads the downbeat.

The [2.19 offline scene test](test_scene_deadline219_ui.cjs) repeats the [2.18 timing exercise](test_scene_deadline218_ui.cjs) with the actual scene buttons, scheduler and audio graph on a simulated clock. It starts A at 40 BPM, queues B, then clicks C. The last chord and the new downbeat each have eight attacks.

| Requested C before the next beat | Normal setup, read 32 ms early | 25 ms setup, read 383 ms early |
| --- | --- | --- |
| 420 ms | A → C → C | A → C → C |
| 360 ms | A → C → C | A → B → C |
| 10 ms | A → B → C | A → B → C |

The playhead accepts the request when it advances out of A. By the time the scheduler considers extra preparation, the pending request has cleared. A dense B can then get the longer window. A later choice of C still takes effect at the first available bar. These times describe this exercise only.

### Keeping a scheduled meter through Pause

Studio 2.20 keeps a committed bar’s meter, tempo changes and position when a manual launch leaves the chain. For example, start an A → B → C chain in Stage mode. Once B is scheduled, choose D, E, then G. **Replaced E · B already scheduled for bar 02** explains why G still targets bar 3. You can pause twice before B and keep that target. When the audio clock has already reached B between display updates, Resume continues from the first unplayed step.

The [matched replay](scenes-2.20.json) uses a silent A, a distinct Bass note per step and a final G selection by simulated Program Change. In the first three cases B is a 3/16 bar with a tempo change from 100 to 150 BPM halfway through its second step. A manual choice returns to the opening 2/16 meter after B. Times below are G’s MIDI Note On timestamps in milliseconds from the start of each simulation. The pauses add elapsed time.

| Case | 2.19 | 2.20 | What changed |
| --- | ---: | ---: | --- |
| No pause | 725 | 725 | All three hits in B play in both editions. |
| One pause before B | 655 | 780 | B keeps its third hit. |
| Two pauses before B | 675 | 800 | The original tempo change survives both pauses. |
| B and C both committed | 425 | 650 | B keeps its tempo and C keeps its 1/8 meter. G follows in bar 4. |
| Pause just after B starts, before the next paint | 875 | 725 | B’s first hit plays once. |

The [test](test_scene_transition220_ui.cjs) checks the target bar, simulated MIDI Note On and Clock timestamps and attacks detected separately in the rendered stereo master. In the five 2.20 runs, every recording contained four attacks. Their relative timing agreed with the expected note spacing within 1 ms after accounting for the first attack’s onset. These are offline checks. They cannot measure a MIDI cable, synthesizer, sound card or live animation timing.

To compare with 2.19, save the [earlier editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.19.0/studio.html) as `previous.html` and run `node workstation/test_scene_transition220_ui.cjs previous.html studio.html`.

## Check it offline

Run from the repository root with Node, Playwright and Chromium.

```sh
node --test workstation/test_edit_feedback.cjs
node workstation/test_edit_feedback_ui.cjs studio.html
node workstation/test_scene_transition220_ui.cjs studio.html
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

### Replay the two near-deadline additions

The [2.17 Windows sessions](edits-2.17.json) include two additions to
Bass step 15 that first sounded one loop late. Both clicks arrived
14.7 ms before the beat. Studio had read the step 58.6 ms earlier in
bar 4 and 18.6 ms earlier in bar 16. The data does not identify the
cause of either delay.

The muted browser check above replays both offsets on a two-step Bass
loop and with a pending launch of B replaced by C. During the edit it
uses a controlled clock and simulates 10 ms of copying work. The
actual Web Audio sources have extra lead time. A recording of Studio’s
local master checks that the first attack and expected repeats exist.
It also checks that Undo and Redo restore the exact scores. These
replays isolate the queue decision. To compare actual click timing,
repeat the [two-minute experiment](test_edit_latency_ui.cjs) separately.
