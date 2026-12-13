# Monotribe · One missing rest

[Open the offline studio](../librarian/studio.html) locally and switch between **tribe-a** and **tribe-b**. The other instruments keep playing. The [librarian](../librarian/README.md) records each unit separately. See the [startup observations](../recovery/recall.md) for why it matters which sequence loads.

**Milestone 0.5 · Offline drum experiment.** Two virtual Monotribes play the same kick and snare for 56 positions. Unit A waits through a rest on the eighth hi-hat step. Unit B skips that rest and immediately returns to its first hi-hat step. Listen for B’s extra hit just before the kick comes back.

| Part | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Kick · A and B | 114 | · | · | · | 104 | · | · | · |
| Snare · A and B | · | · | · | · | 106 | · | · | 35 |
| Hat · A | 68 | · | 108 | 34 | · | 54 | 94 | · |
| Hat · B | 68 | · | 108 | 34 | · | 54 | 94 | skip |

Each dot represents a timed rest. Numbers are illustrative loudness values for the listening example. Skipping the final rest moves every subsequent hat accent earlier relative to the eight-step drums. The hat reaches its loudest hit on position 3 in both patterns, then on 11 in A and 10 in B.

## Follow the hi-hat

Run these commands with Python 3.10+ from the project root.

```console
python -m monotribe.sequence
python -m unittest -v monotribe.test_sequence
```

Each digit below gives the active hi-hat step, including rests. The kick and snare begin at step 1 in every row.

```text
Position      A               B
 1–8       1 2 3 4 5 6 7 8   1 2 3 4 5 6 7 1
 9–16      1 2 3 4 5 6 7 8   2 3 4 5 6 7 1 2
17–24      1 2 3 4 5 6 7 8   3 4 5 6 7 1 2 3
25–32      1 2 3 4 5 6 7 8   4 5 6 7 1 2 3 4
33–40      1 2 3 4 5 6 7 8   5 6 7 1 2 3 4 5
41–48      1 2 3 4 5 6 7 8   6 7 1 2 3 4 5 6
49–56      1 2 3 4 5 6 7 8   7 1 2 3 4 5 6 7
```

Across 56 positions, A plays 35 hat hits and B plays 40. B completes eight hat loops while its kick and snare complete seven loops. All three parts return to step 1 at **position 57**, seven seconds after the opening when one position is a sixteenth at 120 BPM. The [tests](test_sequence.py) compare all 512 combinations of three loop lengths from 1 to 8 against independent repeating lists.

## Edit a copy

```python
from monotribe.sequence import Pattern, Sequencer, example

reference = example("A")
copy = reference.to_dict()
copy["hat"].pop()  # Remove the last rest without changing A.
alternate = Pattern.from_dict(copy)
assert (reference.cycle, alternate.cycle) == (8, 56)

player = Sequencer("B", alternate)
player.seek(7)  # Zero-based absolute position. The next frame is position 8.
player.resume()
assert player.advance().steps == (8, 8, 1)
player.mute("hat")
assert player.advance().steps == (1, 1, 2)
player.mute("hat", False)
assert player.advance().levels == (0, 0, 108)
player.stop()
```

The [model](sequence.py) stores one list of 1–8 active positions for each of `kick`, `snare` and `hat`. Every entry is an integer from 0 to 127. Zero means rest. Omitting a position shortens that part. Only the playback order survives. For a transcription, preserve the original enabled pads and any material on disabled pads separately.

Keep the alias with the [private instrument record](../PRESERVATION.md) even if two units share music. A pattern contains no unit identifier. Each player has its own transport and mutes. Stop freezes the next position. Resume continues there, seek selects the next position and start returns to the beginning. Mutes silence a part while it continues counting and persist until cleared on that player. Reopening a pattern with a new player begins stopped and unmuted.

## Scope of the experiment

KORG describes [eight step buttons](https://www.korg.com/us/products/dj/monotribe/page_3.php) and [independent Active Step settings for each part](https://www.korg.com/us/products/dj/monotribe/page_1.php). Its version 2.1 page also describes intermediate timing and Linked Sequences, which can hand playback to another unit after step 8. The A/B comparison here plays each example independently and omits that handoff, intermediate strikes, rolls and the synth.

The levels, direct positioning, mute policy and resume behavior are project choices. No claim is made about MIDI velocity support, physical clock timing or the modified MIDI ports. No new panel gestures, device reads, writes or installable firmware are involved.
