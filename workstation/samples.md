# Make a ten-part sample kit

Studio plays one-shot WAV sounds on the ten Beats lanes. The kit follows your project across scenes. You can use it without MIDI equipment and without connecting to the internet.

![Sample kit editor with a highlighted waveform, trim points and gain](kit.png)

## Replace a sound

1. Stop playback and recording. Open **Sample kit**. The editor selects the current Beats part or starts with Kick. Try **Prism Circuit** for a project with synthesized example clips.
2. Choose a slot and select **Load WAV…**. The highlighted region is the audio you will keep. Files are read locally. A slot labeled **Synth** still uses its built-in sound.
3. Set **Start** and **End** in milliseconds. Start with the transient just inside the highlighted range. The controls move the opposite boundary as needed to keep the selection between 5 and 1,000 ms.
4. Set **Gain** from 0% to 200% and choose **Audition**. The preview uses the master level and fixed velocity 100. It bypasses the track mix and sends no MIDI. Lower the level if several hits sound too loud together.
5. Edit more slots if desired. **Apply kit** commits all staged sounds in one undoable edit. Close the kit and press **Play**. Use **Beats + Kick** to place notes, set velocity and add stutters. Each trigger starts a new copy, so long samples can overlap. A scene change or Stop cuts active hits.

Use **Remove** followed by **Apply kit** to return a lane to its original Studio voice. Applying a clip replaces a custom Drum Resonator choice on that lane. **Undo** restores the prior kit and voice settings. Keep the source WAV if you might want a wider trim later.

## Save, share or leave audio out

| Command | What travels |
| --- | --- |
| **Save kit with audio** | A portable `Studio.kit.json` file containing the applied clips and gain settings. No song patterns, MIDI routes, original filenames or WAV tags. |
| **Open kit…** inside Sample kit | Loads ten slots into the editor for review. **Apply kit** replaces previously sampled slots, including removing old clips where the imported kit is empty. The note patterns stay in place. |
| **Save project**, **Full library**, **Save set**, **Project MIDI** | Choose whether to include trimmed audio, even for muted parts. A copy without that audio plays the original Beats sounds and leaves your working project unchanged. |
| Plain sequence MIDI | The musical events. Audio does not travel with these files. |
| [WAV and stems](rendering.md) | The rendered audio from the selected parts. A mixed WAV cannot restore a kit for editing. |

Applying stores the cropped, converted audio in the project and its local draft. **Download stored draft** preserves the complete recovery copy, including any clips. Open it and choose **Save without audio** before sharing if you want to exclude the audio. Keep a separate project or kit file for moving between browsers and desktop installations. Earlier Studio versions may reject projects containing audio. Share only sounds you have permission to distribute.

## Input and playback

Use a standard RIFF WAV file of up to **8 MiB** and **10 seconds**, with one or two channels at 8–96 kHz. Supported encodings are integer PCM at 8, 16, 24 or 32 bits and 32-bit IEEE float. Convert compressed audio or extensible WAV to ordinary PCM WAV first. Stereo channels are averaged, so opposite-phase material may become quieter. Studio stores the selected portion as mono 16-bit PCM at 22.05 kHz. The player uses short fades to reduce clicks. Sample gain and note velocity control the hit level. The track mixer still supplies level, pan and effects.

Use the separate [Volca Sample or Sample2 MIDI profiles](devices.md) to trigger a receiver. The instrument plays its own installed sounds. Studio does not write audio or firmware to hardware. The kit maps to the Beats lanes in order from Kick to Crash. Volca Kick remains an independent pitched part.
