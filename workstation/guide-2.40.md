# Studio 2.40 · Play an instrument or rehearse a show

[MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html)

## Play without a sequencer

Open **MONOTRIBE Solo** in a new tab or from Studio’s footer. The offline editor includes `solo.html`. The Windows and Linux 2.40 builds open it in a separate window. Start at low volume. Try **A**, then **S**, then release **S** while holding **A**. Slide across the keyboard with one finger. **1**, **2** and **3** trigger the three drums. **Esc** or **Panic** releases the sound.

| Control | Try it |
| --- | --- |
| Patch | Select one of six starting sounds. Save and open a local `.voice.json` file. This contains only the panel settings. |
| VCO | Change saw, triangle or square wave. Add noise or glide. Drag knobs vertically or horizontally, hold Shift for fine adjustment, double-click to reset a knob or use arrow keys after focusing it. |
| Ribbon | Key snaps to the printed notes. Narrow slides over 17 semitones. Wide slides over 102 semitones independently of the octave switch. Z and X change the printed range. |
| VCF | Sweep cutoff and increase peak. Drive adds saturation. Start with **Glass pluck** for a short filtered sound. |
| LFO | Select pitch, filter or both. Slow runs continuously. Fast and 1-shot restart per attack. The latter runs through half a cycle. Try sample and hold for changing stepped values. |
| VCA | Choose a decaying pluck, held gate or gradual attack. Set synth and drum levels separately. |

The model uses one oscillator, white noise, a two-pole low-pass filter, three envelope shapes and three modeled analog drum voices. KORG describes the [filter shared with the MS-10 and MS-20](https://www.korg.com/uk/products/dj/monotribe/page_2.php) and the [MONOTRIBE controls on pages 11–12](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=11). Solo approximates the response in software. The cutoff scale, resonance, saturation, glide, envelope timing and modulation depths are listening choices. The model has no MS-20 patch panel, external audio input, firmware or verified circuit calibration. Use MONOTRIBE Live for sequencing and Flux recording.

### MIDI input

Choose **Enable MIDI** in desktop Chrome or Edge on HTTPS and select one input. MIDI is optional. Solo makes no MIDI output connections. Avoid arming the same input in another window if you hear doubled notes. Disconnect, page freeze and sleep disarm the route. Reselect it manually. Changing the active window releases held notes.

| Message | Solo mapping |
| --- | --- |
| Selected channel, initially 1 | Last-note priority, velocity, zero-velocity Note On as Note Off, two-semitone pitch bend and CC 64 sustain. MIDI pitch is independent of the printed octave. |
| Channel 10 | Kick 36, snare 38 and hat 42 |
| CC 1, 5, 7 | Modulation depth, glide and synth level |
| CC 71, 74, 76 | Peak, cutoff and rate |
| CC 120 or 123 | Release all local voices |

These assignments belong to Solo. They do not specify a KORG hardware MIDI implementation. This is a standalone browser instrument, with a local window in the desktop client. It is not an AU or VST plug-in.

## Rehearse several sets

1. Stop normal playback. Open **Set lists** and choose **Try Evening set**, or open your saved list.
2. Expand **Rehearse the whole show**. Use **Queue another set** for up to three additional saved lists. Keep the total at 32 songs or fewer. Additional files can total up to 32 MiB. Their order is shown above the controls. Save each list separately. The queue is temporary.
3. Leave **Prepare opening** on for an extended scheduling window at the beginning. The same 180 ms first downbeat lead applies either way. This works on private copies with a fixed score and leaves normal live editing unchanged.
4. Rehearse muted first. The optional second pass repeats the complete queue. Pause and resume across a change of song. Listen only when ready. Stopping or closing the panel leaves the draft and lists unchanged.
5. Save the completed report. Compare missing and duplicate markers, ordering, late voices, timing resets and total shift. A marker can hit its scheduled frame exactly after playback has already moved relative to the score. Device output is disabled in this rehearsal.

## After losing MIDI

In MONOTRIBE Live, stop and check the receiver for held notes. Reselect the output explicitly. A lost device can return under a different port ID, so the remaining known deadline applies to any replacement output. Even if the driver accepted cancellation, it may retain an event. Wait out the displayed interval, check the device and start deliberately. A timeout cannot confirm a physical release. No deadline is carried across page reloads.

## Review records without replacing the draft

In **Set lists**, expand **Check a saved set and instrument records**. Select a saved set and a Librarian `preservation.private.json` together. Add the optional `startup.private.json` from an earlier review. Studio validates each song and the private inventory. Compare working and numbered memory statuses for each unit. Manual and imported coverage disagreements are flagged. A missing observation on just one side gives partial coverage. Alias mismatches prevent treating two inventories as the same unit.

Use the startup selectors only for observed startup behavior. They initially show **unknown**. Save a separate startup checklist to keep the seven aliases and statuses. This file is private. It holds no song, patch or hardware image. Select it together with the other two files to reopen the review. Keep MONOTRIBE A and B separate. Physical restoration remains unverified.

## Windows recovery

Keep the original installation and backup intact on a refusal. A new check immediately before copying the application protects the already staged project and profile when another reader appears. Keep the partial directory for review, close the application and use a fresh destination for any independent retry. See the [Windows recovery guide](../desktop/RELEASE.md) and [download checks](distribution.md).
