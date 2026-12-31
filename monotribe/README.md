# Monotribe · Two virtual instruments

**[Play MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html)** · Open a standalone instrument with six patches, MIDI input and three drums. [Compare the signal path and filter measurements](solo.md).

**[Play Ribbon Relay in Studio](https://fantuz.github.io/KORG-VOLCA-revival/#ribbon)** · [Original Flux and drums](../workstation/native.md) · [Overdub while playing](overdub.md) · [Calibrate each MIDI output](calibration.md)

Choose **Load**, confirm, then press **Play**. Studio follows the exact gestures, including tied pitch changes, and keeps the intermediate drum hits. Try editing a row and using Undo.

**[Try the motion demo](motion.md)** · [Verify the saved Flux events](../recovery/monotribe_flux.md) · [Review output latency](../recovery/monotribe_offset.md)

Open **CC automation**, choose **Try motion demo** and press **Play**. Draw controller values for each unit, try a different decay on each drum and choose clock input or output. Studio can keep the exact gestures alongside the grid it plays.

**[Live demo and performance controls](live.md)** · [Exchange Studio projects](studio.md) · [Inspect existing MIDI observations](../recovery/monotribe_log.md)

Choose **Live demo** and **Play**. Switch the drum kit or change the LFO, then overdub just the notes you want. MIDI clock, note input and note output are separate choices. You can use the ribbon and internal clock without connecting anything.

**[Open the firmware simulator](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html)** · [Panel and export guide](simulator.md) · [Original Thumb program](../firmware/tribe.s) · [Run the same project in Python](simulator.md#verify-your-own-loop)

Choose **Try Flux demo** and press **Play**. The [performance guide](performance.md) covers the ribbon, recording, sample and hold, pattern order, MIDI clock and the [second virtual program](../firmware/ribbon.s). [Compare two saves](../recovery/monotribe_performance.md) to catch missing material even on unused patterns.

Choose **Link** to alternate eight positions per unit or **Both** to hear them play together. Inspect position 16, where B plays six snare strikes, then position 17, where A resumes on synth pad 4. All eight pads per part survive edits, including skipped material. The earlier musical studies below remain independently reproducible.

**[Play the browser workstation](../studio.html)** to edit two synth phrases, their drums and independent lengths. In *Night Transit*, Monotribe A plays the five-position example below. Each unit has separate synth, kick, snare and hat rows. The example plays both at once. See the [performance guide](../workstation/README.md).

[Open the offline studio](../librarian/studio.html) locally and switch between **tribe-a** and **tribe-b**. The other instruments keep playing. The [librarian](../librarian/README.md) records each unit separately. See the [startup observations](../recovery/recall.md) for why it matters which sequence loads.

## Linked Sequences

[KORG's version 2.1 description](https://www.korg.com/us/products/dj/monotribe/page_1.php) describes a handoff at step 8. In the [two-unit model](linked.py) A opens and each instrument gets eight full positions. The resting instrument keeps its place. A five-step synth resumes at its fourth position on the next turn, while a seven-step hat resumes at its second.

| Global positions | Playing | Local positions | First synth position | First hat position |
| --- | --- | --- | --- | --- |
| 1–8 | A | 1–8 | 1 | 1 |
| 9–16 | B | 1–8 | 1 | 1 |
| 17–24 | A | 9–16 | 4 | 1 |
| 25–32 | B | 9–16 | 4 | 2 |

The example uses the same five-step synth on both units. A needs 40 local positions and B needs 280. They each play 280 positions in 35 pairs of turns. Both return to their opening phase after **560 global positions**, or 70 seconds at 120 BPM counting sixteenths.

```python
from monotribe.linked import Linked, phase
from monotribe.sequence import example
from monotribe.synth import example_phrase

pair = Linked(example("A"), example_phrase(), example("B"), example_phrase())
assert pair.cycle == 560 and phase(24) == ("B", 8)
a, b = pair.render(2, start=7)
assert a.take.drums[0].index == 7 and b.take.drums[0].index == 0
```

The API uses zero-based positions. Each turn carries its absolute start and local drum frames. Add `24 * turn.start` to a note's tick for absolute timing. Gates end at a handoff. A positioned start has no held notes. Fixed turns, local phase retention on shorter loops, gate boundaries and seeking are experiment choices. No physical link timing or pulse behavior has been measured.

Try `python -m monotribe.linked` and `python -m unittest monotribe.test_linked` from the project root.

## Five-step synth

The [synth model](synth.py) plays a C minor phrase against either drum pattern. The first C sustains across two positions. A late G answers it, followed by B-flat and E-flat, then one position of silence.

| Position | Main | Gate in ticks | Tie | Midpoint |
| --- | --- | ---: | --- | --- |
| 1 | C5 | 24 | Off | — |
| 2 | C5 | 8 | On | — |
| 3 | — | 9 | Off | G4 |
| 4 | B♭4 | 8 | Off | E♭5 |
| 5 | — | 12 | Off | — |

At 120 BPM, counting sixteenths, the five-position synth and unit A's drums realign after 40 positions (5 seconds). With unit B, the drums restart together after 56 positions but the synth is then on position 2. The full return takes **280 positions** (35 seconds).

```python
from monotribe.sequence import example
from monotribe.synth import Phrase, example_phrase

synth = Phrase.from_list(example_phrase().to_list())
take = synth.with_drums(example("B"), 281)
assert take.cycle == 280
assert take.synth_steps[56] == 2
assert take.drums[280].steps == (1, 1, 1) and take.synth_steps[280] == 1
assert synth.notes(5)[0] == (0, 32, 72)  # Tick, duration and pitch
```

Keep the synth phrase separate from the original three drum lists. Each of its 1–8 positions includes all four fields, for example `{"note":70,"gate":8,"tie":false,"half":75}`. Both pitches use 0–127 or `null` for silence. A missing main attack still permits a midpoint attack. The gate lasts 1–24 model ticks. A midpoint attack at tick 12 limits both notes to 12 ticks and always retriggers. An incoming main tie joins an identical pitch only when its gate reaches the boundary. A positioned start begins with no held note.

KORG documents [per-step gate recording](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=15) and [synth events between steps](https://www.korg.com/us/products/dj/monotribe/page_1.php). The 24-tick grid, pitches, gate clipping and ties are listening conventions. This model leaves Flux, volume automation and hardware timing open.

Run `python -m monotribe.synth` for the example and `python -m unittest -v monotribe.test_synth` for the [timing and editing tests](test_synth.py).

## One missing rest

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

KORG describes [eight step buttons](https://www.korg.com/us/products/dj/monotribe/page_3.php) and [independent Active Step settings for each part](https://www.korg.com/us/products/dj/monotribe/page_1.php). Its version 2.1 page also describes intermediate timing and Linked Sequences, which can hand playback to another unit after step 8. The original drum comparison plays each example independently and omits that handoff, intermediate drum strikes, rolls and the optional synth.

The levels, direct positioning, mute policy and resume behavior are project choices. No claim is made about MIDI velocity support, physical clock timing or the modified MIDI ports. No new panel gestures, device reads, writes or installable firmware are involved.
