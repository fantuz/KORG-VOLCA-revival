# Exchange Monotribe patterns with VOLCA Studio

Use **VOLCA Studio → Import Studio** in the [simulator](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) to open a single Studio project (`.volca.json`). Review the conversion before accepting it. The simulator reads the project locally and uses Studio's own [project validator](../workstation/project.js), including its migration for older four-scene projects. A preservation archive, Studio library or MIDI file needs a different reader.

## Try a round trip

1. In [Studio](https://fantuz.github.io/KORG-VOLCA-revival/), save a project with both Monotribes and another instrument. Keep that file.
2. Import it in the simulator. Scene **A** becomes pattern **1** and **H** becomes **8**. The letters A and B on the instrument selector still mean the two Monotribes.
3. Edit the synth on one unit and a drum on the other. Choose **Update a copy** to download the edited Studio project. Open that copy in Studio and compare the other instruments and the edited rows with the original.
4. Use **Save project** in the simulator as well if you want to keep gestures, sounds and exact pad positions. That save contains the simulator set only. The imported Studio source is available in memory during editing. Reloading the page or reopening the simulator set alone loses that association.

| Choice | What the downloaded Studio project contains |
| --- | --- |
| **Update a copy** | Replaces Monotribe sequences by pattern number in a copy of the imported Studio project. Keeps the original name, metadata, other instruments, samples, mixer, patches, effects, locks by step position, automation, tempo, timing map, selected scene, chain and link mode. An unedited native project survives this operation with identical data. Legacy projects use the current Studio file format. |
| **New Studio project** | Starts with empty Studio tracks and fills just the Monotribes. Uses the simulator tempo, selected pattern and chain. One Studio 8/4 bar gives each scene the same 32 steps as one simulator chain entry. |

**Check scene numbers after deleting or moving patterns.** Updating a copy writes pattern 1 to A, pattern 2 to B and so on. Any remaining Studio scenes stay intact. A single-unit pattern updates only the chosen instrument. The other unit keeps its original Studio sequence in a copy and stays blank in a new project. In a copy, original mutes, automation, levels and scene order can change what you hear.

## What moves between the two players

Both directions carry independent synth, kick, snare and hat rows for each unit. Review counts cover one pass per converted lane in each pattern, excluding hidden pads. Synth counts include main and intermediate pitch slots, including tied notes. Drum counts include occupied main steps. Chain repetitions do not multiply the counts.

| Feature | Conversion |
| --- | --- |
| Synth pads | Carries MIDI pitch including zero, gate in 24 ticks per step, tie and the optional halfway pitch. Studio uses its own dynamics. Imported synth expression starts at 100. A silent simulator volume pad can sound in Studio. |
| Drums | Main velocity transfers exactly. Studio's Monotribe rows store one hit per step. The review counts omitted roll strikes and half-step hits. |
| Skips and loop position | Every Studio row has eight cells and a playing length. Short rows import with their unused tail disabled. Export packs active pads first, rotated to the current 32-step window, followed by disabled pads in their original order. Studio locks remain at their original indices when updating a copy. |
| Flux | Enabled recordings replace the corresponding synth row on export. Each onset moves to the nearest available grid position at 12-tick intervals, capped at tick 180. Pitch rounds to a semitone. If onsets coincide, the longest gate wins, with earlier events winning ties. Long holds split into tied steps. A step with both pitches shares one gate. Slides between pitches retrigger. Disabled recordings remain in the simulator file. |
| Linked units | Studio has one link switch for all scenes. Import follows it everywhere. A new project follows the first chain entry when chaining, otherwise the selected pattern. Check the warning if patterns alternate between linked and simultaneous playback. |
| Song arrangement | Import keeps all eight scenes and the first 16 order entries, even when chaining is off. Simulator chain entries restart after 32 steps at the base BPM. Studio can vary meter and tempo and carry a repeating scene's lane positions forward. Updating a copy keeps the complete Studio arrangement. |
| Sound and mix | The simulator plays its own sounds. Studio mutes, solo, effects, locks, patches, automation and other instruments stay in Studio. Studio projects do not encode the simulator's analog controls or modulation. |

For more precise gesture timing and extra drum strikes, export performance MIDI. For the simulated sound, export WAV. Keep the original projects for editing. None of these files contains a device backup or firmware.

## Offline checks

Run `node --test monotribe/test_studio.cjs` from the repository root. The tests use Studio's own project creation, validation, timeline and event functions. They compare both units, linked turns, hidden cells, an edited project with samples and automation, migration, malformed data and conversion losses. No MIDI device is required.
