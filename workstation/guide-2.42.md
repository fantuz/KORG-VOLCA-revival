# Studio 2.42 · VOLCA Keys Solo

[Play Keys](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) · [Bass](https://fantuz.github.io/KORG-VOLCA-revival/bass.html) · [MONOTRIBE](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/)

## Play your first chord

1. Choose **Sunlit brass**. Hold **A**, **E** and **G** together for A2, C3 and E3. You can also press the ribbon with three fingers. In the offline ZIP open `keys-solo.html`. The older `keys.html` is the motion comparison tool.
2. Add **Y**. The oldest note gives way to F3. Release Y to bring the oldest held note back. The three oscillators share one envelope, filter and amplifier. The screen shows the active keys. **Esc** or **Panic** clears held notes and delay memory.
3. Switch between **1** Poly, **2** Unison and **3** Poly ring while playing. The Mode menu has three more voices. **Z** and **X** transpose the computer keyboard. Drag a knob vertically or horizontally, hold Shift for fine control and double-click to reset.
4. Choose **Octave bell** and lift the key. Turn Feedback to zero to hear the same envelope without echoes. The time dial sets a continuously variable delay. Keep the listening level low when changing resonance or feedback.
5. **Save** downloads the current sound as a Keys voice file. **Open** accepts only a valid Keys sound. Neither action stores device IDs, held notes, a sequence or audio. Use Studio separately for arranging and recording.

| Voice | What you hear |
| --- | --- |
| Poly | Three sawtooth notes with independent pitch and one shared contour |
| Unison | Three sawtooth oscillators on the last note. Detune spreads them apart. |
| Octave / Fifth | Two oscillators at the root and one higher by 12 or 7 semitones |
| Unison ring / Poly ring | Square oscillators multiplied together on one pitch or on the held chord |

The [owner’s manual](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) describes the six configurations. The oscillator drift, detune curve, soft drive, filter damping, voice priority and filtered echo in this model are software choices. This is a standalone Web Audio instrument. No hardware tuning, DAW plug-in or firmware installation is required.

## MIDI input

Use current desktop Chrome or Edge over HTTPS. Select **Enable MIDI**, choose an input and match its channel. At 16′ the wheel bends by ±2 semitones around concert pitch. Each Solo window uses one input and sends no MIDI. Set different channels if you open several instruments. The MIDI keyboard can use all 16 channels for Keys and Bass. MONOTRIBE reserves 10 for drums.

| Keys CC | Assignment |
| --- | --- |
| 5, 11 | Portamento and level |
| 40, 41, 42 | Voice, octave and detune |
| 43, 44, 45 | Pitch envelope, cutoff and filter envelope |
| 46, 47, 48 | LFO rate, pitch depth and filter depth |
| 49, 50, 51 | Attack, decay/release and sustain |
| 52, 53 | Delay time and feedback |
| Extra Solo controls | 1 pitch depth, 7 level, 64 pedal, 71 peak, 74 cutoff |

The first six rows follow the [KORG MIDI chart](https://cdn.korg.com/us/support/download/files/d9a276cdfce7ff88c32a38ba6f3ba8aa.pdf#page=1). Voice and octave use six equally spaced software ranges. Repeated MIDI attacks on the same Keys pitch require corresponding releases. Channel changes clear the local pedal and notes. After disconnection select the returning device yourself. If audio is paused, choose **Resume audio** and play a fresh note. Events received during suspension are discarded to prevent a burst on wake.

## MONOTRIBE and Bass

On MONOTRIBE, hold **A** for a second and click **Compare dry · level matched**. The dry voice runs in parallel with Warmth at zero. The switch crossfades over 15 ms and matches recent RMS level within a gain range of 0.5 to 2. This approximates level matching, which can differ from perceived loudness. The saved patch is unchanged. Loading a patch exits comparison. For matched WAV measurements use the [2.41 guide](guide-2.41.md#compare-two-recordings).

On Bass, choose **Acid slide**. Overlap two notes, then release the first note before starting the second. Only the overlap uses Slide. The reference measures 90% travel in semitone space. A rearticulated note starts directly at the new pitch.

## Read a rehearsal report

**Prepare opening** also extends the rolling queue on an immutable show from 230 to 480 ms. The first second keeps its longer 950 ms lookahead. Live editing and external MIDI queues are separate. Each exported bar includes the original target and the following clocks.

| Field | Meaning |
| --- | --- |
| `wallMs` | Elapsed time at delivery to the page, including pauses |
| `audioMs` | Audio clock at the same callback |
| `renderedMs` | Observed audio frame relative to the audio start, including the lead-in |
| `shiftMs` | Change to the planned bar relative to its original target, including frame rounding |
| `errorFrames` | Signed difference between the rendered and scheduled frames |

A late callback can coexist with a precisely rendered bar. A shifted target can also have a small frame error. Check each measure separately. These values do not measure a cable, speakers or an external instrument.

## Private recovery evidence

Open **Set lists**, load the set and private inventory under **Check a saved set and instrument records**. The optional Bass and Keys sections let you record the evidence status for grouping, waveform, tuning, incoming controllers and recorded motion separately at M1 through M8. Startup stays separate. Save a dated review and compare two dates. A missing observation stays unknown. Both sides of a conflict remain visible.

The extra statuses use `revival-review/2`. Reviews without them retain version 1. Keep both original files. The review contains status and aliases, so keep it private. It cannot back up hardware, establish a complete restore or substitute for the original music.

For desktop recovery keep the original snapshot, working copy and any partial folder. If a reader arrives during copying or final verification, close it and retry to a fresh destination. Never launch a partial application.
