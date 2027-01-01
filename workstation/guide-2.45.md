# Studio 2.45 · Solo sound in a song

## Play a take

1. In [Keys Solo](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) hold a chord and move Cutoff. In [BEATS Solo](https://fantuz.github.io/KORG-VOLCA-revival/beats.html) try a double hit and raise Stutter depth. Use **Capture take** and **Save take**. The [capture guide](guide-2.44.md#capture-a-take) covers the count-in and one to eight bars.
2. Save your current Studio song. Open a take as a new project. Stop playback and click **Compare take**. Listen to **Original** and **Grid**. Both previews play the Solo instrument at the recorded tempo without Studio effects.
3. Set **Sequencer & export** to **Solo sound**, close the dialog and press **Play**. Adjust the mixer for the song. The Keys patch plays through the Keys strip. Each of the ten drums has its own strip. Other instruments continue playing normally.
4. Save your project or **Project MIDI** to remember this choice. **Studio sound** stays the default, including for existing projects. Undo works on the sound, motion and grid switches. Save the original take separately for older software.

## Follow a parameter

Move a panel control or send a mapped MIDI CC after the first note or audible strike. In **Compare take**, pick a parameter to see its opening value, final value and recorded steps. Uncheck **Play movements** to hold the opening settings for Grid, Solo playback and export. **Original** always includes the movements. Turning movement back on restores every point. The display is read-only.

| Source | What travels with the project |
| --- | --- |
| Keys | Opening patch, note pitch and velocity, releases, sustain and up to 2,048 timed control changes. Try CC44 for cutoff. Octave changes are reflected in the pitch of subsequent notes. |
| BEATS | Opening kit and up to 2,048 ordered events including strikes, mutes and kit controls. Try CC55 for stutter depth. Strikes and mutes share that limit. |
| External instruments | The ordinary Studio MIDI routes remain separate. Playing Solo movements does not send controllers to a device. Use Studio MIDI automation for hardware. |

Timing in the take uses microseconds. The player maps events onto the song tempo, including changes inside a step. Continuous pitch slides, ribbon glides and bend trajectories are omitted. A full buffer can shorten a take. A file with movements requires 2.45 or later. DAWs can discard private project data when rewriting a MIDI file.

## Edit and rehearse

The upper counts show source attacks. The lower counts show grid attacks. Editing switches the affected row in that scene to the grid. **Use grid in Studio** switches timing for the whole part. A grid can merge a double strike, lose mute cuts or shorten a chord. The source is retained. **Restore detailed playback** reuses detail on unchanged rows. Undo a row edit to restore its source timing.

Consecutive captured scenes can carry a held note across a bar. A seek or loop jump restarts the voice with the saved settings, held Keys notes and drum mute state at that position. Old echoes and drum transients are discarded. Returning to the first scene starts a fresh cycle. A move to grid timing can retrigger a note. Live edits to audio already queued for Solo take effect the next time that position is read.

## Render audio

Select **Solo sound** before exporting. The sequencer, show playback, A/B rehearsal and WAV exports use the same Solo synthesis code. Live playback requires AudioWorklet. Try current desktop Chrome or Edge over HTTPS. A normal WAV uses Studio mixer effects. Group WAVs isolate the selected instrument. Dry ZIP stems include the Solo instrument's own sound, including its internal echo, and skip Studio master effects. The final Solo packet includes one second for release in WAV and stem exports. Seeks into a song cannot reproduce earlier effect history.

The Solo engine replaces the standard sound assigned to that part, including sample and Studio tone selections. Switch to Studio sound to hear those edits. Source time and grid time can be compared independently of this choice. A project carries one Solo take, either Keys or BEATS. Bass and MONOTRIBE Solo remain separate instruments.

## Timing and recovery

Balanced mode can prepare one extra local group after two adjacent dense setups each take at least 40 ms. The normal scheduling limits for recording, routed notes and manual scene launches still apply. A synthetic scheduling marker measures the browser audio clock. To judge your rig, rehearse with your actual devices.

In the preservation review, use the same recording origin for the monitored interval and the observed cycle. Enter a channel only when known. Keep MIDI clock separate from channel messages. Record Keys tempo division when visible. Compare dated files locally. Partial coverage leaves the remaining time unknown. These records cannot restore instrument firmware.
