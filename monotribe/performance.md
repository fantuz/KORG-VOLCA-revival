# Play and preserve a Monotribe performance

**[Open the simulator](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html)** · [Pad editor](simulator.md) · [Compare saves](../recovery/monotribe_performance.md) · [Development record](https://github.com/fantuz/KORG-VOLCA-revival/issues/265)

Choose **Try Flux demo** and **Play**. At 120 BPM you hear four seconds of A and B alternating, four seconds of both instruments playing together, then the opening pattern again. Watch the order indicator and the trace as pattern 2 starts. Stop, switch **Flux** off for A, then listen again to hear its underlying pad phrase. Save your own work before switching demos.

For synchronized recording, incoming notes, output routing, LFO shapes and the drum kit, use the [live guide](live.md). For native project sharing, see [Studio exchange](studio.md).

## Record a ribbon take

1. Select **Unit A** or **Unit B**. Check the playback mode includes that unit. Drag on the ribbon to preview sound. The editor and the playback mode are independent.
2. **Narrow** covers C3–C5 continuously, **Wide** covers C1–C7 and **Key** snaps C3–C5 to semitones. On a keyboard, focus the ribbon and hold Space. Left and Right move by semitones, Shift moves by octaves and Alt by tenths of a semitone in continuous mode. Home and End select the limits.
3. Use the internal clock. Choose **¼×**, **½×** or **1×**. Press **Record**, then touch the ribbon. The first contact begins an eight-position pass. The preview sounds by itself while recording. At 120 BPM, quarter speed gives four seconds to play a one-second phrase.
4. Slide while holding to change pitch without a new attack. Lift for silence and touch again to start a new note. **Finish** leaves the remaining time silent. The pass also finishes automatically. Escape or leaving the tab cancels the take.
5. Press **Play** at the project tempo. The trace below the ribbon plots time horizontally and pitch vertically. **Flux** toggles between the gesture and the saved synth pads. Pad volumes and drum parts remain in use. **Erase** clears only the selected ribbon. **Undo** can retrieve the previous take.

The gesture repeats every eight **local** positions of that unit. In Link, each instrument has its own turn. A skipped pad changes the active pad sequence while ribbon time keeps moving. A gesture does not continue across the end of a pass. The simulator stores pitch in cents and time at 96 ticks per quarter note, with 24 ticks per sixteenth. Movement within one tick coalesces into a single pitch and the shortest tap lasts one tick. These are design choices. KORG describes the ribbon ranges and Flux in its [owner’s manual, pp. 11–15](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=11).

## Shape the sound

Expand **Analog sound · LFO & drums** for the selected instrument. Start with Filter, depth 30%, a hold of 12 ticks and seed 309. Play twice, then change only the seed. Try a short hold on Pitch at low depth for a subtler effect.

| Control | Simulator behavior |
| --- | --- |
| Resonance | Emphasizes frequencies near the filter cutoff |
| Drive | Applies soft saturation after the filter |
| S&H depth and Target | A held random value moves cutoff, pitch or both. At full depth the ranges reach three octaves of cutoff and one octave of pitch in either direction. |
| Hold in ticks | Time between changes. At 120 BPM, 12 ticks last 62.5 ms. |
| Random seed | A number from 1 to 65535. The same seed and musical position reproduce the same modulation through rests and on later renders. |

The live preview uses Web Audio nodes and starts a new modulation cycle on contact. The rendered loop and WAV use a separate sample renderer with short smoothing ramps. Preview, playback and the two physical instruments can sound different. No filter or oscillator has been calibrated against either device.

## Arrange and export

**+ Copy** duplicates both panels, their ribbons, tone settings and the loop position. Edit the copy and enter an order such as `1 2 2 1`. Press Enter and turn **Chain** on. Each entry plays the saved 32-position window of its pattern. Each window starts fresh, with no carried notes or drum tails. Up to eight patterns share one tempo between 40 and 240 BPM. An order holds up to 16 entries. Deleting a pattern removes its occurrences and renumbers higher slots. Up to 32 edits can be undone in the tab.

**Save project** keeps the complete editable set, even patterns outside the order. **Open** accepts the original `monotribe-panel/1` and [all three set versions](live.md#save-the-performance). A basic single pattern can still save as the original format. A set stores the selected slot, chain switch, zero-based order and each pattern’s start, panel, analog settings, Flux events and any [controller lanes](motion.md) for A and B. Practice speed, ribbon range, MIDI port, undo history and playhead are session controls. Keep project files private and separate from Studio projects.

| Export | Use |
| --- | --- |
| Loop | Selected pattern’s 32 positions |
| Full cycle MIDI | Selected pattern from position one through one full phase cycle, including the eight-position gesture when active |
| Chain | One pass of the entered order, including repeats, regardless of the Chain switch. Event indices start at zero. |

WAV preserves the rendered mono sound. MIDI preserves attacks, gates, drum rolls, expression, CC automation and Flux pitch bends. The [DAW channel table](simulator.md#keep-a-project-or-take-it-to-a-daw) applies. A synth track with Flux sets bend sensitivity to ±48 semitones using RPN 0. Use an instrument that honors this range. The exporter starts a fresh note if a slide exceeds that range from the current key, and centers the wheel before returning to ordinary pads. MIDI omits the sound model, including sample-and-hold modulation. Keep the JSON and WAV alongside it.

## Follow a MIDI clock

Use the [HTTPS page](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) in a browser with [Web MIDI](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API), preferably current desktop Chrome or Edge. Internal playback, recording and file export work without MIDI permission.

1. Expand **MIDI sync** and choose **Enable MIDI input**. Grant access, then select the clock source. The clock listener follows one input. Note monitoring and sequencer output are separate [opt-in controls](live.md#connect-a-keyboard-and-a-daw).
2. Send MIDI Clock at 24 pulses per quarter note. **Start** resets to the beginning. **Continue** resumes the retained position. The first clock pulse after either command starts playback. While stopped, Song Position Pointer selects a sixteenth within the repeating loop or chain. Six pulses advance one position.
3. Send **Stop** or stop locally. A 250 ms clock gap or a disconnected input stops playback. Clock pulses alone cannot restart it. Reselect a disconnected port and send Start or Continue. Choose **Internal clock** for a replacement take or **Overdub** to record on external clock.

Set the project tempo near the master tempo before starting. The clock follower estimates 40–240 BPM from recent timestamps. It corrects phase using playback rate and seeks again for large errors. Tempo changes can briefly affect pitch or introduce a gap while a new buffer renders. Exports always use the project tempo. Tests use simulated ports. Real device latency and analog SYNC behavior remain unmeasured.

## Verify a set

Save **Monotribe-set.json**, then export **Chain event trace** from the same set. From the repository root with Python 3.12 and Node 24, substitute the actual private file paths.

```console
python -m pip install -r bass/requirements.txt
python -m monotribe.flux Monotribe-set.json --chain --compare Monotribe-chain.json
python -m monotribe.flux Monotribe-set.json --compare Monotribe-trace.json
node recovery/monotribe_performance.cjs Monotribe-set.json reopened.json
```

The second comparison needs **Loop event trace** from the selected pattern. For an original panel, use the [panel checks](simulator.md#verify-your-own-loop). The example chain has 96 positions and 128 frames because both units play through the middle 32 positions. The trace checks musical events. [Comparing project files](../recovery/monotribe_performance.md) also covers settings, disabled gestures and unused material.

The [70-byte Thumb program](../firmware/ribbon.s) advances a pitch and gate counter for all 192 ticks. Its four-byte output records pitch, remaining gate and a state for silence, attack, pitch change or sustain. The browser checks each enabled ribbon against [independent expansion](performance.js). [Unicorn](flux.py) verifies both ribbons in every stored pattern, including inactive material. Program SHA-256 is `500bb46caa2938a3133b1a29d406dd52b7db716bbe872db6434ed9c699ac5b1f`. The host combines these events with the [pad program](../firmware/tribe.s), controls playback and synthesizes sound. Both programs are original simulator code. No KORG image is loaded and no device can be restored from these exports.
