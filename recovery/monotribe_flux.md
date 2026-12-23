# Verify Flux after a Studio round trip

The check also expands one full turn of [native Studio playback](../workstation/native.md) for each enabled, matching take. It compares attacks, silence, duration and pitch in cents with the source on every tick. A disabled or mismatched take shows `playbackTicks` of zero. Otherwise all 192 ticks are checked and `firstPlaybackDifference` is null for a match or a zero-based tick for the first difference. An exact disabled take can still pass storage verification. This test covers the local musical events before mixing. It cannot establish audible latency, the sound of a patch or physical recovery. Check [half-step hits and rolls](monotribe_drums.md) separately.

Keep a simulator set with at least one ribbon take. Export a [Studio project](../monotribe/studio.md) with Flux preservation enabled. Reopen the project in Studio and save another copy. Compare that copy with your original simulator file from the repository root.

```sh
node recovery/monotribe_flux.cjs original-set.json reopened.volca.json
```

The tool reads two local JSON files and prints a report to standard output. It never opens MIDI ports or modifies the files. Keep original music private. Each file must be UTF-8 and at most 4 MiB. An initial byte-order mark is accepted. Duplicate keys, duplicate takes for the same scene and unit, and malformed projects fail validation.

| Exit code | Interpretation |
| --- | --- |
| 0 | At least one take exists and all takes, switches and corresponding Studio grids pass. |
| 1 | Valid files with differences or no takes to verify. Check the per-lane report. |
| 2 | Missing or unreadable input, invalid data, or wrong arguments. No partial report is printed. |

## Read the report

Scene A corresponds to pattern 1, through H for pattern 8. The unit letter identifies one of the two virtual Monotribes. The check covers switched-off recordings and patterns outside the active chain. It never matches two recordings by pitch similarity.

* **data** compares event order, onset, pitch in cents, gate and tie. A one-cent edit can leave the Studio grid unchanged and still fail verification. The first changed event is numbered from 1. Only field names and counts appear in the report.
* **missing** means a source take has no saved counterpart. A compatibility export intentionally drops every take. **extra** means Studio contains another take, which can occur when updating only some scenes in an existing project.
* **stale** means the current Studio row disagrees with the saved length or steps, or the simulator could not safely re-enable the saved gesture. An edit to a hidden cell also counts. Keep the original files until you have reviewed the named scene and unit.
* **flagChanged** compares the original and stored Flux switches. **reopenedFlagChanged** compares the original with the switch after the simulator imports the Studio project. A changed Studio note can leave the switch stored on but force the reopened recording off. A new single-unit export also deliberately stores a hidden unit's recording switched off.

These counts can overlap. The comparison concerns ribbon data and the corresponding synth rows only. A pass does not establish complete simulator recovery, an identical audio render, a device backup, or physical restore. The checker uses the real Studio validator and simulator importer. It independently compares the stored events and the reopened data against the supplied source. Its synthetic tests run with `node --test recovery/test_monotribe_flux.cjs`.
