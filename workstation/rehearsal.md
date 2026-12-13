# A/B rehearsal and metronome

## Listen to one phrase

1. In *Night Transit*, turn on **Chain**. Play to a transition, pause, then open **A/B loop** and choose **Use playhead**. You can also enter the start bar and step directly. With Chain off, the range repeats the selected scene.
2. Pick a length in quarter notes or enter 1–64 sixteenth steps. **A** is the first step and **B** is the last step you hear. Tap a column to move B. The values above the strip show both bar.step positions and the total time. A selection that passes the end wraps to the beginning.
3. Press **Play loop**. The orange outline marks the current step. Letters mark the first step of each bar. The six rows show attacks on Bass, Keys, Monotribe A, Monotribe B, Beats and Kick. The strip follows the version you hear.
4. Try **Speed** at **75%**. Choose **Prev beat** or **Next beat** to move the start, keeping the same number of steps. While listening, these controls restart the preview at A. **Stop loop**, editing the numbered fields or closing the window ends playback.

![A loop from bar 1 step 12 through bar 3 step 1, crossing 3/4, 7/8 and 4/4](rehearsal.png)

The example above starts on the last sixteenth of a 3/4 bar. The project tempo changes from 120 to 150 BPM halfway through that step. The next bar is in 7/8. Bar 3 returns to 4/4 at 120 BPM. At **50%**, the display follows the audible tempo from 60 to 75 and back to 60 BPM. The 16 steps last 3.275 seconds instead of 1.6375.

## Practice at a slower speed

Choose **50–100%** in five-point increments. Studio spaces the notes, gates, delay and metronome according to the slower timing map. It synthesizes the music at its original pitch. Both sides of a comparison use the same speed. Changing speed while listening prepares a fresh loop, so expect a short pause. Alternate starts again with the reference.

Close and reopen **A/B loop** to retain your speed for this project in this tab. Opening another project or reloading resets it to 100%. The main transport, playhead, project BPM, WAV and MIDI exports, and printed and CSV times stay at the original speed.

## Move between beats

The arrows move to the next or previous metronome click, even with the click muted. From a position between clicks, the arrows go to the boundary on the chosen side. They wrap at both ends. The keyboard shortcuts **←** and **→** work inside the dialog when focus is outside a numeric field, selector or slider.

Try [Evening set](https://fantuz.github.io/KORG-VOLCA-revival/#evening). **Load** *Cloud Atlas*, open **A/B loop**, enter bar 1, step 9, then turn on the metronome. Press **Next beat** twice. The cue moves from **01.09** to **02.01**, then **02.03**. A quarter note spans four steps in 3/4. The next bar uses eighth notes, so each click spans two steps. **Prev beat** reverses that path. The quarter-note length presets always count four steps per quarter.

## Compare two versions

Choose **Pin reference** before editing. Close the window, try a different rhythm, change the tone or mute a part, then reopen **A/B loop**. Choose **Reference** to hear the saved version, **Current** for your edits or **Alternate** to hear one pass of each, starting with the reference. You can also switch while listening. Both versions use the current scene order, tempo map, meter and cue. The reference keeps its own patterns, instrument settings, linking, effects and mix.

The reference lives in this tab. **Clear**, a different project or reloading the page discards it. Switching versions only changes what you hear. Use **Undo** or a saved project to restore edits.

Rehearsal needs a paused or stopped transport, a finished recording and no incoming clock following. It uses a separate stereo preview and sends no MIDI. Each pass starts with the loop positions and conditions for that cue, including short rows and linked Monotribes. The preview plays new attacks from A, omits already ringing notes and fades the first and last three milliseconds to soften the cut. Delay tails stop at the boundary. The loop is for listening only. It does not change your song or export range.

## Monitor the beat

Toggle **Metronome** below the transport or in the loop window. The slider sets an independent monitor level, even with Master down. The orange downbeat sounds higher. Mint pulses mark the other beats. A bar of 3/4 has three quarter-note clicks and 7/8 has seven eighth-note clicks. Tempo changes are integrated between clicks. A short selection containing no beat boundary has no click.

The metronome is off at startup. It uses the main transport during playback and recording, and the exact loop duration during rehearsal. It feeds the listening output directly. The recording bus, rendered audio and MIDI files stay clean. The click and A/B settings are local to this session.

## Verification

Run `node --test workstation/test_rehearsal.cjs` for tempo, meter, beat boundaries, loop phase and waveform checks. The muted browser test `node workstation/test_rehearsal_ui.cjs studio.html` compares an audible reference with muted edits, changes speed during playback, moves the cue rapidly and checks cancellation. It also records an empty 7/8 project with the click on. Both the live take and exported WAV must contain only zero samples.

In the isolated Bass test, the same note measured 65.37 Hz at full and half speed. At a project tempo of 40 BPM, the first echo crossed the test threshold at 1.132 and 2.257 seconds respectively. Those measurements include the onset of the rendered sound.
