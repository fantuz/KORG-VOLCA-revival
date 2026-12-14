# MIDI workflows in eight open-source projects

14 December 2026 · This review compares the projects’ published guides and repositories with [Studio 1.3 Web](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.3.0/workstation/README.md). It covers documented workflows. We did not benchmark these applications on the same hardware.

**Studio’s strength is continuity from rehearsal to performance.** Open [Evening set](https://fantuz.github.io/KORG-VOLCA-revival/#evening), load *Cloud Atlas*, rehearse across a meter change at half speed, then export the song at its original tempo. Project MIDI carries an editable snapshot alongside playable events. The same project can supply six instrument stems, 23 part stems and scene cues for a DAW.

**The clearest gap in 1.3 is connecting a rig.** The player can select one input and one output, remap 14 channels, follow or send clock, capture three tone controls and trigger scenes. Live mapping is temporary. A channel number alone cannot tell a musician which parts a particular instrument can play.

## Which tool fits the job?

| Musician’s task | Documented approach | Implication for Studio |
| --- | --- | --- |
| Switch between Volca models | [Edisyn](https://github.com/eclab/edisyn) has a common Volca editor with distinct Drum single and split modes and Sample multi and single variants. | Ask for the model and mode together. Show the destination channel and pitch for each supported part before enabling output. |
| Organize FM2 sounds | [volca fm2 tools](https://github.com/mosynthkey/volcafm2-tools) edits programs and sequences, previews them with Dexed and exchanges DX7 SysEx. | Distinguish sending notes, previewing a sound and managing hardware programs. Studio 1.3 requests no SysEx permission. A saved song cannot restore a hardware patch. |
| Vary a pattern live | [Strudel](https://strudel.cc/learn/input-output/) lets code select MIDI devices by pattern, read keyboard and controller input, and adjust MIDI timing against audio. | Keep the familiar step grid. Offer a visible timing adjustment with units and a reset. One fixed offset cannot suit every interface. |
| Play a grid controller | [Seq66](https://github.com/ahlstromcj/seq66) combines a loop grid, mute groups, playlists and a MIDI Learn manager. Controller mappings live in separate files. | Give the performer a reusable mapping for scene changes and group mutes. Loading a shared song should leave the local rig alone. |
| Reuse a small controller | [Bespoke Synth](https://www.bespokesynth.com/docs/index.html) supports pages of assignments, relative encoders, value scaling and optional LED feedback. | Show the active bank and value range. Keep feedback explicit to avoid routing loops. Start with a few controls for the selected part. |
| Bind a knob and check timing | Ardour has [learn and unlearn gestures](https://manual.ardour.org/using-control-surfaces/generic-midi/midi-learn/) and [separate MIDI and audio calibration](https://manual.ardour.org/sessions-tracks/sessions/audiomidi-setup/). | Provide Learn and Clear buttons usable by keyboard or touch. Label exactly what each latency number measures. |
| Navigate without a mouse | [MuseScore Studio](https://musescore.org/en/accessibility) uses Tab between groups and arrows within them. Its [braille panel](https://handbook.musescore.org/navigation/braille) follows the current measure. | Make the grid a short keyboard journey. Announce part, step, pitch and state on demand. Avoid reading every incoming clock pulse aloud. |
| Continue a song in a DAW | [LMMS](https://github.com/LMMS/lmms) has dedicated beat, piano roll, song and mixer views plus plug-in instruments. | Keep a compact performance view and use [aligned exports](lmms.md) for detailed mixing. Preserve the tempo map and cue sheet alongside audio on a fixed grid. |

## What Studio 1.4 takes from this comparison

**Interface.** Input and output are visible together. One learned absolute knob follows the selected part. The settings are local to the session. Seq66 and Bespoke go further with reusable mapping banks and feedback.

**Instrument scope.** [Seven live profiles](devices.md) separate FM, FM2, Sample and Drum modes from the generic synth route. These profiles select notes and channels. Edisyn and the FM2 tools remain more suitable for patch editing. [Bridge integration](live.md#use-opentheremin-bridge) adds a continuous pitch and level input without requiring a patch transfer.

**A rehearsal advantage.** Studio previews the first 16 steps against a proposed output profile without opening a port. You can inspect channels, note counts, excluded parts and out-of-range notes before connecting. The next useful extension is an entire set check across multiple destinations.

**Responsiveness.** The [timing panel](latency.md) distinguishes a shorter scheduling lead, event delivery, clock variation and browser audio estimates. Use the measured results for comparisons within Studio. No same-rig test establishes a speed advantage over another application.

## Studio 1.5 follow-up

The same [controller map](maps.md) can now recall three assignments on a local installation. A [whole-set check](preflight.md) previews multiple outputs. Bidirectional controller feedback and moving maps across computers remain useful comparisons. The new [timing test](benchmark.md) compares the same score in the browser and packaged app before introducing MIDI, cables and external instruments.

## Next comparison tests

Extend these checks to real controllers, accessible navigation and rehearsals across Pages, the offline file and all three desktop platforms.

1. **Make the destination unmistakable.** Route a controller to Keys locally. Arm one external instrument and show exactly which notes will leave Studio. Disconnect it mid-note. Confirm output disarms, the song survives and reconnecting requires a deliberate choice.
2. **Measure under load.** Repeat [loopback](loopback.md) during a dense scene change. Compare missing messages, median and 95th-percentile delay, jitter and gate error. Record the runtime and audio settings. A local return excludes the physical instrument. A separate recorded reference is needed to measure audible response.
3. **Rehearse a device change offline.** Preview the next song against the local routing. Flag unsupported parts and channel conflicts before sending anything. Carry the set to another computer and match ports there without exposing device identifiers in the shared project.
4. **Test the performance view without a pointer.** Assign and clear a knob, switch scenes, mute a group and reach Panic with visible focus. Repeat with a screen reader. Verify the active destination remains understandable without color or animation.

Keep [plain MIDI, project snapshots and DAW stems](midi.md) distinct during comparisons. A third-party editor may retain the notes while dropping the project or its markers.
