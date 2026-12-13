# Volca Revival Studio

[Download the portable studio](../studio.html) and open the saved HTML in a current desktop browser. In a local checkout you can also open [the source page](index.html) with its neighboring files. Both versions run without a server, account, sample downloads or instrument connection. The example project **Night Transit** uses 120 BPM in C minor.

## Play a first set

1. Press **Play** or Space. Each row follows its own length. Listen to Monotribe B’s seven-step hat against Monotribe A’s eight-step drums.
2. Use **S** on the three Bass rows to isolate them together. **M** mutes an individual part, even in solo mode. The instrument name mutes or restores the whole group. **Clear M/S** restores all parts.
3. Tap **B** in the scene strip to queue a change on the next bar. Turn **Chain** on to follow `AABC`. The two A bars keep the short loops moving. B starts its parts together. The chain repeats until you select another scene or turn Chain off.
4. Select the synth row on either Monotribe and play the live pads. The letters on the pads correspond to computer keys. On drum rows the same pads play increasing velocities.
5. Press **Record set** to capture the mix, including live playing. Press the red button again to end the take while the sequencer continues. Listen back, then choose **Save WAV**. Stop also ends a take and rewinds the sequencer.

## Write and arrange

Choose **New** for a blank four-scene project. Click the title to rename it. Choose a part by its row label and toggle steps. Shift-click or right-click a cell to inspect it without changing the note. On a touch screen, choose the row label and then a numbered column. On small screens switch between the two eight-step pages and the mixer.

| Part | Timing and performance choices |
| --- | --- |
| Volca Bass · VCOs 1–3 | Independent lengths of 1–16 steps. Gates are 1–6 MIDI clocks in the model. An incoming slide uses the preceding pitch when its gate filled the step. Each oscillator has a software voice. |
| Volca Keys · Chords | A single note, fifth, major, minor or suspended chord. Move the onset by 0–23 ticks with Flux tick. Gate is 1–96 ticks and ends at the following attack if earlier. An empty cutoff lock uses the part setting. |
| Monotribe A and B · Synth | Each part has 1–8 steps. Use 1–24 ticks for the gate. A midpoint note starts halfway through the position. A tie joins a touching equal pitch. See the [five-step phrase](../monotribe/README.md#five-step-synth). |
| Monotribe A and B · Kick, snare, hat | Each drum has its own length and velocity per step. A quiet rest takes time. Reduce Length to skip the last position. Hidden steps survive a later length increase. |

A step is one sixteenth, divided into 24 model ticks. **Overdub** writes live taps to the displayed position while playing. Taps replace notes in the selected part. While stopped, each tap advances the cursor. Turn Overdub off to improvise without editing. Undo and redo retain up to 64 changes in the current session. **Clear part** clears the entire row, including hidden positions, for that scene.

**Copy to…** duplicates all twelve rows into another scene. Mixer settings apply across scenes. The chain takes up to 32 letters with one bar per letter. A different scene cuts the old voices. Pause stops sound and resumes on the next step. It cannot reconstruct a previously held note. Long uninterrupted Monotribe ties retrigger at 64-position boundaries to bound scheduling.

## Keep the right file

| Control | Contents |
| --- | --- |
| **Save project** | A `.volca.json` file with all four scenes, hidden steps, mixer, timbres, tempo and chain. Open it with **Open**. The browser also attempts to save one local draft. Keep a file copy before switching projects or browsers. |
| **Save WAV** | Stereo 16-bit PCM at the audio context’s sample rate. The recorder listens to this studio’s master only. A take stays in memory until replaced or the tab closes. Pausing the transport during a recording keeps capturing the output. |
| **Export scene to library** | A `.revival.json` draft with four working patterns. It includes the Bass lanes, Keys chord and cutoff inputs and both drum patterns. The project retains the Monotribe synth parts, mix, arrangement and hidden Keys and drum positions. Library playback uses its own voicing and sounds. |

To check a scene draft, place the downloaded file privately at `backups/scene.revival.json` in the repository and use the [0.5 librarian](../librarian/README.md).

```console
python -m librarian pack backups/scene.revival.json backups/scene.vlib
python -m librarian show backups/scene.vlib
```

The aliases begin with `web-`. These are software sketches. Keep the [independent hardware review](../recovery/assessment.md) separate.

## Limits and verification

The six sounds are original Web Audio approximations. The studio uses the project's sequencing rules in JavaScript. It does not run the ARM programs, access MIDI ports, read a microphone or modify an instrument. The timing model is independent of any installed firmware. Physical filters, articulation, exact Flux timing and analog sync remain unmeasured.

Keep the tab in the foreground during a performance. Audio scheduling looks ahead by 75 ms. Very late edits can take effect on the next pass. If the browser stalls the sequencer re-times instead of firing missed notes together. Stop and retry if you see the timing warning during a take. Recording needs AudioWorklet support, uses memory and ends automatically after ten minutes. At 48 kHz the audio alone uses about 115 MB for ten minutes. Save shorter takes on memory-constrained devices.

[Project validation and playback](project.js), [scene export](library.js), [synthesis](sound.js), [WAV capture](recorder.js) and [controls](app.js) are separate sources. See the [build and test instructions](../DEVELOPMENT.md) for the portable page and optional browser checks.
