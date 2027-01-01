# Studio 2.51 · From a Rack performance to a song

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Play FM Solo](https://fantuz.github.io/KORG-VOLCA-revival/fm-solo.html) · [Open MIDI Rack](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) · [Record nine strips](guide-2.50.md#record-the-rack) · [Results](results-2.51.md)

## Play FM without a project

Open **FM Solo** in a desktop browser, or open `fm-solo.html` from the extracted browser ZIP. The FM strip in Studio’s MIDI Rack uses the same panel. The older [Studio FM editor](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo) remains available for scene-based FM takes. Both read six-operator Studio FM patches. A standalone recording uses the Rack take format.

1. Tap a key or play A W S E D F T G Y H U J. Use **Octave** for the on-screen and computer keyboards. MIDI input keeps the original note numbers.
2. Choose a patch and routing. Blue **OUT** dials set audible operator levels. Orange dials feed the operator shown below each control. Drag a dial vertically, double-click to reset, or focus the slider and use arrow keys. Open **Operator tuning & envelopes** to change ratios, attacks and decays. These settings apply to new attacks.
3. For external control, choose **Enable MIDI** and a named input. FM starts on channel 4. Use CC 41 for velocity or [MIDI Learn](guide-2.49.md#learn-a-knob) for operator levels. The synth uses its own velocity control. The MIDI file keeps incoming note velocity. Sustain holds incoming notes. The fourth simultaneous note replaces the oldest.
4. **Record & replay** starts on the first accepted event. Preset, routing and envelope settings lock during recording. Level and velocity movements remain recordable. **Save take** retains timing and patch. **Save patch** keeps the voice alone. **Panic** stops playback and releases notes.
5. **Full screen** enlarges the panel in all nine Rack strips and the independent FM, Kick, NuBass and Drum players. Escape or **Exit full screen** returns to the panel. The player can fill its window when native fullscreen is unavailable.

These are original models. The [original instrument](https://www.korg.com/us/products/dj/volca_fm/) inspired the FM voice count and performance controls. Studio offers four routing graphs, no factory sounds, SysEx transfers or hardware patch compatibility. Six-operator Studio files are distinct from hardware programs.

## Place parts

1. In Studio, choose **Arrange**, enter a chain such as `ABA`, set tempo or meter changes and apply it. With Chain off only bar 1 is active.
2. In **MIDI Rack → Record & replay**, record a pass or choose **Open take**. Check the parts under **Song layers**. These boxes are separate from the recording arms and the Play/Save selection.
3. Choose the starting bar. Review the time available, then **Place selected parts**. Each placement adds sound alongside the grid. For example, place Keys and FM on the second A at bar 3. Place Kick on bars 1 and 3 by adding it twice. Repeated scene letters stay independent.
4. Each new placement stores the full working take for **Recall from project**. Every clip also retains the raw selected parts. **Recall** on a clip opens that selection for audition or editing. Adding another placement layers both copies. Remove the earlier clip to replace it. **Move here** uses the chosen bar without changing relative musical offsets.
5. In **Arrange**, select a layer to jump to its starting bar. **Remove** leaves the grid and the most recent stored take intact. Close the Rack and use Studio **Undo** to reverse a move, removal or placement. Save the project before closing.

The placement uses the destination tempo map to convert elapsed microseconds to musical offsets. A later tempo edit preserves those offsets and resynthesizes at Play. After a tempo or chain change, stop and restart to prepare the entire song. Input clock changes during playback can change the pitch of the prepared slices. A placement ends at the song boundary. Shortening a chain hides later clips until you extend it. A/B playback uses the selected rehearsal speed. Rendering long takes can take time.

| Rack sound | Shared mixer strip and dry stem |
| --- | --- |
| Keys | Keys chords |
| Bass, FM, NuBass | Bass VCO 1, 2, 3 respectively |
| MONOTRIBE A and B | Corresponding synth |
| BEATS, Drum | BEATS kick and snare respectively, one entire kit per strip |
| Kick | Kick bass drum |

Mute, solo, pan and level affect both the placed sound and existing grid on the same strip. A placement has its own patch. The older **Replace Kick row** still projects its first bar and changes the grid. Using both operations on the same part can double the sound.

### Kick motion

Choose two points on the same control. Select the earlier one and press **Ramp to next**. The editor writes a linear series of ordinary stepped points with up to one step per integer value. **Undo edit** recovers the prior take. Place the edited version to hear it in a song. **Compare dry hit** estimates pitch and cents in three windows from one isolated WAV and the first Kick hit. The sign is recorded pitch relative to the model. Sparse or unstable windows show a dash. This is an estimate. No physical reference recording ships with Studio.

## Save and export

| Destination | Contents |
| --- | --- |
| Save project or Project MIDI | Grid, current stored take, independent placements, patches and timing maps. Older versions can reject the new fields. Keep original files. |
| Sequence MIDI from Studio | Tempo and time signatures, notes, mapped CCs, sustain and bend. Format 1 adds named Rack tracks for audible placements. Format 0 merges them. Choose 960 PPQ for detailed offsets. Reassign overlapping channels to separate DAW destinations. Patch and software-only effects need audio exports. |
| Rack MIDI button | Just the selected raw performance at its file tempo. Use the Studio export for song timing. Split Drum input is normalized to six software pads on the selected file channel. |
| WAV, group and part stems | Placed audio on the shared strips above. A stem combines grid and placed audio on that strip. The original take remains available separately in the Rack. |

Rack playback is local. It sends no extra notes to live MIDI outputs. Limits apply to all placements together. Keep within 32 clips, 224 part instances, 32,768 recorded events and 4 MiB per project. Embedded Project MIDI has a separate 1 MiB metadata limit. Save JSON plus sequence MIDI if it is exceeded. Each rendered part may span up to 120 seconds and all prepared parts including tails up to 1,120 seconds per show. Slower rehearsal or tempo changes can exceed those bounds. Use a shorter selection or fewer layers.

## Use split Drum input

On [Drum Solo](https://fantuz.github.io/KORG-VOLCA-revival/drum.html) or the Drum strip, choose **Split input · Ch 1–6**. Each channel plays one part regardless of key. Use an input with those six channels free. Studio refuses conflicts. The ordinary channel menu sets the file channel during split input. In the Rack, **Save rack** keeps this setting using a version 3 setup. Version 1 and 2 setups still open in single-channel mode. Re-select the input after loading. The independent player's patch and the Learn profile do not store split mode.

The [KORG split receive chart](https://cdn.korg.com/us/support/download/files/aa0a404eb2b0fa59873677d825cc272e.pdf) lists both individual and combined layer controls. Studio translates combined CC 16, 19, 22, 25, 28, 31, 48 and send 103 by part, plus shared 116–119. It leaves layer-specific controls unmapped. Fingerprints retain the incoming channel and CC. Learned assignments on split Drum use translated software CCs.

For a modified instrument and Roland interface, use one labeled input at a time. Save two [observations](guide-2.50.md#compare-hardware-observations) with the same duration, port, channel and clock conditions. On each pass move one control slowly from minimum to maximum and back, then repeat without movement. Label clock-on and clock-off passes separately. Keep original reports private. A receive chart cannot confirm what an OUT modification emits.

## Check Mac timing

In **MIDI → Test**, open **Clock rehearsal**. With transport stopped and MIDI disconnected, run 7.5 seconds in Playback then Interactive. Repeat at 60 seconds in Interactive then Playback. Keep workload, sample rate, foreground state and output fixed. After all four runs, the panel shows wall time minus audio time for both durations under each buffer. A repeat replaces that entry. The comparison stays local and leaves the normal output setting unchanged. Review late voices, restarts and clock gaps alongside probe counts. The software clock is independent of speaker and cable delay.
