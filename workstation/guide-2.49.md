# Studio 2.49 · Play your instruments together

[Open MIDI Rack](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) · [Play Kick Solo](https://fantuz.github.io/KORG-VOLCA-revival/?kick-solo) · [Record FM](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo)

## Start with one cable

Connect the instrument's modified **MIDI OUT** to a Roland **MIDI IN** and the Roland USB interface to the computer. Leave the return cable disconnected. For this test turn off any DAW MIDI echo. The Rack only listens. It never requests SysEx or transmits notes, clock or controller messages.

1. Open Studio in desktop Chrome or Edge over HTTPS, or launch Studio Desktop. Choose **MIDI Rack**. Stop the sequencer and disconnect its routes first.
2. Choose **VOLCA Keys**. Tap a pad to check audio. Choose **Enable MIDI**, allow the request and select the physical Roland input, for example UM-3G IN 1. Match the channel set on the instrument.
3. Play one key, release it and turn cutoff. Watch the CC number, value and label. The default Keys cutoff is **44**. On Bass that same number controls oscillator 2 pitch. A MIDI OUT modification may expose only some knobs or only sequencer events.
4. If the monitor shows a different number, learn it. If the knob sends nothing, software cannot infer its position. Try another knob or an external controller. Test the physical keyboard and sequencer separately.

The keyboard letters A W S E D F T G Y H U J play the focused instrument. Escape closes the Rack. **Panic** releases all voices. Closing, hiding or unplugging releases notes. After returning, check the selected input and enable MIDI again if needed. Desktop, offline files and the website can have separate permissions and storage.

## Split the inputs

These channels are Studio defaults for the seven Rack slots. Change them to match your setup. Two units on separate inputs can use the same channel. On one input, give each unit a different channel. The Rack refuses a second assignment to an occupied pair.

| Slot | Channel | Try these default CCs |
| --- | --- | --- |
| VOLCA Keys | 1 | 44 cutoff, 46 LFO rate, 47 pitch depth, 48 filter depth |
| VOLCA Bass | 2 | 41 LFO rate, 42 depth, 43–45 VCO pitches, 74 software cutoff |
| VOLCA BEATS | 10 | 40–49 part levels, 54–55 stutter time and depth |
| VOLCA Kick | 3 | 40–49 as listed below |
| Original VOLCA FM | 4 | 41 strike velocity. Learn an operator level to affect the next note. |
| MONOTRIBE A / B | 5 / 6 | 16 LFO rate, 1 depth, 74 software cutoff |

MONOTRIBE in the Rack uses the synth part. Channel 10 stays free for BEATS. For MONOTRIBE drums use [MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html). FM Solo's **All** channel option is confined to that standalone view. Switch the Rack's editor by clicking an instrument name. Other strips continue receiving. Mute stops the strip and suppresses playing while observation remains available. The scope shows the combined output.

**Save rack** writes seven patches, mute states, FM strike level, channels, named controller profiles and port name hints to one JSON file. **Open rack** validates every strip before applying changes and disconnects existing input assignments. Review the channels. With MIDI enabled, **Match ports** uses unique input names only. Ambiguous or missing names need manual selection. Check the labels even on a match. The same name can refer to a different physical cable. The rack file is separate from the Studio song. This version plays the rack live without sending it to the sequencer or WAV renderer.

## Learn a knob

Open **MIDI Learn · Profiles · Hardware fingerprint** on any of the six instruments. Select a target, click **Learn CC**, then move one absolute 7-bit knob on the selected channel. That first message creates an override without changing the sound. Move again to play. **Forget CC** restores its default. Sustain (64) and channel commands (120–127) keep their functions. Relative encoders, high-resolution controller pairs and NRPN are outside this mode.

Enable **Soft takeover** to avoid abrupt jumps. The monitor shows an arrow and a target in raw MIDI units. Move toward it. Control starts at the target, within one CC step or when crossing it. Changing the value on screen, recalling a profile or reconnecting can require pickup again. The default is direct control.

Give the profile a name and choose **Save locally**. **Recall** restores the channel, pickup, metadata and learned overrides. If the port name differs, disconnect the input first. Use **Export profile** and **Import profile** to transfer between the same model in different browsers or installations. Profiles contain no sound patch. Use **Save rack** for sounds and assignments together. Each MONOTRIBE can recall a different profile. Review labels and port names before sharing.

## Fingerprint a kit

Expand **Hardware fingerprint** and enter optional unit alias, observed firmware and kit. Select **Start observation**, perform one gesture, then **Stop observation** and **Export observations**. Save the file before starting another run. Record the control and direction in the filename. Repeat on a second pass and keep a separate dry recording if comparing sound.

The report counts supported messages on **all channels of the selected port** before remapping. It stores note and CC ranges, releases, pitch bends, MIDI clock, Start, Continue, Stop and Song Position Pointer counts and position range. Position uses MIDI's 14-bit sixteenth-note units. A shared port can include other devices. Isolate a unit for attribution. Start and end a fresh observation for each physical control. The report omits port IDs, event order, timestamps and SysEx. Empty results mean no supported messages were seen during that interval. This evidence cannot identify a unit uniquely, reconstruct a performance, measure jitter or back up firmware.

## Play Kick Solo

Choose **Kick Solo** to play just the tuned percussion voice. The first 12 pads cover C2–B2. MIDI notes select pitch. Drag a knob vertically, double-click to reset it or adjust its slider. Save or open the ten values as a Kick patch. **Show rack** retains the sound and releases the Solo input before opening the full rack.

| CC | Control | CC | Control |
| --- | --- | --- | --- |
| 40 | Pulse colour | 45 | Tone |
| 41 | Pulse level | 46 | Resonator pitch |
| 42 | Amp attack | 47 | Resonator bend |
| 43 | Amp decay | 48 | Resonator time |
| 44 | Drive | 49 | Accent |

The assignments follow [KORG's receive chart](https://cdn.korg.com/us/support/download/files/6ccaa99d5343b89209b19c07f47e3b0f.pdf). This original software model combines a pitched body, a brief filtered noise pulse and a saturating tone stage. Notes retrigger a single decaying voice. Note release lets the tail ring. Strike velocity scales our sound. The physical instrument's response and modified output require measurement. [Bench checklist](https://github.com/fantuz/KORG-VOLCA-revival/issues/331).

## Rehearse and compare

In FM Solo select **Backing** A–H before **Record**. Wait for **Armed**. The first new note starts a local loop of the selected scene, including any earlier performances. Only the new FM part is recorded. Stop and open **Original notes and grid** to compare pitch, onset, key release, sounding end and velocity with the destination bar and step. Shared cells can contain multiple original events. Place the second take on an unused VCO or scene.

In the FM take library or the Keys / BEATS placement dialog expand **Current scenes**. Each occupied cell lists the stored take number and its source bar. A dash means no stored Solo source is assigned there. Edited grid rows may take precedence over a stored performance. **Hear destination** plays a temporary mix of the first proposed scene with its tail. Placement and undo history do not change until you commit. Both features use a single 4/4 bar. The backing uses the recorder BPM and the preview uses base project BPM. Use Studio Play for the full chain, tempo map and changing meters.
