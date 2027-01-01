# Volca Kick · Fourth-pass roll

**[Play Kick Solo](https://fantuz.github.io/KORG-VOLCA-revival/?kick-solo)** · [Knobs and MIDI assignments](../workstation/guide-2.49.md#play-kick-solo) · [Original voice code](voice.js) · [Hardware checklist](https://github.com/fantuz/KORG-VOLCA-revival/issues/331)

Kick Solo runs in the browser and Studio desktop. The firmware simulator below is a separate experiment.

The offline demo keeps the downbeat accented and leaves the last hit single for three passes. On the fourth pass, the last hit uses the selected Roll timing. Run `python -m kick.rolls` from the project root with Python 3.10+. It prints 20 note events across 64 positions.

| Pass | Steps 1, 5, 9, 13 | Step 16 |
| --- | --- | --- |
| 1–3 | Regular pulse | Single hit |
| 4 | Regular pulse | Roll 3/1 |

Rules act on the **Roll** only. A closed condition still emits the underlying note with its original pitch and accent. By default any supplied Roll plays every pass. To opt in, set `odd`, `even` or `fourth` on a step that has a Roll. Use `always` to restore every pass. Loading another pattern clears these rules.

```python
from kick.rolls import Kick, Note

player = Kick([Note(1, accent=True), Note(16, roll="3/1")])
player.condition(16, "fourth")
player.transport.start()
for index in range(64):
    override = "1/2" if index == 31 else None
    for event in player.advance(touch_roll=override):
        print(event.pass_number, event.step, event.pitch, event.accent, event.roll)
```

This example temporarily plays a Touch FX Roll on the last hit of pass 2. Supply the held timing on each step. Release by omitting it. A live Roll wins even on a step that would be single or use a different timing. It leaves no change behind. A rest stays silent.

The proposed recording behavior suspends only the pass conditions. Use `advance(recording=True)` to hear the written Roll while recording. Touch FX remains temporary and takes priority across a loop boundary. Releasing it restores the written timing during recording or the current pass rule during ordinary playback.

The [KORG Kick manual](https://cdn.korg.com/us/support/download/files/8a661f5232cc2c13780c706191ff8356.pdf) describes temporary Touch FX and six Roll timing choices. The model preserves their labels. It delegates pulse timing to the receiving engine. A `Note` represents a resolved playback event and its logical pitch. This representation makes no assumption about physical storage, a printed key assignment, glide, motion or the analog pitch range. No system update is generated.

## Milestone 0.4 · Roll inside a step

In the [listening demo](../firmware/session.html), select Drum fill to hear the final Roll. The three earlier passes keep the underlying single hit.

The [offline scheduler](../rhythm/pulses.py) tries two Roll timings on a six-clock step. The [Kick manual](https://cdn.korg.com/us/support/download/files/8a661f5232cc2c13780c706191ff8356.pdf?response-content-disposition=inline%3Bfilename%3Dvolca-kick_OM_EFGSCJ_3.pdf&response-content-type=application%2Fpdf%3B#page=3) provides the labels and Touch FX behavior. The offsets below are **illustrative** and have not been measured on a Kick.

| Resolved Roll | Clock offsets |
| --- | --- |
| None or condition closed | 0 |
| 2/1 | 0, 3 |
| 3/1 | 0, 2, 4 |
| Other Roll labels | Original hit only, flagged `modeled=False` |

Run `python -m rhythm.pulses` to see the fourth-pass fill. The example below uses a one-step pattern and changes the second pass with a live Roll.

```python
from kick.rolls import Kick, Note
from rhythm.midi import CLOCK, START, STOP
from rhythm.pulses import DrumClock

player = Kick([Note(16, 43, accent=True, roll="3/1")], [16])
player.condition(16, "fourth")
clock = DrumClock(player)
clock.receive(START)
for live in (None, "2/1", None, None):
    print([p.offset for _ in range(6) for p in clock.receive(CLOCK, touch_roll=live)])
clock.receive(STOP)
```

Expect `[0]`, `[0, 3]`, `[0]` and `[0, 2, 4]`. The scheduler samples Touch FX and recording state when the step begins. Releasing a pad or calling `player.transport.edit_active(...)` partway through a Roll leaves the current repeats intact. Stop cancels them immediately. Continue waits for the next step boundary. All pulses retain the original logical pitch and accent. A rest creates no Roll. Run `python -m unittest -v rhythm.test_pulses` to exercise both drum models.

[Shared timing and tests](../rhythm/README.md) · [KORG Kick specifications](https://www.korg.com/us/products/dj/volca_kick/specifications.php)
