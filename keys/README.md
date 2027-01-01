# Volca Keys · Chord variations

[Connect a modified instrument to Solo](../workstation/guide-2.48.md#connect-your-hardware) · Check the channel, the last CC and its destination before recording.

[Arrange a Solo take](../workstation/guide-2.47.md#place-bars) · Place selected source bars in scenes A–H, repeat them and [move or copy automation points](../workstation/guide-2.47.md#edit-a-range). Keep the original take in Project MIDI.

**[Play VOLCA Keys Solo](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html)** · [Playing guide and controllers](../workstation/guide-2.42.md) · [Sound checks](../workstation/results-2.42.md)

[![Three notes held in Poly mode on VOLCA Keys Solo](../workstation/keys-2.43.png)](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html)

[Studio 2.46](../workstation/guide-2.46.md) · Bring Keys and BEATS together with **Compare take → Add take…**. Edit one control lane at a time and keep both sources in Project MIDI.

[Studio 2.45 playback](../workstation/guide-2.45.md) · Choose **Compare take → Solo sound** to play recorded parameter changes through the sequencer, A/B loop and WAV exports.

Use **Store A** to compare a reference over held notes, or capture up to eight bars. Open the take in Studio to compare the recorded patch and grid. [Capture guide](../workstation/guide-2.44.md#capture-a-take) · [Wake measurements](../workstation/results-2.43.md). The original [Keys motion viewer](https://fantuz.github.io/KORG-VOLCA-revival/keys.html) remains available for sequence comparisons.

**[Pattern library · 0.5](../librarian/README.md)** keeps the original chord pitches, off-grid timing, ties, explicit rests, tempo division and motion anchors. In the [studio](../librarian/studio.html) follow the cutoff curve on *Afterglow* and inspect its unsaved sequence. Keep the panel notes and incoming expression [alongside the score](../recovery/recall.md).

**[Test firmware 03 · Flux and motion](../firmware/performance.md)** schedules off-grid chord attacks, tied voices, rests, cutoff and delay time together in Thumb code. A seek restores the motion target without replaying a missed chord. Timing and interpolation are experimental. Open the [four-bar listening demo](../firmware/session.html) locally to hear the phrase.

**[MIDI transport experiment](../firmware/midi.md)** drives the ARM selector, tied voices and gate releases together from a raw MIDI stream. Follow a seek into a divided step at 1/2 or 1/4 tempo in the [offline viewer](../firmware/transport.html). The separate Python phrase experiments below also cover transpose and motion.

## Momentary transpose

Hold a pitch offset for the middle pass of a repeating phrase. A C major triad becomes G major for one pass. Lift the offset during the sustain and the chord finishes naturally. The next attack returns to C major.

This is an **offline playback model** with a separate [ARM voicing experiment](#standalone-arm-voicing-experiment). The controls are software calls only. There is no assigned panel shortcut, firmware patch, MIDI connection or installation step. See [KORG's Keys manual](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf) for the stock playing surface. [Hear the four-instrument comparison](../ensemble/README.md).

### Try it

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

### Proposed behavior

- Call `hold(n)` for a whole number of semitones between −12 and +12. A second call replaces the offset. `lift()` clears it.
- Give `attack(tick, pitches)` all notes of one simultaneous attack. Timing is passed through in absolute ticks. Keep counting across pattern wraps. No pattern or motion data is rewritten.
- Each attack returns a token for its own release. Call `release(tick, token)` even when two voices sound the same pitch. Holding or lifting the modifier never retunes a sounding voice.
- If any transposed note would leave the model's 0–127 range, play the entire chord at its written pitches. This preserves intervals.
- The example uses three logical voices. A new chord releases the oldest voices needed to make room. A late release for a reassigned voice has no effect. `stop(tick)` ends all remaining notes and clears the offset.

The voice policy and range are design assumptions for this experiment. Native voice allocation, Flux timing, motion playback and panel compatibility still require separate verification. The model processes only sequenced notes and leaves the physical controls untouched.

## Optional preset · Nearest chord voicing

Play C major, F major and A minor twice. The preset keeps the low C ringing through both passes while the other voices move by small intervals. Choose the preset when building the playback model. It adds no panel controls.

```console
python -m keys.phrase
python -m unittest -v keys.test_phrase
```

| Tick | Input | Sounding pitches | Change |
| ---: | --- | --- | --- |
| 3 | C major | 48, 52, 55 | Start the triad |
| 29 | Cutoff motion | 48, 52, 55 | Keep all gates open |
| 37 | F major | 48, 53, 57 | Keep C |
| 71 | A minor | 48, 52, 57 | Keep C and A |
| 99 | C major on pass two | 48, 52, 55 | Keep C and E over the loop boundary |

```python
from keys.phrase import Frame, PhrasePlayer

player = PhrasePlayer(nearest=True)
player.play(Frame(3, (48, 52, 55)))
row = player.play(Frame(37, (53, 57, 60), tie=True))
assert row.pitches == (48, 53, 57)
player.stop(96)
```

### How the preset chooses notes

The first chord sounds as written. With three notes already sounding, the preset considers a new triad with three distinct pitch classes spanning less than an octave. Each note may stay put or move one octave in either direction. Among valid close voicings, the model minimizes total movement between the sorted pitches. Equal scores favor the smallest change from the written notes, then the lower pitch tuple. All pitches stay in 0–127. The default `PhrasePlayer()` keeps written voicings.

**A deliberate transpose takes priority.** Try `player.hold(12)` before a chord to hear it one octave above its written register. The range check applies to the whole chord. After `player.lift()`, the first new chord returns to its written register, then nearest voicing resumes. Held notes keep sounding until the next gate change. Stop and recording transitions clear the offset. Calls to hold during recording are ignored.

### Ties, motion and recording

- `Frame(tick, pitches)` describes the full desired chord. With `tie=True`, common sounding pitches keep their existing voice and release token, including at a loop boundary. The other gates close before new attacks. Without a tie the notes retrigger.
- `Frame(tick, motion=(("cutoff", 64),))` carries an automation change without touching gates. Motion values are illustrative and pass through unchanged. Use absolute, nondecreasing ticks. In the demo the second pass starts 96 ticks after the first and retains the three-tick delay to its first note.
- `Frame(tick, ())` is a rest. It ends all gates and forgets the previous voicing. `stop(tick)` also returns all pending releases and clears playback state.
- Pass `recording=True` on each recording frame. Entering or leaving recording closes any old gates. During recording the model follows written pitches and motion with the preset disabled. No stored notes or settings are modified.

## Standalone ARM voicing experiment

The [154-byte Thumb routine](core/nearest.s) implements the nearest inversion choice in an isolated Cortex-M3 emulator. Its caller supplies two sorted triads after validating the written chord. The routine lays out three successive octaves and scores seven three-note windows in ascending order. With these input restrictions the same legal voicings are available as in the Python model's 27 combinations. It uses 48 bytes of stack including register saves. The emulator checks the return, preserved registers and a boundary below the stack.

The [cross-checks](core/test_core.py) compare 1,650 cases covering all close-interval combinations at six roots and five previous voicings. They also substitute the ARM selector in the two-pass phrase and compare every resulting event, tie and motion timestamp. Chord grouping, recording state, ties and motion are still handled in Python. No KORG image, device memory addresses, timing budget or integration point is assumed.

After installing [the emulator dependencies](../bass/requirements.txt), run these commands from the root.

```console
python -m keys.core.emulator
python -m unittest -v keys.core.test_core
```
