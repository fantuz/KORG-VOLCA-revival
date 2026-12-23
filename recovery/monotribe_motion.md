# Verify synth volumes and controller curves

Keep the original simulator set. Export with **Keep exact Flux, drums and synth motion** enabled. Open the Studio project and save another copy. From the repository root, compare the simulator file with the copy saved by Studio.

```sh
node recovery/monotribe_motion.cjs original-set.json reopened.volca.json
```

The command reads two UTF-8 JSON files up to 4 MiB each and prints a report. It opens no device ports and writes no files. Reports omit filenames, notes, controller values and personal project labels.

| Exit | Meaning |
| --- | --- |
| 0 | At least one synth row needed motion data and every checked row matched. |
| 1 | Differences were found, or neither file contained motion evidence. |
| 2 | Invalid arguments, unreadable files, malformed content or ambiguous duplicate keys or rows. |

Each reported lane belongs to a scene and unit. Scene A maps to pattern 1. Unit B is the second instrument. CC 1, 7, 11 and 74 can each carry a point on every tick. At full capacity that gives 12,288 saved points across eight patterns and two units.

* **state** shows a present, missing or extra row. Grid-only export intentionally omits motion. A single-unit export can omit the other unit. Updating a copy can retain rows from the original project.
* **changedPads** includes changes on skipped pads. **changedControllers** identifies which controller numbers differ. **rotationChanged** and **fluxChanged** report which playback assumptions changed.
* **stale** identifies data no longer matched to its Studio synth grid or Flux state. **reopenedChanged** compares the original with the result of reimporting the Studio file. An edit can disarm an intact recording, so a stale lane can have no changed points.
* **volumeStep** and **controllerStep** identify the first differing local playback step, starting at 1. The checker derives the volume cycle and controller wrap independently from the source, then compares Studio's active values and scheduled controller events. Null means no differing step was observed or there was no source row.

## What the check can establish

The [KORG version notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) document synth volume recording with Flux enabled, separate Active Step choices per part and linked playback after step eight. The [owner’s manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) describes startup choices for an initial, saved or demo sequence. An unexpected first pattern alone cannot establish data loss.

Keep three kinds of evidence separate for each unit.

| Evidence | What to compare | What can be missed |
| --- | --- | --- |
| Original simulator set and Studio copy | Eight underlying pad levels, active mask, rotation and all controller points | An audio comparison can miss skipped pads and repeated values. |
| Existing audio and MIDI traces, if available | Unit identity, clock source, a held note spanning a level change and each direction of the handoff | A MIDI timestamp records a request or an arrival. It does not measure acoustic onset. |
| Saved hardware state | Which startup choice was documented and whether the recording came from live edits or a recalled sequence | A simulator file contains neither the unit’s memory nor its retrofit wiring. |

A synthetic full-capacity test passes 12,288 points through Project MIDI and verifies 16 exact rows after reopening. Changing only CC 74 at tick 191 on H/B yields 15 exact rows and flags local step 8 on the remaining row. The tick resolution, pad representation and CC assignments describe this software. They do not establish KORG’s internal encoding or a particular retrofit’s response.

For [paired sync evidence](tribe_sync.md), keep both units’ original records and traces unchanged. No recall, power cycle, memory write or firmware operation is needed for this comparison.

This check concerns the local musical data. It cannot verify rendered audio, external MIDI delivery, separate Studio arrangement automation, a device backup or a hardware restore. See the [exchange guide](../monotribe/studio.md) for conversion rules. Run synthetic checks with `node --test recovery/test_monotribe_motion.cjs`.
