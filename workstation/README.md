# Volca Revival Studio 0.7

[Play on GitHub Pages](https://fantuz.github.io/KORG-VOLCA-revival/) · [Portable HTML](../studio.html) · [Distribution plan](distribution.md) · [Milestone and issues](https://github.com/fantuz/KORG-VOLCA-revival/milestone/1)

The example **Night Transit** uses 120 BPM in C minor. Choose **Bass + Keys**, **Beats + Kick**, **Monotribes** or **All 23**. The rack buttons change what you see. All audible parts continue playing. Try a current Chromium browser. Use **Download offline Studio** on the hosted page to save the single HTML file. A local checkout can also run [the source page](index.html).

## Play a first set

1. Press **Play** or Space. Each row follows its own length. Listen to Monotribe B’s seven-step hat against Monotribe A’s eight-step drums.
2. Use **S** on the three Bass rows to isolate them together. **M** mutes an individual part, even in solo mode. The instrument name mutes or restores the whole group. **Clear M/S** restores all parts.
3. Tap **B** in the scene strip to queue a change on the next bar. Turn **Chain** on to follow `AABC`. The two A bars keep the short loops moving. B starts its parts together. The chain repeats until you select another scene or turn Chain off.
4. Select the synth row on either Monotribe and play the live pads. The letters on the pads correspond to computer keys. On drum rows the same pads play increasing velocities.
5. Press **Record set** to capture the mix, including live playing. Press the red button again to end the take while the sequencer continues. Listen back, then choose **Save WAV**. Stop also ends a take and rewinds the sequencer.

## Write and arrange

Choose **New** for eight blank scenes. Click the title to rename it. Use **Details** for artist and session notes. Choose a part by its row label and toggle steps. Shift-click or right-click a cell to inspect it without changing the note. On a touch screen, choose the row label and then a numbered column. On small screens switch between the two eight-step pages and the mixer.

| Part | Timing and performance choices |
| --- | --- |
| Volca Bass · VCOs 1–3 | Independent lengths of 1–16 steps. Gates are 1–6 MIDI clocks in the model. An incoming slide uses the preceding pitch when its gate filled the step. Each oscillator has a software voice. |
| Volca Keys · Chords | A single note, fifth, major, minor or suspended chord. Move the onset by 0–23 ticks with Flux tick. Gate is 1–96 ticks and ends at the following attack if earlier. An empty cutoff lock uses the part setting. |
| Monotribe A and B · Synth | Each part has 1–8 steps. Use 1–24 ticks for the gate. A midpoint note starts halfway through the position. A tie joins a touching equal pitch. See the [five-step phrase](../monotribe/README.md#five-step-synth). |
| Monotribe A and B · Kick, snare, hat | Each drum has its own length and velocity per step. A quiet rest takes time. Reduce Length to skip the last position. Hidden steps survive a later length increase. |
| Volca Beats | Ten parts with independent length, velocity, pass condition and Stutter. Double or triple hits decay according to Depth. Conditions suppress the entire hit. |
| Volca Kick | Pitched kick, variable gate, accent and double or triple Rolls. The pass condition gates the Roll. The main hit stays. |

**Link tribes** gives A the first eight positions, then B the next eight. Only the active unit advances. [The linked reference](../monotribe/linked.py) models a handoff with no sustained note across it. **Pass** counts each part's own loops. While overdubbing a drum row its conditions are bypassed for monitoring.

**Lock tone** stores the current cutoff, decay and color on the selected step. While locked, the three sliders edit that step. Unlock to restore the underlying part sound. A Keys tone lock takes precedence over its cutoff value. Pan and Send apply to a part across all scenes. Raise Send and the Delay in **Mix & WAV** for a three-step echo. Feedback and Drive affect the mix.

A step is one sixteenth, divided into 24 model ticks. **Overdub** writes live taps to the displayed position while playing. Taps replace notes in the selected part. While stopped, each tap advances the cursor. Turn Overdub off to improvise without editing. Undo and redo retain up to 64 changes in the current session. **Clear part** clears the entire row, including hidden positions, for that scene.

**Copy to…** duplicates all 23 rows into another scene. **Arrange** takes up to 256 letters A–H with one bar per letter. Whitespace is ignored in this editor. A different scene cuts the old voices. Pause stops the current voices and resumes on the next step. Effect tails can continue. Long uninterrupted Monotribe ties retrigger at 64-position boundaries to bound scheduling.

## MIDI files and live MIDI

Use **MIDI** for exports. Both files are Type 1 Standard MIDI Files with 96 pulses per quarter, a conductor track and 23 part tracks. They include tempo, scene markers and Studio controller assignments. Enable Chain to write a whole song. With Chain off the music spans one bar of the selected scene. Mute and solo affect the playable notes.

- **Project MIDI** adds all project data as a versioned text event. The copy includes artist, private notes, mixer, hidden steps, muted parts, effects and unused scenes. Open the untouched file in Studio to recover the entire project. CRC32 detects accidental edits. It does not establish authorship.
- **Sequence only** omits that copy. The title and musical data are still present. Use this option to share a sequence with another musician.
- **Open** accepts both modes. A modified or stripped snapshot falls back to importing the actual MIDI events. Ordinary Type 0 and 1 imports make a sketch of up to eight bars in 4/4 with one tempo. They quantize timing, fold eight-position parts and approximate unsupported chords or overlapping notes. Review the warnings before replacing your draft. Keep the original MIDI and project file separately.

### Optional ports

Opening the site never requests access. Use **MIDI → Enable Web MIDI** in a [supported secure browser](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API). Select ports, choose the permitted directions and apply while stopped. Selections are temporary. Disconnect before changing cables. Studio does not request SysEx access.

| Routing choice | Behavior |
| --- | --- |
| Selected part | Incoming notes play the selected sound. Overdub writes pitch and velocity where supported. The release estimates the gate. Input notes are monitored locally with no MIDI echo. |
| Studio channels | Channels 1–3 go to Bass, 4 to Keys, 5–8 to Monotribe A, 9 and 11–13 to B, 10 to Beats by drum pitch and 14 to Kick. These are Studio assignments for a DAW. |
| Follow MIDI clock | Start resets, Continue resumes, Stop pauses. Song Position Pointer while stopped selects the next sixteenth. Six clocks advance a step. The one-second clock-loss timeout pauses playback. |
| Send clock and transport | Send Start or Continue, 24 timing clocks per quarter and Stop. This mode is separate from note output. |
| Send notes and automation | Notes require explicit output selection. Controllers are separately optional. Keep them off unless your receiver understands [the mapping](midi.js). Do not loop a DAW return into its source. |

The browser schedules external messages against its [MIDI output clock](https://developer.mozilla.org/en-US/docs/Web/API/MIDIOutput/send). Only simulated ports were tested here. Physical jitter, individual modifications and device-specific controller behavior remain open in [issue 11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).

## Keep the right file

| Control | Contents |
| --- | --- |
| **Save project** | A `.volca.json` file with all eight scenes, hidden steps, artist, notes, mixer, automation, effects, tempo and chain. Open accepts 0.6 projects too. The browser attempts to save one local draft per origin. Keep a separate copy before switching projects or browsers. |
| **Mix & WAV** | Render one instrument, six individual files or a full mix at 44.1 kHz stereo with a two-second tail. Select a bar range up to 120 seconds and 16,000 attacks. Each render starts fresh with no carry-in. Mutes, solos and processing apply. Summed stems may differ from the processed master. |
| **Save WAV** | Stereo 16-bit PCM at the audio context’s sample rate. The recorder listens to this studio’s master only. A take stays in memory until replaced or the tab closes. Pausing the transport during a recording keeps capturing the output. |
| **Export scene to library** | A `.revival.json` draft with four working patterns. It includes the Bass lanes, Keys chord and cutoff inputs and both drum patterns. The project retains the Monotribe synth parts, mix, arrangement and hidden Keys and drum positions. Library playback uses its own voicing and sounds. |

To check a scene draft, place the downloaded file privately at `backups/scene.revival.json` in the repository and use the [0.5 librarian](../librarian/README.md).

```console
python -m librarian pack backups/scene.revival.json backups/scene.vlib
python -m librarian show backups/scene.vlib
```

Use **Open** to bring a library draft back into a new project. Compatible scores fill scenes A–H. Unsupported or incomplete patterns may be skipped with warnings. Sparse Bass pads, Keys ties, smoothing and divided timing can change. Audio, attachments, performance references and program notes stay in the original library. Studio exports omit the separate Beats and Kick parts and use aliases beginning with `web-`. Keep the native project and the [hardware review](../recovery/assessment.md) separate.

## Limits and verification

The 15 timbres are original Web Audio approximations. The sequencer uses the project's rules in JavaScript. It never runs device firmware, captures the microphone or updates hardware. The recorded audio contains the internal mix only. Physical filters, exact Flux timing and analog sync remain unmeasured. No files are uploaded by Studio. The hosted draft uses browser storage on the same origin as other Pages projects from this account. For sensitive work use the downloaded file in a separate profile.

Keep the tab in the foreground during a performance. Audio scheduling looks ahead by 75 ms. Very late edits can take effect on the next pass. If the browser stalls the sequencer re-times instead of firing missed notes together. Stop and retry if you see the timing warning during a take. Recording needs AudioWorklet support, uses memory and ends automatically after ten minutes. At 48 kHz the audio alone uses about 115 MB for ten minutes. Save shorter takes on memory-constrained devices.

[Project validation and playback](project.js), [scene export](library.js), [synthesis](sound.js), [WAV capture](recorder.js) and [controls](app.js) are separate sources. See the [build and test instructions](../DEVELOPMENT.md) for the portable page and optional browser checks.
