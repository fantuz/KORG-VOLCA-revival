# Edit FM and Modular sounds

[Open Prism Circuit](https://fantuz.github.io/KORG-VOLCA-revival/#prism), choose **Load**, then **Play**. Offline, choose **Try Prism Circuit**. Listen to VCO 1 for Modular, VCO 2 for FM Bell and Keys Chords for FM Electric. Save a copy of your draft before replacing the song.

## Try a patch

1. Stop playback and recording. Select a pitched lane. In **Sound**, choose **FM Bell**, **FM Electric** or **Modular**, then **Edit patch**.
2. Choose a Studio preset and change one control. **Audition** plays the selected pitch for just over a second using the part’s tone, effects and levels. An empty step uses the usual pitch for that part. Check mute, solo and levels if it is silent.
3. **Apply patch** replaces this part’s sound in every scene. Future notes use the patch. Undo and Redo work in the main editor. **Cancel** or Escape discards the editor preview.
4. To return to the selected voice’s starting sound, choose **Edit patch → Use original**. FM Bell and FM Electric recover their [original Studio voices](voices.md). Modular returns to Tidal glass. Selecting a different Sound also clears the applied patch.

Opening an unedited FM voice offers a four-operator starting preset. Auditioning it can sound different from the unedited voice. The change reaches your song only after Apply.

## Four-operator FM

![FM editor with four operator rows and three operators modulating the first one](fm.png)

Each operator produces a sine wave. The algorithm determines which operators reach the output directly and which change the frequency of another oscillator. The arrow beside the operator shows its destination.

| Algorithm | Routing | Try this |
| --- | --- | --- |
| Three into one | Operators 2, 3 and 4 each modulate 1 | With Silver bell, lower operator 2’s level to soften the metallic strike. |
| Two pairs | 2 modulates 1 and 4 modulates 3 | With Copper tine, change operator 3’s ratio from 2.01 to 2 to hear the difference in tuning. |
| Chain | 4 modulates 3, then 3 modulates 2, then 2 modulates 1 | With Hollow reed, increase operator 4’s level gradually. |
| Parallel | All four operators reach the output | With Soft organ, isolate operator 1 by reducing the other three levels to zero. Add overtones one at a time. |

**Ratio** multiplies the played frequency by 0.25 to 12 in steps of 0.01. A ratio of 2 plays one octave higher. **Level** sets output volume or modulation depth, depending on the operator’s destination. **Attack** sets the rise in milliseconds. **Decay** sets the fall toward a sustained level. Short gates constrain both. The part’s Decay scales the fall and release, while Color and note velocity shape modulation. Cutoff filters the result. Setting every output operator to zero silences the patch.

## Modular · Experimental

![Modular editor with the LFO routed to Fold and the falling envelope routed to Pitch](modular.png)

Start from **Tidal glass**. Choose a triangle, sine, saw or square oscillator. Set the pitch ratio and **Fold** to reshape its peaks. The part’s Color also changes the drive into the wavefolder.

Each of the two cords connects a **Source** to a **Target**. Zero depth disconnects a cord. Negative depth reverses the direction. Both cords may share a source or target. Each note starts a fresh modulation cycle.

| Source | Control | Example |
| --- | --- | --- |
| LFO | A sine wave at 0.1–16 Hz | Choose Wire tremolo and route the LFO to Level. Try 4 Hz, then 8 Hz. |
| Envelope | A one-way fall over 20–2,000 ms | Choose Sub sweep and route the envelope to Pitch. Try positive and negative depth for opposite bends. |

Targets are **Pitch**, **Fold**, **Filter** and **Level**. Try **Uneven orbit** for slow pitch movement against a changing filter. On a short step you may hear only the beginning of the motion. Hold a note, increase Gate or use a longer chord to hear more.

## Store and share

- **Save locally** stores the current preview using the Name field. Select it later under **Preset → On this device**. The FM voices share a bank and Modular has its own. Each holds up to 64 names of 1–40 characters. Saving the same name asks before replacement.
- **Delete** asks before removing the selected local preset. It leaves applied songs unchanged. Saving and deleting presets are independent of Apply, Cancel and song undo.
- Local presets belong to this browser profile or desktop installation. If local storage is blocked, you can still apply a patch and save the song.
- Apply before saving. The project holds the sound parameters independently of the local preset name and bank. Studio 1.7 can restore the patch from a saved project, set or Project MIDI. Older editors may reject these files. Plain MIDI carries the performance. [WAV and stems](rendering.md) capture the sound.

These are original Studio software instruments. Audition uses local audio and sends no MIDI. The editor does not read, write or emulate KORG hardware programs, patch cables or firmware. Use the separate [live output profiles](devices.md) to send notes to your instruments.
