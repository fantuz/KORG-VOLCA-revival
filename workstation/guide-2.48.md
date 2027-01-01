# Studio 2.48 · Record a set from your instruments

[FM Solo](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo) · [Keys](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) · [Bass](https://fantuz.github.io/KORG-VOLCA-revival/bass.html) · [BEATS](https://fantuz.github.io/KORG-VOLCA-revival/beats.html) · [MONOTRIBE](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Studio](https://fantuz.github.io/KORG-VOLCA-revival/)

## Connect your hardware

Start with **Keys** and one cable. A MIDI OUT kit can expose the messages a particular instrument generates. A knob connected only to the analog circuit can change the hardware sound without sending any data.

1. Connect the instrument's **MIDI OUT → Roland UM-3G MIDI IN 1**. Connect USB to the computer. Leave the return cable disconnected and disable any software MIDI echo. MIDI carries control data. Listen to the software synth through the computer's audio output.
2. Open the matching Solo page in current desktop Chrome or Edge over HTTPS. Choose **Enable MIDI**, allow access, select the Roland **input** for that socket and match the instrument's channel. If the port is missing, check that the operating system sees the interface, close other MIDI clients and reopen the page.
3. Play a note or start a short sequence, then turn **one knob** slowly. The strip under the port selector retains the last note and CC separately. For Keys, expect **Ch 1 · CC 44 = 96 → Cutoff** on channel 1 at that value. The software knob follows and the current voice uses its new setting. It can jump on first movement. No initial panel snapshot is requested.
4. **Different channel** means traffic arrived but was filtered. **Unmapped** means Studio saw a controller with no assignment here. If notes arrive but a particular knob never changes the CC display, try that knob alone with playback stopped. Try the sequence as well as the touch keyboard. Do not assume a silent knob is broken. A clock indication alone tells you nothing about CCs.
5. Give each instrument a distinct port. Select one input per Solo page and keep the page active. A repeated channel number on different ports is fine. Test devices individually before combining them. Reselect an input after reconnection. Solo sends nothing back. For simultaneous sequencing, use [Studio routing](routing_checks.md) and [mapping](automation.md) separately.

| Solo instrument | Useful messages to try | Limits |
| --- | --- | --- |
| Keys | CC 44 cutoff, 45 filter envelope, 46 LFO rate, 47 pitch intensity, 48 filter intensity | A [documented modification](https://www.marcushamblett.co.uk/volca-keys-midi-out-mod-step-by-step/2015/04/04/) reports no peak, volume or tempo CC. Tempo can affect clock. |
| Bass | CC 41 LFO rate, 42 depth, 43–45 pitches, 46–48 envelope | [Owner measurements](https://www.sequencer.de/synthesizer/threads/korg-volca-keys-bass-midi-out-mod.88546/) report no cutoff, peak, volume or tempo CC. Solo can still accept CC 74 cutoff from another controller. CC 44 here means oscillator 2 pitch. |
| BEATS | Match the channel, initially 10 in Solo. Try drum triggers, CC 40–49 levels, 50–53 PCM speed, 54–55 stutter and 56–59 tom and hats. | These are receiver assignments. Test which ones your kit actually sends. |
| MONOTRIBE | Synth on 1 by default, drums on 10. Try CC 1 LFO intensity, 16 rate, 7 or 11 level. | [Kit documentation](https://amazingmachines.com.br/manuals/MIDITRIBE%20IO%20Manual%2020120218.pdf#page=17) separates input from output. CC 74 and 71 work as software cutoff and resonance assignments. |
| Original FM | Test sequencer notes and CC 41 for velocity. Try the touch keyboard separately. | [KORG's chart](https://cdn.korg.com/us/support/download/files/0ee40bc9fbbb72aa51d519df2af5697d.pdf) describes the stock unit. Kit output varies. Solo accepts sustain on CC 64 and optional incoming velocity. Other FM sound CCs remain unmapped. |

For repeatable observations, write down the model, kit, version, port, channel, action, CC number and observed range. Keep each MONOTRIBE separate. The strip is a local visual aid and coalesces rapid messages. Use a timestamped capture for timing evidence. No SysEx or firmware transfer occurs.

## Record FM Solo

1. Stop Studio playback and disconnect Studio MIDI routes. Open **FM Solo** in Studio. Choose a sound and [adjust the operators](guide-2.47.md#play-fm-solo). Set 40–240 BPM and one to eight 4/4 bars. Choose **Follow MIDI velocity** for incoming dynamics. Otherwise CC 41 or the velocity slider sets the next attack.
2. Choose **Record**. The first note starts the take. The patch stays fixed while recording. Hold a chord, then release the keys with the sustain pedal down. Stop manually or let the bar limit finish it. A fourth voice takes over the oldest. Losing the input closes open gates and flags the take.
3. The roll shows key time in orange and sustained sound in mint. Choose **Play take** to listen. **Take ↓** saves an independent JSON original including the patch, input and sounding velocities, key releases, sounding ends and CC 41/64 events. The limits are 1,024 notes and 2,048 controls. Download or place a new take before closing the page.
4. Choose **Place on** and **Start**. Check the affected scenes. **Add to project** replaces the indicated Bass oscillator rows and their locks. The project tempo stays put. The scene uses the take's FM patch for software playback. The lane keeps its existing Studio output route. Disconnect MIDI outputs before auditioning if you want only software sound.
5. **Takes** can keep up to eight FM performances. Select one to move it, read its patch or remove it. Two takes cannot occupy the same track in the same scene. Moving or removing a take clears its untouched rows and preserves edited rows. Undo reverses the project change.

The original retains microsecond times. Project playback uses 96 ticks per quarter, cuts gates at scene boundaries and reattacks held notes in the next scene. The grid shows one representative note per step. Editing that row uses the simplified grid until it matches the original again. Solo's four FM routes are software models. The original FM and FM2 use different MIDI specifications.

## Arrange several takes

Use **Add Solo…** for a Keys or BEATS take. Choose the source bars, destination and repeat count. When a take already exists, keep it to create a separate slot. Each instrument has up to four slots. Selecting one for editing leaves other scenes assigned to their sources. A later placement owns any overlapping scenes. An older original can remain in the selector without playing in a scene.

Use **Place bars** on an existing take to share its edited curves across repetitions. Select **Make an independent copy** for variations that need their own controls. Use [range editing](guide-2.47.md#edit-a-range) on the new copy. **Solo sound** selects the instrument model. Grid and frozen settings travel with each source.

Save the project or **Project MIDI** to retain the originals, placements and curve edits. A standard MIDI player reads the projected events. It cannot recreate these software voices or all source detail. Keep an older project copy for earlier Studio versions.

## Render with lead-in

For a selection beginning at bar 5, choose **From the start** to process bars 1–4 before writing bar 5. Earlier echoes, envelopes and ringing drums can then contribute. Choose one, two or four bars to reduce the work. **Off** starts fresh. This changes WAV and dry stem rendering. It adds no silent bars to the file and leaves the DAW timing map anchored at the selection.

The WAV limit of 120 seconds includes the preceding music. Stems process earlier blocks before writing the selected samples. Keep the same start point and deterministic source to compare passes. The live transport still starts fresh on a seek.

## Compare audio buffers

In **One-minute rehearsal**, keep mode and load fixed. Run Interactive and Playback with **Test buffer**. Compare wall time minus audio time, detected probes, restarts and late voices. The hint applies to the test alone. A larger buffer can increase playing latency. Try the intended output with your controller before changing it. A browser can ignore a hint. These figures do not measure the time from a physical key to a loudspeaker.
