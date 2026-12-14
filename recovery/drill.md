# Rehearse the loss of a Bass or Keys archive

This exercise answers a narrow question. If the first archive disappeared and the SYNC updater were unavailable, could the remaining archive reproduce the two original sets of ordinary controller files? The rehearsal uses invented bytes and temporary directories. It accepts no capture paths, sends no signals and leaves the instruments alone.

## Run the file rehearsal

From the repository root, use Python 3.10 or later. The standard library is enough.

```console
python -m recovery.drill
python -m recovery.drill bass
python -m recovery.drill keys
python -m unittest -v recovery.test_drill
```

The first command prints a JSON array of both results. A model name restricts the run to one result. The [Python module](drill.py) also exposes `run("bass")` and `run("keys")` for a single result. A missing check, corrupt archive or unexpected fault location stops the run.

## What the rehearsal actually checks

1. Generate a matching synthetic pair of service exports with distinct capture and session labels, coverage records and addressed block digests. The simulated source records use the service schema solely to exercise validation. All bytes originate in software.
2. Pin the pair with [the evidence checker](evidence.md). Hold the expected SHA-256 separately in memory. Copy the entire archive to a second temporary directory and validate the copy. Discard the first directory.
3. Recheck the surviving archive against the protected digest before creating a new directory. Preserve both sets of capture identities and rebuild the manifest from the copied exports. Its digest must equal the protected value.
4. Compare a simulated readback of both ordinary files against the reconstructed archive. Then run a separate trial for each block. Change one bit in the last byte of that block, keeping every other byte unchanged. Recalculate the candidate's own file and block digests. The protected comparison must identify exactly the affected controller, block ID, file offset and length.
5. Reject a readback from a different synthetic unit and a panel export missing one byte. The unit tests also reject a damaged surviving copy and an incorrect protected digest before reconstruction starts.

| Synthetic profile | Main bytes | Panel bytes | Ordinary bytes per pass | Faults localized |
| --- | ---: | ---: | ---: | ---: |
| Bass | 131,072 | 8,192 | 139,264 | 4 main and 64 panel |
| Keys | 262,144 | 8,192 | 270,336 | 4 main and 64 panel |

## Where the result stops

The mirror contains copies of both original captures. It contributes no independent observation of a controller. Temporary directories may share one physical disk. The exercise covers loss of a directory, with no evidence about survival of a disk failure. A real case needs separately protected storage and a trusted digest preserved outside the working archive.

The [ordinary file profiles](bench.md) exclude unresolved storage, protection, calibration, panel trim and the separate Keys product-information page. No test checks whether either instrument can be read, programmed or booted, or whether saved music survives. The missing SYNC path is an assumption in the exercise. No updater is involved. Both `physical_restore` and `whole_instrument` stay `unverified`. Continue [board-specific assessment](assessment.md) and [musical comparison](performance.md) independently.
