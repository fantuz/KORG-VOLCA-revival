# Volca Keys · Momentary chord transpose

Hold a pitch offset for the middle pass of a repeating phrase. A C major triad becomes G major for one pass. Lift the offset during the sustain and the chord finishes naturally. The next attack returns to C major.

This is an **offline playback model**. The controls are software calls only. There is no assigned panel shortcut, firmware patch, MIDI connection or installation step.

## Try it

From the project root, use Python 3.10 or newer. No vendor files or third-party packages are required.

```console
python -m keys.transpose
python -m unittest -v keys.test_transpose
```

The example keeps the same timing in each 96-tick pass.

| Pass | Attack | Release | Offset at attack | Sounding pitches |
| --- | ---: | ---: | --- | --- |
| 1 | 3 | 81 | None | 48, 52, 55 |
| 2 | 99 | 177 | +7 semitones | 55, 59, 62 |
| 3 | 195 | 273 | None | 48, 52, 55 |

## Proposed behavior

- Call `hold(n)` for a whole number of semitones between −12 and +12. A second call replaces the offset. `lift()` clears it.
- Give `attack(tick, pitches)` all notes of one simultaneous attack. Timing is passed through in absolute ticks. Keep counting across pattern wraps. No pattern or motion data is rewritten.
- Each attack returns a token for its own release. Call `release(tick, token)` even when two voices sound the same pitch. Holding or lifting the modifier never retunes a sounding voice.
- If any transposed note would leave the model's 0–127 range, play the entire chord at its written pitches. This preserves intervals.
- The example uses three logical voices. A new chord releases the oldest voices needed to make room. A late release for a reassigned voice has no effect. `stop(tick)` ends all remaining notes and clears the offset.

The voice policy and range are design assumptions for this experiment. Native voice allocation, Flux timing, motion playback and panel compatibility still require separate verification. The model processes only sequenced notes and leaves the physical controls untouched.
