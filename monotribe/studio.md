# Exchange Monotribe patterns with VOLCA Studio

**New in 2.27** · [Keep a complete Live original](../recovery/monotribe_original.md), including synth and drum patches and unused patterns. On import, **Open original Live set** recovers the archived performance. **Import both units** follows the editable grids and takes as described below. New exports include the original by default. Updating a copy preserves the existing original while editing the active tracks. For a new export to 2.26, clear **Include a full Live original**.

Use **VOLCA Studio → Import Studio** in the [simulator](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) to open a single Studio project (`.volca.json`). Review the conversion before accepting it. The simulator reads the project locally and uses Studio's own [project validator](../workstation/project.js), including its migration for older four-scene projects. A preservation archive, Studio library or MIDI file needs a different reader.

[Hear the native player](../workstation/native.md) or open [Ribbon Relay](https://fantuz.github.io/KORG-VOLCA-revival/#ribbon) directly. Choose **Load**, confirm and press **Play**.

## Try a round trip

1. In [Studio](https://fantuz.github.io/KORG-VOLCA-revival/), save a project with both Monotribes and another instrument. Keep that file.
2. Import it in the simulator. Scene **A** becomes pattern **1** and **H** becomes **8**. The letters A and B on the instrument selector still mean the two Monotribes.
3. Edit the synth on one unit and a drum on the other. Choose **Update a copy** to download the edited Studio project. Open that copy in Studio and compare the other instruments and the edited rows with the original.
4. Use **Save project** in the simulator as well to keep its tones, modulation, drum kit and exact window selection. That save contains the simulator set only. The imported Studio source is available in memory during editing. Reloading the page or reopening the simulator set alone loses that association.

| Choice | What the downloaded Studio project contains |
| --- | --- |
| **Update a copy** | Replaces Monotribe sequences by pattern number in a copy of the imported Studio project. Keeps the original name, metadata, other instruments, samples, mixer, patches, effects, locks by step position, automation, tempo, timing map, selected scene, chain and link mode. An unedited native project survives this operation with identical data. Legacy projects use the current Studio file format. |
| **New Studio project** | Starts with empty Studio tracks and fills just the Monotribes. Uses the simulator tempo, selected pattern and chain. One Studio 8/4 bar gives each scene the same 32 steps as one simulator chain entry. |

**Check scene numbers after deleting or moving patterns.** Updating a copy writes pattern 1 to A, pattern 2 to B and so on. Any remaining Studio scenes stay intact. A single-unit pattern updates only the chosen instrument. The other unit keeps its original Studio sequence in a copy and stays blank in a new project. In a copy, original mutes, automation, levels and scene order can change what you hear.

## Keep the original Flux take

By default a Studio project with Flux contains both an editable eight-step Studio grid and the original ribbon data. **Studio plays enabled takes while their grids still match.** Reopening the project in the simulator recovers each exact onset, pitch in cents, gate and tie, including gestures that collide on one Studio step. The saved event data is independent of the artist and notes fields.

* A take stays on or off as recorded. In a new single-unit export a take on the unselected unit is saved switched off so it cannot introduce sound. Updating a copy leaves the unselected unit's original Studio data intact. Turning Flux off reveals the underlying synth pads when saved, or the Studio grid for older projects.
* The review warns by scene and unit if a Studio synth sequence changed. The simulator keeps the edited notes and loads the exact take switched off. It checks the playing length and all eight cells, including hidden notes, halfway pitches, gates and ties. For an enabled take it also recomputes the grid. Edits to mixer settings, locks or drum patterns leave the take available.
* A take belongs to its original scene number and unit. Swapping distinct synth rows in Studio can leave both takes switched off. Identical grids are indistinguishable. Updating an unchanged copy keeps the saved comparison data. Re-enabling the old take and updating a copy protects newer Studio notes. Use **New Studio project** to make a separate version with the take playing.

For an independent [offline check](../recovery/monotribe_flux.md), keep the original simulator save and a fresh Studio save of the exported project. Run `node recovery/monotribe_flux.cjs original-set.json reopened.volca.json`. This checks the event data, the switches and whether the takes still match the Studio notes.

## Keep half-step hits, rolls and skipped drum pads

Each drum step has two 12-tick halves. The first uses the main velocity and the second uses its own velocity. A roll of three can fire at ticks 0, 4 and 8 in the first half and ticks 12, 16 and 20 in the second. A zero main velocity still allows a hit in the second half. Studio's editable grid shows the main velocities. The extra strikes play from the attached drum data.

The simulator preserves all eight physical pads on each drum row that needs more than the grid can store. It packs enabled pads in play order, rotating them to the selected 32-step window. Linked units advance only during their own turns. The remaining disabled pads occupy the hidden tail. On reimport the simulator looks for a common window that restores the original pad positions. If a change in link mode or playing length rules that out, it warns and keeps the audible order with packed pads.

**A velocity or length edit in Studio switches that row to the grid.** All eight velocities count, including hidden cells. Other rows keep their rolls and intermediate hits. Mixer and lock edits leave the saved drum take active. The import review identifies each changed drum row. Its earlier pad settings remain in the original Studio file. Updating an unchanged copy preserves those settings. For an independent check of the attachment, physical pad positions and strike timing, run the [drum comparison](../recovery/monotribe_drums.md).

## Keep synth volume and controller curves

With **Keep exact Flux, drums and synth motion** checked, Studio saves pad volumes, the underlying synth sequence and four per-unit controller lanes wherever needed. Try **Ribbon Relay**, select the Monotribe rack, then open **Synth motion**. Unit A has a brightness curve and unit B has vibrato. Edit a volume slider, draw a curve or select a tick and value. Save a Studio project, import it into the simulator and compare both units. The [offline motion check](../recovery/monotribe_motion.md) can verify the files directly.

Each pattern can have its own curves on both units. The simulator and Studio retain the recorded points at ticks 0–191. The last value of each controller carries across the loop until the next point. An eight-step Flux gesture can therefore run over a five-pad volume sequence. Disabled pads keep their settings. Only active pads advance the volume sequence. A linked unit advances during its own turn.

| Controller | Studio playback |
| --- | --- |
| CC 1 | Vibrato depth |
| CC 7 | Volume |
| CC 11 | Expression |
| CC 74 | Brightness |

**Editing the Studio synth grid changes playback for that unit.** The stored motion stays inactive if the playing length, any of the eight cells or the required Flux state no longer matches. The edited notes take priority. Other drum and synth rows stay independent. Undo the edit to use the earlier motion again. A plain Studio row imports with volume 100. Importing active controller points produces a simulator v3 set.

Studio arrangement automation remains separate. When both sources target the same output channel and controller, the arrangement owns that MIDI controller. With no local CC 11 curve, pad dynamics can use CC 11. With an explicit curve, note-on velocity carries pad dynamics instead. A standard MIDI sequence cannot represent every setting during a sustained note. Project MIDI also embeds the Studio data.

Older Studio readers can reject the optional `monotribeFlux`, `monotribeDrums` and `monotribeMotion` fields. Clear **Keep exact Flux, drums and synth motion** to make a compatible copy. This removes all three fields across the entire project, including untouched scenes and disabled recordings. A silent volume pad can sound in a grid-only copy. Keep the original files. Projects with no attached takes already use the ordinary Studio format.

## What moves between the two players

Both directions carry independent synth, kick, snare and hat rows for each unit. Review counts cover one pass per converted lane in each pattern, excluding hidden pads. Synth counts include main and intermediate pitch slots, including tied notes. Drum counts include occupied main steps. Chain repetitions do not multiply the counts.

| Feature | Conversion |
| --- | --- |
| Synth pads | Carries MIDI pitch including zero, gate in 24 ticks per step, tie and the optional halfway pitch. Exact transfer also keeps skipped pads, their volume settings and the active-pad starting phase. |
| Drums | Main velocity transfers exactly. The review reports extra roll strikes and half-step hits separately. The compatibility copy keeps main hits only. |
| Skips and loop position | Every Studio row has eight cells and a playing length. Short rows import with their unused tail disabled. Export packs active pads first, rotated to the current 32-step window, followed by disabled pads in their original order. Studio locks remain at their original indices when updating a copy. |
| Flux fallback grid | Studio also receives an editable approximation for grid playback. Each onset moves to the nearest grid position at 12-tick intervals, capped at tick 180. Pitch rounds to a semitone. If onsets coincide, the longest gate wins, with earlier events winning ties. Long holds split into tied steps. A step with both pitches shares one gate. The original ribbon data keeps its exact pitch changes. |
| Linked units | Studio has one link switch for all scenes. Import follows it everywhere. A new project follows the first chain entry when chaining, otherwise the selected pattern. Check the warning if patterns alternate between linked and simultaneous playback. |
| Song arrangement | Import keeps all eight scenes and the first 16 order entries, even when chaining is off. Simulator chain entries restart after 32 steps at the base BPM. Studio can vary meter and tempo and carry a repeating scene's lane positions forward. Updating a copy keeps the complete Studio arrangement. |
| Sound and mix | The simulator plays its own sounds. Studio mutes, solo, effects, locks, patches, arrangement automation and other instruments stay in Studio. Analog controls, LFO settings and per-drum sound settings stay in the simulator set. |

Use simulator performance MIDI for a DAW and WAV for the simulated sound. Keep the original projects for editing. None of these files contains a device backup or firmware.

## Offline checks

Run `node --test monotribe/test_studio.cjs` from the repository root. The tests use Studio's own project creation, validation, timeline and event functions. They compare both units, linked turns, hidden cells, an edited project with samples and automation, migration, malformed data and conversion losses. They also round-trip 3,072 Flux events and all 48 drum rows across both units in all eight scenes and test edits to individual rows. No MIDI device is required.
