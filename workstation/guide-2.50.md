# Studio 2.50 · Record a Rack performance

[Open MIDI Rack](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) · [Kick](https://fantuz.github.io/KORG-VOLCA-revival/kick-solo.html) · [NuBass](https://fantuz.github.io/KORG-VOLCA-revival/nubass.html) · [Drum](https://fantuz.github.io/KORG-VOLCA-revival/drum.html) · [Hardware setup](guide-2.49.md#start-with-one-cable) · [Verification](results-2.50.md)

## Start with one sound

Open a Solo page to play without a song, or use the instrument buttons in Studio. The browser and packaged app share their instrument engines. The new pages are independent files in the offline ZIP. No sample downloads, MIDI permission or hardware are required to play them. Click a pad once to start audio. Drag rotary controls vertically, double-click a dial to reset or focus the slider and use arrow keys.

| Instrument | Panel and playing surface | Rack channel |
| --- | --- | --- |
| [Keys](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) | Gold panel, voice selection, filter, modulation, envelope and delay | 1 |
| [Bass](https://fantuz.github.io/KORG-VOLCA-revival/bass.html) | Silver oscillator bank, filter and tuning controls | 2 |
| [BEATS](https://fantuz.github.io/KORG-VOLCA-revival/beats.html) | Dark panel with red part divisions and ten pads | 10 |
| [Kick](https://fantuz.github.io/KORG-VOLCA-revival/kick-solo.html) | Blue resonator, pulse and amplifier controls, twelve tuned pads | 3 |
| [FM](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo) | Six operator strips and keyboard in Studio | 4 |
| [MONOTRIBE](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) | VCO, VCA, light filter panel, LFO and sliding ribbon. [Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) retains the sequencer. | 5 and 6 for independent synths |
| [NuBass](https://fantuz.github.io/KORG-VOLCA-revival/nubass.html) | Green oscillator display, sub level and saturation, filter, envelope and LFO | 7 |
| [Drum](https://fantuz.github.io/KORG-VOLCA-revival/drum.html) | Select a part above the controls. Use the lower pads to strike without changing the edit selection. The bottom row controls the shared resonator. | 8 |

The panels use original graphics and sound models. Control groups, colors and playing surfaces borrow from the instruments. Screen and file controls are software features. The MONOTRIBE panel follows [KORG’s control guide](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf). This is a musical approximation. No circuit match, tube calibration, factory samples or firmware emulation is implied.

## Switch the MONOTRIBE finish

Choose **V2 Yellow** on [Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html), [Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) or either MONOTRIBE strip inside the Rack. Press it again for graphite. Studio stores the finish as a local preference where storage is available. Pages on the same origin share it. Separate local files may each have their own preference. No patch data or MIDI mapping changes.

Try a [yellow Solo preview](https://fantuz.github.io/KORG-VOLCA-revival/solo.html?finish=yellow) or [yellow Live preview](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html?finish=yellow). The link previews the finish on each load. Open the ordinary page to follow your saved setting. The design takes inspiration from [KORG’s printable V2 overlay](https://www.korg.com/us/support/download/others/0/310/1924/). The switch says nothing about the operating system installed on a physical unit.

## Record the Rack

1. Open **MIDI Rack**. Use the pads or choose **Enable MIDI** in desktop Chrome or Edge. With a Roland interface, connect each instrument’s OUT to a separate numbered IN or assign distinct channels. For two instruments with the same channel, choose different physical inputs. Check the selected port with one instrument at a time. The Rack opens no MIDI output.
2. Choose sounds and channels. Load an old seven-strip setup if desired. The last two strips start fresh. **Match ports** leaves missing or ambiguous names disconnected. Use [MIDI Learn and soft takeover](guide-2.49.md#learn-a-knob) to map a control.
3. Expand **Record & replay**. Check the strips to include. Muted strips are skipped at arm time. Choose a file tempo and optional backing. Press **Record**, wait for **Armed**, then play. An accepted note or change starts one shared clock. Switching the displayed strip keeps the others playing. A late entry retains its offset. Empty strips are omitted.
4. **Stop**, then listen to **Full mix** or one strip. **Save take**, **WAV** and **MIDI** follow that choice. **Store in project** always stores all captured strips. Save the project or Project MIDI. Choose **Recall from project** in the Rack to return to the stored take. An opened take does not replace your live patches or routes.
5. Save a copy before the next pass. The Rack holds one working take and the song holds one saved take. Arming and stopping without events keeps the previous pass. There is a two-minute or 16,384-event limit, whichever comes first. Losing a routed input, leaving the window, suspending audio or closing the dialog stops capture. Reopen the same Rack to save a partial take before navigating away.

| Save option | What travels |
| --- | --- |
| Save rack | Nine patches, routing hints, mute flags and MIDI profiles. Names and optional labels can identify equipment. |
| Save take | Initial sounds, channels, microsecond offsets, strikes, releases and accepted movement. Includes pedal and pitch where supported. No port names. This is the most complete standalone performance file. |
| Store in project | A separate copy of the whole take for recall. Only a placed Kick enters song playback automatically. Other Rack tracks remain available for independent audition or DAW export. |
| MIDI | Type 1, 960 PPQ, constant tempo and separate named tracks. Uses raw note velocities and factory CC positions where available. Learned CC numbers, patches and unmapped movements stay out of the sequence. Route same-channel tracks to different DAW outputs as needed. |
| WAV | Local mono 44.1 kHz, 16 bit, 1.5 s tail. The software render excludes backing and external instruments. It sums clean strips and soft-limits the result. The live monitor has its own compressor. |

The clock measures accepted software actions. USB delivery and browser scheduling can affect timing. It does not measure hardware latency. The file tempo sets MIDI tick conversion. Change song tempo in Arrange. The Rack contains the two MONOTRIBE synths. Capture Flux and the individual rhythm parts with MONOTRIBE Live.

## Place Kick

Record with **Kick Solo** in Studio or open a saved Kick take from the [independent page](https://fantuz.github.io/KORG-VOLCA-revival/kick-solo.html) in the Rack. The [Kick chart](https://cdn.korg.com/us/support/download/files/6ccaa99d5343b89209b19c07f47e3b0f.pdf) and [control table](guide-2.49.md#play-kick-solo) describe the starting assignments.

- **Kick motion** edits stepped controls. Select an existing point to change or delete it, or choose **New point**. Enter time in milliseconds and a value from 0 to 100. **Undo edit** restores the previous working take. MIDI velocity stays separate from the accent setting.
- **Replace Kick row** stores the entire take and projects its first destination bar onto the selected scene. The first occurrence of that scene supplies the tempo map, with bar one as fallback. The first attack appears in each grid cell. Extra attacks and sub-step motion play through the native Kick engine in live audio, offline mixes and stems. The row has up to 16 visible steps. Longer bars can share cells.
- A cell edit takes precedence over that cell’s stored attacks. Changing row length uses grid attacks. A single placement supplies the sound for all Kick scenes. Other scenes use their grid notes. Placing again changes the native source. The prior grid stays in the song. **Return Kick to grid sound** removes the native placement and keeps the project take. Use Studio **Undo** to recover the previous row.
- **Compare dry hit** reads one dry WAV locally, up to 4 MiB and ten seconds. Record an isolated strike at the same pitch and velocity with no effects. The tool estimates rising crossing rates for the first synthesized hit and the left channel in three windows after onset. A dash indicates sparse or inconsistent crossings. Saturation, pulse, noisy attacks and nearby hits can mislead it. The comparison never plays the file or adds it to a project.

## Rehearse a scene

Choose a single bar or **Song** in the Rack. A prepared guide loops from the first accepted action or from Play. It follows the original arrangement, including inherited tempo, meter and changes within a bar. The backing is for monitoring and stays out of take exports. The render limit is 120 seconds. Choose an individual bar for a longer show.

FM Solo adds separate backing choices for later appearances of the same scene. **Hear destination** in FM, Keys and BEATS uses the first matching arrangement bar. Unused scenes borrow bar one. With a map, the song clock wins. Without it, FM can use its take BPM. One FM backing cycle maps to one portable 16-step take bar, even in another meter. The original mixed-meter performance is best kept as a Rack take. A live seek cannot reconstruct the prior filter or delay tail.

## Compare hardware observations

In **MIDI Learn → Hardware fingerprint** isolate one input, give it a label, start observation, move one knob over the same travel, then stop. Save the report. Repeat on the same port with the same action, channel, duration and clock conditions. Open **reference A**, then **Compare file B** or **Compare stopped observation**. Save differences if useful.

Compare CC ranges and counts, channels, notes, releases, pitch bends, clock and transport. Song Position Pointer uses sixteenth-note positions. Active Sensing counts incoming messages. Older reports can say *unreported*. A newly observed zero is different from an unmeasured field. *Unseen* means absent from that session. Device names and optional labels can appear in reports. Review them before sharing. No report includes SysEx, timestamps or note order. Nothing here proves a particular firmware version or a complete backup.

[NuBass](https://cdn.korg.com/us/support/download/files/002bae1cd7751c5f3ac6e5c51f08b7e0.pdf) uses CC 40–50. [Drum](https://cdn.korg.com/us/support/download/files/68ae4f439b41bcb2cdc8350874a84cec.pdf) uses selected single-channel mappings and shared CC 116–119. Six white notes C, D, E, F, G, A repeat by octave in this model. The source menu simplifies hardware combinations. Split-channel mode is outside this version. Monitor the actual OUT kit before assuming any knob transmits.
