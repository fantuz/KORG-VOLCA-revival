# Volca Beats · Four-pass fills

The offline demo creates a backbeat variation without adding any buttons or changing a stored sequence. Run `python -m beats.conditions` from the project root with Python 3.10+. It prints 23 drum triggers across 64 positions.

| Pass | Kick | Open hat | Clap | Snare |
| --- | --- | --- | --- | --- |
| 1 | 1, 5, 9, 13 | 11 | — | — |
| 2 | 1, 5, 9, 13 | — | 13 | — |
| 3 | 1, 5, 9, 13 | 11 | — | — |
| 4 | 1, 5, 9, 13 | — | 13 | 14, 15, 16 |

The kick and clap share pad 13. Muting the clap on odd passes leaves the kick alone. Each rule applies to one part on one step. All ten drum parts are supported. Conditions default to `always`. Choose `odd`, `even` or `fourth` explicitly in the offline configuration.

```python
from beats.conditions import Beats, Hit

player = Beats([Hit(13, "kick"), Hit(13, "clap", stutter=(48, 92))])
player.condition("clap", 13, "even")
player.transport.start()
for _ in range(32):
    for event in player.advance():
        print(event.pass_number, event.step, event.part, event.note, event.stutter)
```

The model filters sequenced triggers **before** any Stutter or MIDI processing. An admitted hit carries its resolved Stutter time and depth unchanged. A suppressed hit emits no event. A future adapter can use this decision before KORG's selected-part or global Stutter engine. The example does not synthesize repeats, alter live playing or send MIDI. Note numbers follow the manufacturer's receive map. Output behavior on a modified unit is unverified.

Rules stay in working memory and clear on pattern load. Use `advance(recording=True)` to hear all written hits while recording. This keeps the current loop phase. [Shared timing and tests](../rhythm/README.md) cover Start, Stop, Continue and shortened loops. This Python model has no installable firmware or panel assignment.

[KORG Beats manual](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf) · [KORG MIDI implementation and downloads](https://www.korg.com/us/support/download/product/0/141/)
