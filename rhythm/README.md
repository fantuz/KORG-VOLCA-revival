# Shared four-pass timing

The [Beats](../beats/README.md) and [Kick](../kick/README.md) studies use the same Python transport. Drive it by hand below, or supply MIDI bytes through the [clock receiver](midi.py). Neither opens a MIDI port.

| Action | Effect |
| --- | --- |
| `player.transport.start()` | Return to the first active step on pass 1. Keep the current rules. |
| `player.advance()` | Consume one active step, even if it is silent. Return a tuple of events, empty on rests. |
| `player.transport.stop()` | Freeze the next position. Advances now return an empty tuple. |
| `player.transport.resume()` | Continue at the next position, retaining the pass number. |
| `player.transport.seek(index)` | Set the next zero-based active position, preserving the run state. |
| `player.transport.edit_active(steps)` | Continue at the next enabled pad after the last one played, keeping the current pass when possible. |
| `player.load(pattern, active_steps)` | Clear the rules, reset the loop, retain running or stopped state. |

Select one or more distinct active step numbers, 1–16. The model visits them in ascending order. With steps 2, 5 and 9 active, the fourth advance lands on step 2 of pass 2. A live edit after pad 5 to pads 2, 6 and 16 makes pad 6 next. A change to just 2 and 4 wraps to the next pass. Multiple edits before playback advances all use the same last played pad. The chronological index keeps increasing. A fresh Start or explicit seek recomputes the pass and pad from the latest selection. These are project choices for the Python drum transport.

The [Stutter and Roll scheduler](pulses.py) resolves each burst when the step begins. A live edit preserves that burst. Stop discards the remaining repeats immediately. See the [Beats](../beats/README.md) and [Kick](../kick/README.md) examples for the trial intervals and the [offline player](../firmware/session.html) for the fourth-pass fill.

Events carry a zero-based `index` in the active timeline, a one-based `pass_number` and a physical `step`. Conditions use completed loops, so `fourth` fires on passes 4, 8, 12 and so on. Sound and MIDI consumers should use only the returned events. These studies add no physical key assignments or pattern fields.

The proposed recording policy keeps the underlying phrase audible during an overdub. Pass `recording=True` on each recording step. The loop counter continues, conditions are temporarily suspended and a live Kick Roll still wins. Both players accept only original input objects on pattern load to keep temporary playback changes out of the pattern. The models do not record data or control hardware.

## Drive the player from MIDI

The [Python reference](midi.py) follows the [virtual firmware timing rules](../firmware/midi.md). Feed a byte at a time. A plain receiver returns a position at each boundary. With a player attached, it advances that player exactly once and returns its events. A rest returns an empty tuple. Other bytes return `None`. Attach a fresh player before playback. Keep its pattern fixed and let the receiver own transport during the run.

```python
from beats.conditions import Beats, Hit
from rhythm.midi import MidiClock, pointer, CONTINUE, CLOCK

beats = Beats([Hit(16, "snare")], active_steps=(2, 5, 16))
beats.condition("snare", 16, "fourth")
receiver = MidiClock(player=beats)
for byte in pointer(11) + bytes([CONTINUE, CLOCK]):
    events = receiver.receive(byte)
assert events[0].pass_number == 4 and events[0].step == 16
```

Run from the repository root with Python 3.10+.

```console
python -m rhythm.pulses
python -m unittest -v rhythm.test_transport rhythm.test_midi rhythm.test_pulses beats.test_conditions kick.test_rolls
```
