# Three things to try in Studio 2.27

You can try all three without connecting an instrument. Save the current song or simulator set before loading a demo.

## Hear the performance before any Studio edits

1. [Open Ribbon Relay](https://fantuz.github.io/KORG-VOLCA-revival/#ribbon), choose **Load**, then **Play**. Two linked parts trade phrases across the 1 → 2 → 1 arrangement.
2. Stop Studio. Open **Monotribes → Live original** and press the small audio player’s play button. Select **Pattern 2** to hear four seconds of just that pattern. The saved version uses the simulator’s own tempo, patch, drum and modulation settings.
3. Return to the song, use **Synth motion** to change a level and listen again. The two versions stay separate. **Save Live set** recovers both units, even a silent one. **Save WAV** exports what you selected in the preview. [Check the saved performance](../recovery/monotribe_original.md).

![Original performance preview with both synth patches and the twelve-second chain](original-2.27.png)

## Cue the second pattern without stopping

[Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html), load **Try Flux demo** and press **Play**. Tap **02 P2** to bring both units in together. **03 P1** returns to linked playback. The two P1 buttons lead to different places in the saved order.

<img src="scene-2.27.png" alt="A second pattern queued for the ninth step in the mobile view" width="354">

Use **Turn** for the next eight-step boundary or **Pattern** for 32. The status gives the actual target step. Late taps and an armed overdub can defer the change. Cues are temporary. Save a new order in the pattern editor if you want it on the next playback. [Read the scene guide](../monotribe/scenes.md).

## Separate jitter from a consistent delay

Open **MIDI notes & clock out → Input calibration → Measure input jitter** and choose **Try example**.

![Synthetic 120 BPM clock with 0.19 ms interval jitter, a 6 ms browser dispatch figure and notes four milliseconds behind the clock](jitter-2.27.png)

In this example the clock intervals are close together. The browser handles some events several milliseconds after their timestamps. The notes arrive a consistent four milliseconds after the reference clock. Those are three different measurements. Applying the dispatch delay as a correction would move the notes too far.

For a real comparison use a programmed straight sequence with clock and notes on the same input. Review the suggestion and repeat the capture before adjusting a profile. The meter never changes an offset itself. [Read the calibration guide](../monotribe/calibration.md#measure-input-jitter).
