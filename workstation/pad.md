# Play the XY pad

Select a Volca Bass VCO, Volca Keys or either Monotribe synth and open **XY pad**. You can switch parts in the dialog. A drum selection leaves the last synth selected.

1. Try **Minor**, root **C**, octave **2** on Bass. Press near the bottom left. Drag up to raise the level and right to climb from C2 to C3. Release to stop. The pad plays one voice, even on Keys.
2. Pick **Major**, **Minor pentatonic** or **Chromatic** to change the available notes. Each column plays one pitch. Choose **Glide** to bend continuously. The readout shows the nearest note and the offset in cents.
3. For keyboard control, focus the grid and hold **Space** or **Enter**. The left and right arrows move one column. Up and down adjust the level by five percentage points. Release the key to stop. The arrows also position the cursor before playing.

![XY pad with continuous glide on Monotribe A](pad.png)

## Improvise over a set

Start playback, then open the pad. By default you hear the synth through a separate dry monitor at a reduced level that follows Master. It uses the part's base tone controls and bypasses mutes, solo, effects and recording. Step locks do not apply.

To capture the pad, start **Record set** first. Open **XY pad**, enable **Include in mix & live take** and play. The pad now follows the selected track's level, pan, send, mute, solo and master processing. Close the pad, finish recording and save the WAV. Each time you open the dialog the pad returns to dry monitoring.

The pad sends no MIDI, requests no device access and writes no notes, even with Overdub on. Existing playback routes keep running. Project files and offline renders omit these gestures. A held note releases when you change the controls, close the dialog, stop playback, lose focus or cancel a touch. A single gesture lasts up to one minute. Existing delay tails can continue in the mix.

## Verify locally

Run `node --test workstation/test_pad.cjs` to check pitch, level, oscillator movement and release. With Playwright and Edge installed, run `node workstation/test_pad_ui.cjs studio.html` to test gestures in a muted profile. The test records two takes over an empty sequence. It checks that the monitor leaves the take silent and the mix route produces a signal.
