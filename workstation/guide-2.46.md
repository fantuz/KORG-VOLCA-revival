# Studio 2.46 · Play Keys and BEATS together

[Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Keys Solo](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) · [BEATS Solo](https://fantuz.github.io/KORG-VOLCA-revival/beats.html) · [Recording a take](guide-2.44.md#capture-a-take)

## Combine two takes

1. Save a take in each Solo instrument. Use the same number of bars to hear both throughout. Offline, open `keys-solo.html` and `beats.html`, then `studio.html`.
2. In Studio, **Open** the take whose tempo you want. Stop playback and choose **Compare take → Add take…**. Pick the other take file.
3. Read the scene list before confirming. Keys replaces one row. BEATS replaces all ten drum rows. This includes grid edits and parameter locks in those rows. **Cancel** leaves the song unchanged.
4. Leave **Use Solo sound for both instruments** on to hear the captured patch and kit. Use **Append missing scenes** to add absent letters to the end of the arrangement. Existing letters keep their order and repeats. Confirm the import, close the panel and press **Play**.
5. Reopen **Compare take**. Select **Keys** or **BEATS** to change that instrument's sound, movement and timing independently. Use **Undo** if the combination is wrong.

Both takes begin in A, one bar per scene through H. Studio follows the project's tempo. A shorter source does not automatically repeat under a longer one. Rows beyond the affected range remain available for the rest of the song. Check the arrangement if it starts somewhere other than A. Detailed timing follows the take until you edit the corresponding grid or choose **Use grid in Studio**. Grid timing can merge close hits, shorten chords or skip a mute cut.

**Replace take…** replaces just the chosen file's instrument. A shorter replacement clears the previous take's remaining rows. It resets that instrument's curve edits, freeze and timing choice. The other take and its curve edits survive. Keep a copy of your project before replacing material.

## Edit a curve

Try Keys cutoff on a sustained chord or BEATS depth on repeated drum hits. Select the instrument and choose a parameter under **Automation**.

| To | Action |
| --- | --- |
| Change a point | Drag it, or select its number, enter **Time (ms)** and **Value**, then **Apply**. A drag stops at adjacent points. |
| Add a movement | Set the time and value, then **Add point**. If the time is occupied, Studio tries halfway to the next point or end. |
| Remove a change | **Delete point** removes the selected point. Delete all points to keep the opening value for that parameter. |
| Start over | **Reset curve** restores one recorded lane. Undo and Redo include changes to the rest of the project. |
| Hear the opening settings in the arrangement | Untick **Play movements** for that instrument. Tick it again to hear edits. |

The dashed trace is the recorded lane. Values hold until the next point. Numeric values run from 0 to 100, and switches use their named choices. Times are relative to the capture at its original tempo, with 0.001 ms precision. Studio allows up to 2,048 control events per instrument, including unchanged lanes.

## Compare a loop

Turn on **Loop** and switch previews. Each starts the selected instrument again at its recorded tempo, without MIDI output. Close the panel to hear both instruments at song tempo.

| Preview | Notes and controls |
| --- | --- |
| Original | Captured performance and untouched controls |
| Edited | Captured performance and your project curves |
| Frozen | Captured performance and opening controls |
| Grid | Sequencer rows with current movement or freeze choice |

## Keep or export the result

- **Project** and **Project MIDI** retain both original sources, routing and edits. Use Studio 2.46 or later to reopen a pair or edited curves. A standard MIDI player will not recreate the synth or kit from project metadata.
- **Take** and the patch or kit download apply to the last selected instrument. They return the captured source. For an edited sound outside Studio, render audio.
- **Solo sound** applies to Play, rehearsal, shows, WAV and stems. Select **Studio sound** to use Studio voices or samples instead. The mixer still controls each drum part. Live Solo playback requires AudioWorklet.
- WAV includes the Studio mix effects. Dry group stems keep each instrument's internal processing and omit master effects. A seek or loop jump can recover held Keys notes, current controls and mute state. It cannot recreate earlier echoes, ringing drums or effect history. Render from the start for continuous tails. See [rendering details](guide-2.45.md#render-audio).

Only one take per instrument fits in a project. Bass and MONOTRIBE Solo remain separate players.
