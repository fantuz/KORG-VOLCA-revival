# Tempo and meter in Studio 1.0

Open **Arrange**. Type `AAB`, then try the four changes below. Click **Set change** after each row. Select **Apply and enable chain** to save the arrangement as one undoable edit.

| Bar | Tick | BPM | Meter | What you hear |
| ---: | ---: | ---: | --- | --- |
| 1 | 0 | 120 | 3/4 | Twelve steps of scene A |
| 2 | 0 | 100 | 7/8 | Fourteen steps of A, continuing the loops |
| 2 | 12 | 150 | Leave blank | The tempo increases halfway through the first step |
| 3 | 0 | 120 | 5/4 | Twenty steps of B, starting each part from step one |

![Studio arrangement with three bars and four changes](timing-editor.png)

Select a bar card to see its downbeat settings. The chips underneath show every change, including ones within a beat. Pick a chip to replace or remove it. **Cancel** discards the edits. Applying a different map rewinds playback. Finish a recording before applying changes.

With internal clock and playback stopped, **Apply & play from bar** starts at the chosen downbeat. Select bar 2 above to hear its 100 to 150 BPM transition immediately. Playback follows the chain and eventually loops back to bar 1. For a bounded excerpt, use the first and last bar controls in **MIDI** or **Mix & WAV**.

### Find a beat and start there

Expand **Start on a step**. Each column is one sixteenth. The six rows show new attacks by instrument. Choose step 5 of bar 2 in the example above. It starts 1.93 seconds into the chain. **Apply & play from bar 2 · step 5** keeps the short loops and alternate passes in phase. Notes already ringing at that step do not restart. The cue changes where you start listening, leaving the notes and export range alone.

For a tempo by ear, select a bar and tick. Press **Tap BPM** on at least three consecutive quarter notes. Studio estimates 40–240 BPM from the median of the intervals between the last eight taps. Wait more than two seconds to begin again. Check the BPM field, then press **Set change** and apply the arrangement to keep it. Tapping alone sends no MIDI.

## How the grid works

- The transport BPM is the base tempo. The badge shows the active meter and tempo at step starts. A change lasts until replaced. Leave a field empty to inherit the previous setting. A tempo override at bar 1 tick 0 takes priority over the base control.
- BPM counts quarter notes, also in 6/8. Choose 40–240 BPM. Each quarter contains 96 ticks, each sixteenth 24. Tick 0 is the downbeat. Tick 48 is halfway through beat one in 4/4. Changes are instantaneous. There are no ramps.
- Meter changes start at tick 0. Use a denominator of 2, 4, 8 or 16. Each bar must span 1–32 sixteenths. A shorter meter cannot hide a tempo point later in the bar. Remove or move that point first.
- Parts retain their independent lengths. A 16-step Bass row in two consecutive bars of 3/4 starts the second bar on step 13. Set its length to 12 for a downbeat restart. Linked Monotribes still hand off every eight steps.
- Changes stay at their bar numbers when you reorder scenes. Shortening the chain keeps later changes for reuse. Chain off repeats the first bar's timing with your selected scene. Turning Chain off during a bar keeps the current measure intact.
- **Follow MIDI clock** takes tempo from the incoming pulses and keeps the meter. Song Position Pointer counts sixteenths. **Send clock** schedules six pulses per step, including changes within a step. External ports and analog timing still need physical tests.

## Files and precision

Studio reads previous projects. Projects without map changes retain the older layout. A timed project adds an optional ordered `timing` array to `volca-revival/project-2`. Older Studio builds reject the extra field. Open these files in Studio 1.0 or later. A project, Full library or Project MIDI preserves the complete map. A scene sketch omits it.

Each change has a one-based `bar`, a zero-based `tick` within the bar and a `meter` string, an integer `us` in microseconds per quarter, or both. There is one change per location, up to 4,096. The timing map restarts with the chain. Exports use the tempo and meter in force at the first selected downbeat, then shift all included events to the new origin.

The [MIDI guide](midi.md) explains import rounding and limits. The [test session](hosts.md) has exact expected audio frames, scene starts and MIDI positions for three different meters. The [renderer](rendering.md) converts each absolute onset to a sample independently.

In a muted Edge 159 test on Windows, `node workstation/test_timing.cjs studio.html --map` captured all six Bass notes across a 3/4 lead-in and a 7/8 phrase with tempo changes at ticks 12 and 132. The live 48 kHz recording started 35.011 ms later than the 44.1 kHz quick mix by median attack time. After subtracting that offset, the largest difference was 0.015 ms. This run measures the internal recorder only.
