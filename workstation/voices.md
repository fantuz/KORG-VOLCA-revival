# Four new sounds for your patterns

[Open Glass Arcade](https://fantuz.github.io/KORG-VOLCA-revival/#glass) and choose **Load**, then **Play**. The link opens the set list first so you can keep your existing draft. Offline, choose **Try Glass Arcade** in the footer and confirm before replacing the song. The eight-bar example runs at 112 BPM. No MIDI port or instrument is required.

![Glass Arcade with NuBass on Bass VCO 1, FM Bell on VCO 2 and FM Electric on Keys](voices.png)

## Change the sound without rewriting a pattern

1. Choose a part using its name on the left of the sequencer. **Sound** offers pitched sounds for melody parts and percussion for drum parts. The part keeps its length, steps, pitches, chords, locks and MIDI assignment.
2. Stop playback and use the **speaker** next to Sound. This auditions the selected step locally. On an empty step it plays a single test note without writing it. Check the part level, master level, mute and solo if it is silent.
3. Start playback. Change Sound to hear the new choice on future attacks. A second line under the part name identifies the selected voice. Try the three tone controls and **Lock tone** for a change on one step.
4. Choose **Original** to return to that part’s Studio sound. Undo and Redo work for a sound change. The choice applies to that part in all scenes.

| Sound | Try in Glass Arcade | What to listen for |
| --- | --- | --- |
| FM Bell | Bass + Keys → VCO 2 | A high, glassy response to velocity. Change Color for the modulation and Decay for the tail. |
| FM Electric | Bass + Keys → Chords | A softer electric keyboard attack. Solo the chords and change Color, then alternate chords and single notes. |
| NuBass | Bass + Keys → VCO 1 | A resonant bass with a driven lower voice. Compare the brighter locked step 12 with step 1. |
| Drum Resonator | Beats + Kick → Low tom or Closed hat | Decaying metallic tones change with the drum lane. Compare two lanes at the same velocity. |

The software sounds are original Web Audio designs inspired by [Volca FM](https://www.korg.com/us/products/dj/volca_fm/), [FM2](https://www.korg.com/us/products/dj/volca_fm2/), [NuBass](https://www.korg.com/us/products/dj/volca_nubass/) and [Drum](https://www.korg.com/us/products/dj/volca_drum/). They use Studio’s own synthesis and controls. Hardware patches, samples, firmware, SysEx and bit-accurate emulation are outside this feature.

## Use your own Volcas

[Rehearse a five-Volca setup](devices.md#rehearse-five-volcas-without-connecting-them) for Bass, Keys, Beats, Kick and original FM. Choose **MIDI → Output** to route notes separately. For Glass Arcade, route VCO 2 to the FM, VCO 1 to Bass and Chords to Keys. The external instruments use their current patches. Changing the local Sound does not select a hardware program. Record external audio separately.

## What travels with the song

**Save project**, **Full library**, [sets](setlist.md) and [Project MIDI](midi.md) keep Sound. Plain Sequence MIDI contains the performance data. [WAV and stems](rendering.md) use the software instruments and retain the original part and group names. A Scene sketch is a partial legacy export.

Studio 1.6 opens older projects without changing their voices. Older Studio versions can reject files using new sounds. Keep a copy of the original, or choose Original on every changed part before saving a separate copy for 1.5. Hardware routing and controller maps stay local.
