# Studio 2.41 · Two instruments you can play directly

[Play VOLCA Bass Solo](https://fantuz.github.io/KORG-VOLCA-revival/bass.html) · [Play MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/)

## Start playing

Open either page or use its button in the Studio footer. The offline ZIP includes `bass.html` and `solo.html`. On the 2.41 Windows and Linux clients each opens in its own window. Both are monophonic Web Audio instruments. They run independently of the transport. AU and VST hosting are outside this edition.

1. Start at a low listening level. Hold **A**, press **S** and lift **S** to return to A. Use **Z** and **X** to change the keyboard octave. Drag across the keyboard in **Narrow** or **Wide** for continuous pitch. Wide ignores the octave setting.
2. Drag a knob vertically or horizontally. Shift makes smaller moves. The arrow keys work after focusing a knob. Double-click to reset one setting. Choose **Panic** or press **Esc** to release all local voices.
3. For MIDI, use desktop Chrome or Edge over HTTPS. Select **Enable MIDI**, choose one input and match the channel. Both start on channel 1. A sustain pedal and ±2-semitone pitch wheel work on both. Neither instrument sends MIDI. Choose different input channels if the same controller is open in two tabs.
4. **Save** downloads a patch with the current sound controls. It omits device details, held keys and channel numbers. Each instrument refuses files meant for the other. Existing 2.40 MONOTRIBE patches open with Warmth at zero. Keep the originals to use with 2.40. New MONOTRIBE files use version 2 of the format.
5. If the input disconnects, local notes clear. Select the returning device manually. After sleep, re-enable MIDI. In [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) a disconnected external receiver may still hold a note when the queue deadline has passed. Check that instrument separately.

## VOLCA Bass Solo

Start with **Copper stack**. Press **3** to drop the sub oscillator, then **2** to isolate the first saw. Bring the second saw back and turn its pitch slowly above zero. Listen for beating. Try **Acid slide** and overlap two notes, then return Slide to zero and repeat.

| Control | What it changes |
| --- | --- |
| VCO 1–3 | Choose saw or square for each oscillator. Buttons or keys **1–3** mute and restore individual oscillators. Tune from −1,200 to +1,200 cents. A fifth is about +702 cents. |
| VCF | Cutoff and Peak shape a two-pole resonant low-pass filter. EG int sets envelope movement. Drive adds input saturation. |
| LFO | Set rate and intensity, choose triangle or square and route it to pitch, cutoff, amplitude or a combination. |
| Envelope and VCA | Gate follows held notes. EG also shapes volume. Sustain holds the envelope after attack. With Sustain off, decay starts after attack. |
| Slide | Nonzero slide joins overlapping notes without restarting the envelope or LFO. At zero, a new press triggers them. |
| Octave | At 16′ MIDI plays at concert pitch. Other settings transpose incoming notes. All 16 channels are available. |

KORG documents the [Bass controls](https://cdn.korg.com/us/support/download/files/c8dc45a2465c108921a3bfbcf71e6386.pdf#page=1) and [MIDI messages](https://cdn.korg.com/us/support/download/files/5b722ac465bb10f1907528e571968f4e.pdf#page=1). The standalone instrument plays the three VCOs from one note stack. For independent sequence lanes use Studio. The tuning curve, modulation ranges, response to velocity and drive are software choices.

| Bass MIDI CC | Assignment |
| --- | --- |
| 5, 11 | Slide and level |
| 40 | Octave |
| 41, 42 | LFO rate and intensity |
| 43, 44, 45 | Oscillator tuning, centered at value 64 |
| 46, 47, 48 | Attack, decay/release and filter envelope amount |
| 49 | Hardware sequencer gate time. Solo holds to Note Off and ignores this CC. |
| Extra Solo controls | CC 1 depth, 7 level, 64 sustain, 71 peak, 74 cutoff |

## MONOTRIBE Solo

Select **Amber bass** and hold a note. Compare Warmth at 0 and 70 at the same level. Warmth adds slow pitch drift, asymmetric saturation and extra damping when the filter is driven hard. Drive controls the input gain independently. Zero Warmth keeps the earlier filter path. Use **1–3** for kick, snare and hat. Channel 10 is reserved for drums. The [2.40 playing guide](guide-2.40.md#midi-input) lists the MIDI controls.

### Compare two recordings

Open **Compare MONOTRIBE A and B**. Choose two dry PCM WAV files of the same test, 1.4–6 seconds each, up to 8 MiB per file. The page decodes the first channel at 48 kHz. It measures locally and displays A, B, a fixed software reference and B minus A. The reference uses Warmth 47 and zero Drive and modulation depth. The active patch is unchanged. Use **Clear files** after review. No files are uploaded or added to the project.

| Test | Matching input | Readout |
| --- | --- | --- |
| Attack rise | Hold a 220 Hz triangle with Attack, fully open filter and no resonance. | 10% to 90% rise in 10 ms RMS windows. |
| Octave slide | Use Gate and a clean continuous triangle. Change from 220 to 440 Hz exactly 0.5 seconds into the clip. The reference uses Glide 36. | Time from the change to 90% of the pitch interval, estimated over four periods. |
| Noise peak | Use high noise, a low 55 Hz triangle, Cutoff 51 and Peak 90 on the reference scale. | Strongest band from 300 to 1,800 Hz in 15 Hz steps. Harmonics can shift this estimate. |

Match gain, trim and waveform before comparing. The readings depend on recorded signal quality and knob positions. A spectral peak does not establish the filter's electrical cutoff. These original models have no measured calibration against a physical unit.

## Compare private preservation reviews

From **Set lists → Check a saved set and instrument records**, open the set and private inventory. Optionally add its matching startup checklist. Record only observed startup behavior. Choose the actual observation date and save a private review. It contains seven aliases and status values for working, saved and startup observations. It contains no songs or recordings.

Choose **Compare two reviews** and select files from different dates. Studio sorts the dates and shows the transition for each status. Expand each unit to see numbered positions. A later unknown leaves prior evidence unresolved. A mismatched alias or malformed file leaves the previous comparison intact. Keep records for the two MONOTRIBEs separate. These checks cannot establish a physical restore.

## Rehearsal and Windows recovery

A [whole show](guide-2.40.md#rehearse-several-sets) now reports elapsed wall time and elapsed audio time separately. The wall clock includes pauses. Check both even when every marker arrives.

Windows recovery rechecks the source after copying the application. A busy source leaves a partial staging tree. Preserve it and the original snapshot. Retry into a fresh destination after closing other readers. Never launch a partial application.
