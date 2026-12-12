# Shared four-pass timing

The [Beats](../beats/README.md) and [Kick](../kick/README.md) studies use the same Python clock model. The clock schedules pattern positions only. It opens no ports and does not process an actual MIDI clock.

| Action | Effect |
| --- | --- |
| `player.transport.start()` | Return to the first active step on pass 1. Keep the current rules. |
| `player.advance()` | Consume one active step, even if it is silent. Return a tuple of events, empty on rests. |
| `player.transport.stop()` | Freeze the next position. Advances now return an empty tuple. |
| `player.transport.resume()` | Continue at the next position, retaining the pass number. |
| `player.load(pattern, active_steps)` | Clear the rules, reset the loop, retain running or stopped state. |

Select one or more distinct active step numbers, 1–16, at pattern load. The model visits them in ascending order. For example, with steps 2, 5 and 9 active, the fourth advance lands on step 2 of pass 2. Live edits of the Active Step mask and hardware pattern-change quantization are outside the model.

Events carry a zero-based `index` in the active timeline, a one-based `pass_number` and a physical `step`. Conditions use completed loops, so `fourth` fires on passes 4, 8, 12 and so on. Sound and MIDI consumers should use only the returned events. These studies add no physical key assignments or pattern fields.

The proposed recording policy keeps the underlying phrase audible during an overdub. Pass `recording=True` on each recording step. The loop counter continues, conditions are temporarily suspended and a live Kick Roll still wins. Both players accept only original input objects on pattern load to keep temporary playback changes out of the pattern. The models do not record data or control hardware.

Run from the repository root with Python 3.10+.

```console
python -m unittest -v rhythm.test_transport beats.test_conditions kick.test_rolls
```
