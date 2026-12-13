# Volca Revival Studio 0.8

[Play on GitHub Pages](https://fantuz.github.io/KORG-VOLCA-revival/) · [Portable HTML](../studio.html) · [Desktop preview downloads and checksums](distribution.md) · [Source page](index.html)

Try **Night Transit**, a 120 BPM example in C minor. The hosted page offers **Download offline Studio** and **Desktop apps**. Open the saved HTML in a current Chromium-based browser for offline playback. MIDI files work without device permission.

## Play a first set

1. Press **Play** or Space. Switch between **Bass + Keys**, **Beats + Kick**, **Monotribes** and **All 23**. The other racks keep playing. Use **S** on the three Bass rows to isolate them, then **Clear M/S** to restore the mix. **M** mutes one part. The instrument name mutes or restores its group.
2. Turn **Chain** on to hear `AABC`. Repeated letters keep the short loops moving. A new scene restarts them. Select a scene manually to leave the chain and launch on the next bar. **Arrange** accepts up to 256 letters A–H, one bar each. **Copy to…** replaces all 23 rows in another scene.
3. Compare Monotribe B’s seven-step hat with A’s eight-step drums. **Link tribes** alternates eight positions per unit. Only the active unit advances. A sustained synth note ends at the handoff.
4. Select a row and play its pads or the keyboard letters shown on them. Drum pads vary velocity. **Overdub** replaces notes at the displayed position during playback. While stopped it advances one step per tap. Turn Overdub off to improvise.
5. Press **Record set** to capture the internal stereo mix, including live playing. Press it again to finish the take while playback continues. **Stop** also finishes the take and rewinds. Pause keeps recording. Use **Save WAV** before starting another take or closing the tab.

## Write and arrange

Choose **New** for eight blank scenes. Click the title to rename the project. **Details** holds the artist and notes. Tap a cell to toggle a note. Shift-click or right-click to inspect it, or choose a part and a numbered column. Small screens have two eight-step pages and a mixer. Shortening **Length** preserves hidden steps. **Clear part** clears the entire row for that scene. Undo and redo retain up to 64 edits.

Each step is one sixteenth with 24 model ticks.

### Spread drum hits across a loop

Select a Volca Beats or Monotribe drum row and choose **Rhythm…**. Try **Length** 8, **Hits** 3 and **Rotate** 0 for a Euclidean rhythm on steps 1, 4 and 7. Rotate one step right to hear 2, 5 and 8. **Preview** plays the proposed hits once through a separate dry output at the current tempo. It ignores pass conditions, track mute and solo, sends no MIDI and stays out of the recording.

Choose **Keep existing hits between pulses** for a layer, or leave it off to replace the active rhythm. New velocity affects only added hits. **Apply rhythm** targets the scene named in the dialog even when a chain advances. It preserves tone locks, per-step settings and hidden steps. Cancel leaves the row alone. Undo restores the previous rhythm in one edit.

### Instrument controls

| Instrument | Try this |
| --- | --- |
| Volca Bass | Give the three VCOs independent lengths of 1–16 steps. Gates use 1–6 MIDI clocks. Slide from a previous note with a full gate. |
| Volca Keys | Choose a single note, fifth, major, minor or suspended chord. **Flux tick** delays it by 0–23 ticks. Gate lasts 1–96 ticks or until the next chord. |
| Monotribe A and B | Set the synth and three drums to 1–8 steps each. Add a midpoint attack, or tie touching equal pitches. Try the [five-step phrase](../monotribe/README.md#five-step-synth). |
| Volca Beats | Select a **Pass** condition on one drum hit. Double or triple it with **Stutter** and set the decay with **Depth**. The condition controls the entire hit. |
| Volca Kick | Add an accent and a double or triple **Roll**. Pass controls the repeats. The main hit stays. |

**Lock tone** stores cutoff, decay and color on one step. While locked, the sliders edit only that step. A tone lock overrides the Keys cutoff lock. Pan and Send apply across scenes. Raise Send and **Mix & WAV → Delay** for a three-step echo.

## MIDI files and live MIDI

**MIDI → Project MIDI** saves all scenes, effects, hidden steps, muted parts, artist and private notes alongside the sequence. **Sequence only** shares the title and playable MIDI without that snapshot. Both export the enabled chain or one bar of the selected scene. Mutes and solos affect the audible sequence.

**Open** restores a valid embedded project by default. To extract its sequence, choose **MIDI**, check **Read notes even if the file contains a Studio project**, then choose **Import MIDI**.

For ordinary or edited files, set **First bar** and **Bars**, then press **Preview**. Review the retained note count and warnings. Identical bars share a scene. A selection can span 256 bars but stops before a ninth distinct scene. **Next section** previews the following range. **Import selection** replaces the draft after confirmation. Save each section separately. Studio uses one tempo and scales each measure to 4/4. **Details** retains a source timing summary. See [MIDI exchange and conversion limits](midi.md).

### Optional ports

Use **MIDI → Enable Web MIDI** in a [supported secure browser](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API). Stop playback and recording, select the ports and options, then choose **Apply routing**. Leave outputs off for local use. Studio requests no SysEx access and does not echo incoming notes. Avoid looping an output back to its input.

- **Selected part** directs incoming notes to one row. **Studio channels** uses channels 1–3 for Bass, 4 for Keys, 5–8 for Monotribe A, 9 and 11–13 for B, 10 for Beats and 14 for Kick. **Channel routing** can assign 14 distinct live channels. MIDI files retain the defaults.
- **Record tone CCs during Overdub** writes incoming cutoff, color and decay to step locks on the mapped channel, even in Selected part mode. Enable **Overdub** and close the dialog. **Program Change 0–7** can select scenes A–H when enabled.
- **Follow MIDI clock** responds to Start, Continue, Stop and a stopped Song Position Pointer. Six clocks advance a step. A one-second gap pauses playback. **Send clock and transport** is separate from note output. Sending automation also requires note output.
- **MIDI activity** shows counts and variation in received clock intervals. **Panic** stops playback and attempts to release tracked notes. Check the receiver if a port drops. Use **Disconnect** before changing cables. Live routing is temporary.

## Keep the right file

| Control | What to keep |
| --- | --- |
| **Save project** | An editable `.volca.json` project. **Open** also accepts 0.6 projects. Save a copy before replacing the local browser draft. |
| **Full library** | A version 2 `.revival.json` snapshot for the [librarian](../librarian/README.md). All eight scenes, synths, automation, mixer, effects and details reopen in Studio. Save audio takes separately. |
| **Scene sketch** | A partial version 1 draft for the original 0.5 models. Only Bass, Keys and two Monotribe drum patterns travel. Keep the project for the synths, mix, arrangement, Beats, Kick and hidden Keys or drum steps. |
| **Mix & WAV** | Render one instrument, all six separately or the full mix at 44.1 kHz stereo. Choose up to 120 seconds and 16,000 attacks. Each file starts fresh and includes two seconds for tails. Summing processed stems can sound different from the master. |

Use **Open** for either library draft. Unpack a `.vlib` index with the librarian first. Legacy scores may lose timing or voicing details. Review warnings before replacing your draft. A private listening page generated from a version 2 snapshot leaves the regular browser draft alone. Save edits to a file before closing.

## Limits

Keep the tab active during playback. Live recording requires AudioWorklet support, uses memory and ends after ten minutes. The recorder captures Studio audio only. Studio does not use the microphone or upload projects. The hosted draft shares browser storage with other Pages projects on the same origin. For sensitive work use the downloaded file in a separate browser profile.

The sounds are original browser approximations. Studio never runs or installs instrument firmware. Live routing has been tested with simulated ports. Physical timing, analog behavior and modified MIDI outputs remain unverified. See the [build and test notes](../DEVELOPMENT.md).
