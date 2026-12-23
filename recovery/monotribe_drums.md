# Check intermediate drum hits after a Studio round trip

Keep the simulator set used for export. Leave **Keep exact Flux and drum takes** checked, open the exported project in Studio, then save a second copy from Studio. Run this check against the original set and the second copy.

```sh
node recovery/monotribe_drums.cjs original-set.json reopened.volca.json
```

The checker reads two local UTF-8 JSON files, each up to 4 MiB. It prints counts and differences without filenames, music values or private project notes. It opens no MIDI ports and makes no file changes.

| Exit code | Meaning |
| --- | --- |
| 0 | At least one drum row needed extra data and every checked row passed. |
| 1 | A row differs or there were no drum details to check. |
| 2 | Missing, invalid or ambiguous input. Duplicate JSON keys and duplicate drum rows fail validation. |

## Read the report

The scope is kick, snare and hat rows that use half-step hits, rolls, noncontiguous active pads or a rotated starting position, plus any drum attachments in Studio. Each row belongs to a scene and a unit. Scene A corresponds to pattern 1. Unit B refers to the second virtual instrument.

* **state** identifies missing, extra or present rows. A grid-only compatibility export drops drum attachments. Single-unit export also leaves the other instrument out. Updating a copy can retain extra rows from the original Studio project.
* **stale** means the Studio grid has changed since the drum settings were saved. Studio and the simulator use the edited grid for that row. **changedPads** lists physical pad numbers and changed field names, even for disabled pads. **rotationChanged** checks the start within the active cycle. **layoutChanged** compares the physical pads after reopening in the simulator.
* **studioStep** and **simulatorStep** identify the first local step whose strike timing or velocity differs from the original, starting at 1. A null value means no difference was found or the row had no source counterpart. The checker expands the original pads, compares Studio's playback events, then checks the reimported pads over a complete joint period of the row lengths. Linked units advance during their own turns only.

A hidden pad edit can fail the check while playback still sounds identical. This tool checks drum patterns locally. It cannot confirm song arrangement, mix, drum timbre, a device backup or physical recovery. See the [Studio exchange guide](../monotribe/studio.md) for the conversion rules. Run the synthetic tests with `node --test recovery/test_monotribe_drums.cjs`.
