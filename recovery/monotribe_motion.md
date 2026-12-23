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

This check concerns the local musical data. It cannot verify rendered audio, external MIDI delivery, separate Studio arrangement automation, a device backup or a hardware restore. See the [exchange guide](../monotribe/studio.md) for conversion rules. Run synthetic checks with `node --test recovery/test_monotribe_motion.cjs`.
