# Volca Kick · Fourth-pass roll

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

[Shared timing and tests](../rhythm/README.md) · [KORG Kick specifications](https://www.korg.com/us/products/dj/volca_kick/specifications.php)
