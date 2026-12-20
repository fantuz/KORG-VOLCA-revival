# Change a queued chord or roll in Studio 2.13

Shift-click a lit grid cell or right-click it to inspect the step while
the song plays. The step editor now updates the following local sounds
even after Studio has read their steps.

| Instrument | Controls | What changes |
| --- | --- | --- |
| Keys | Pitch, Chord | All tones start together at the step’s Flux tick. |
| Kick | Pitch, Roll, Accent, Pass | The main note stays on every pass. Pass decides which repeats play. |
| Beats | Stutter, Depth, Pass | Pass controls the entire hit. Depth controls the level of successive repeats. |

## Try it

1. Disconnect MIDI routes, turn off **Overdub** and choose **Stage** in
   **MIDI → Timing**. Set 60 BPM. A sixteenth note takes 250 ms, inside
   Stage’s 400 ms scheduling window.
2. Turn on a Keys step and set **Chord** to **Minor**. Start playback.
   Change to **Fifth** just before the playhead arrives. Listen for the
   root and fifth together without the minor third.
3. On Kick, switch **Roll** from **3/1** to **2/1**. Choose **Even** under
   **Pass**. Listen for a single note on odd passes and two on even passes.
   The pass count follows the length of the lane.
4. Try **Triple** stutter on Beats with **Depth** at 64. Each successive
   hit should be about half the previous velocity. Set **Pass** to **Odd**
   to hear the whole figure on alternate passes.

## What stays in place

Studio checks each occurrence separately. In a short loop one occurrence
may be too close to change while the next can still take the edit. A
chord or roll whose **step** has started keeps its original notes,
including delayed attacks. To cancel the remaining hits instead, [turn
the cell off](live-edits.md). Switching the cell on again follows the
[late note rules](late-additions.md).

These edits require a running local audio clock with more than 6 ms left
before the step when Studio prepares the change. That margin cannot
guarantee an audible result. Studio uses the existing time map, pass
number, scene boundary and tone settings. It does not restart transport,
retrigger the other parts or adjust a gate already sounding.

If a MIDI route, external clock or Overdub was active when Studio read
the step, or is active when you edit, the queue keeps the original
sound. The score still changes for later passes. Changing the lane
length or Monotribe link, replacing the score with Undo, or scheduling
a different scene after the step can also defer the change. Editing
other controls, such as Gate, follows normal scheduling.

## Reproduce the comparison

Run from the checkout root with Node, Playwright and Chromium installed.
For the final command, use the HTML extracted from the
[2.12 offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.12.0/Volca-Revival-Studio-2.12-portable.zip).

```sh
node --test workstation/test_queued_phrases.cjs workstation/test_late_additions.cjs
node workstation/test_queued_phrases_ui.cjs studio.html
node workstation/test_queued_phrases_ui.cjs path/to/2.12/studio.html --baseline
```

The [controlled tests](test_queued_phrases.cjs) exercise offset chords,
a tempo change inside a step, repeated rolls, the 6 ms boundary, pass
changes and stale frames. The [muted browser check](test_queued_phrases_ui.cjs)
prepares two occurrences of each lane and changes the editor controls.
It checks the pending Web Audio voices before playback and stops them.
Six additional routing and Overdub cases keep all 16 original voices.
The check blocks network traffic and fails on MIDI permission requests.

| Queued voices across two steps | 2.12 after editing | 2.13 after editing |
| --- | ---: | ---: |
| Bass, unchanged | 2 | 2 |
| Keys, Minor to Fifth with a new root | 6 | 4 |
| Kick, triple to accented double on even passes | 6 | 3 |
| Beats, single to triple on odd passes | 2 | 3 |

This comparison checks the exact pitches, pulse offsets and velocities
of the edited groups. It uses a synthetic queue with generous lead time.
Physical input latency and speaker timing require separate measurements.
