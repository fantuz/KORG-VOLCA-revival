# A/B rehearsal and metronome

## Listen to one phrase

1. In *Night Transit*, turn on **Chain**. Play to a transition, pause, then open **A/B loop** and choose **Use playhead**. You can also enter the start bar and step directly. With Chain off, the range repeats the selected scene.
2. Pick a length in quarter notes or enter 1–64 sixteenth steps. **A** is the first step and **B** is the last step you hear. Tap a column to move B. The values above the strip show both bar.step positions and the total time. A selection that passes the end wraps to the beginning.
3. Press **Play loop**. The orange outline marks the current step. Letters mark the first step of each bar. The six rows show attacks on Bass, Keys, Monotribe A, Monotribe B, Beats and Kick. The strip follows the version you hear.
4. **Stop loop**, change the range or close the window to end rehearsal. The main playhead and edits stay in place.

![A loop from bar 1 step 12 through bar 3 step 1, crossing 3/4, 7/8 and 4/4](rehearsal.png)

The example above uses a 3/4 opening bar at 120 BPM. A change to 150 BPM falls halfway through step 12. The next bar is in 7/8. Bar 3 returns to 4/4 at 120 BPM. The 16 selected steps last 1.6375 seconds. The display rounds to milliseconds.

## Compare two versions

Choose **Pin reference** before editing. Close the window, try a different rhythm, change the tone or mute a part, then reopen **A/B loop**. Choose **Reference** to hear the saved version, **Current** for your edits or **Alternate** to hear one pass of each, starting with the reference. You can also switch while listening. Both versions use the current scene order, tempo map, meter and cue. The reference keeps its own patterns, instrument settings, linking, effects and mix.

The reference lives in this tab. **Clear**, a different project or reloading the page discards it. Switching versions only changes what you hear. Use **Undo** or a saved project to restore edits.

Rehearsal needs a paused or stopped transport, a finished recording and no incoming clock following. It uses a separate stereo preview and sends no MIDI. Each pass starts with the loop positions and conditions for that cue, including short rows and linked Monotribes. The preview plays new attacks from A, omits already ringing notes and fades the first and last three milliseconds to soften the cut. Delay tails stop at the boundary. The loop is for listening only. It does not change your song or export range.

## Monitor the beat

Toggle **Metronome** below the transport or in the loop window. The slider sets an independent monitor level, even with Master down. The orange downbeat sounds higher. Mint pulses mark the other beats. A bar of 3/4 has three quarter-note clicks and 7/8 has seven eighth-note clicks. Tempo changes are integrated between clicks. A short selection containing no beat boundary has no click.

The metronome is off at startup. It uses the main transport during playback and recording, and the exact loop duration during rehearsal. It feeds the listening output directly. The recording bus, rendered audio and MIDI files stay clean. The click and A/B settings are local to this session.

## Verification

Run `node --test workstation/test_rehearsal.cjs` for tempo, meter, loop phase and waveform checks. The muted browser test `node workstation/test_rehearsal_ui.cjs studio.html` compares an audible reference with muted edits, checks cancellation, and records an empty 7/8 project with the click on. Both the live take and exported WAV must contain only zero samples.
