# Verify the same Bass or Keys after service

This offline check answers one question. **Do the post-service main and panel exports match the two independently captured while this unit worked?** It compares ordinary flash only. The [independent recovery plan](independent.md) describes the additional evidence needed for calibration, settings, protection, personal music and a working instrument.

## Try it with synthetic files

Run from the repository root using Python 3.10 or newer. These tests create temporary mock exports for both models. No hardware, vendor image or extra package is needed.

```console
python -m recovery.evidence demo
python -m unittest -v recovery.test_evidence
```

The demo changes one bit in each of the four main and 64 panel blocks at once. It requires all 68 differences to be detected, then checks a clean simulated readback. The demo uses temporary files only. It exercises the comparison, with no programming or acquisition.

The tests include a changed manifest, identical edits to both originals, a blank block, missing panel data, an unread block, a wrong unit, reused capture IDs and several damaged blocks in one readback.

## Preserve an authorized baseline

For a future service session, use only exports you may retain. Ask for two separate reads of the same stable, working state. Keep a private service record of who acquired them, how, when and which areas were unavailable. A copied file can pass a hash check.

Use one private folder per unit and baseline. Under it, put each capture in its own subfolder named `first` or `second`. Each must contain `main.bin`, `panel.bin`, the six-field [identity.json](independent.md#try-the-file-comparison-without-hardware) and `coverage.json`. Use distinct capture IDs. Keep the unit alias, model, board revision and both chip names identical. The example uses Bass. For Keys use a separate folder and the Keys profile.

For **each** capture, including `after`, transcribe the service tool's read results into `coverage.json`. The JSON object has two arrays in ascending address order.

| Key | Entries | Region per entry |
| --- | ---: | --- |
| `main` | 4 | Bass block IDs 2, 3, 1, 0 or Keys 4, 5, 3, 2 in [file order](bench.md) |
| `panel` | 64 | 128 bytes each, from block 0 through 63 |

Use the string `"read"` only for a confirmed successful read. Record missing or uncertain results as `"unknown"`. Any other status or count stops verification. Preserve the underlying service log. The declaration is a human assertion. An exporter may supply filler for unreadable data, even when lengths and repeated hashes agree. See [Infineon's ISSP specification](https://www.infineon.com/assets/row/public/documents/30/436/infineon-issp-programming-specifications-programming-specifications-en.pdf#page=19), table 2-3 and section 2.11.

```console
python -m recovery.evidence pin recovery/records/bass-A
```

The command requires matching exports of both controllers. It rejects known updater bodies, wrong sizes, repeated halves and uniform blocks. A blank area can be legitimate. Ask service to account for it if the check stops. Use the [snapshot comparison](independent.md#try-the-file-comparison-without-hardware) for partial evidence when a panel export is unavailable.

This creates `baseline.json` once, including identity, both capture IDs, file sizes and SHA-256 hashes for both coverage declarations, each binary and all 68 regions. **Keep the printed 64-character digest separately**, for example on paper with the unit's private service record. Keep the manifest and both original folders unchanged. Recomputing the digest from the files under review would defeat this check.

## Check a fresh readback

Put the service readback in `after` with its own capture ID. When possible, request it before first startup. Replace `PROTECTED_DIGEST` with the previously saved digest.

```console
python -m recovery.evidence verify recovery/records/bass-A --sha256 PROTECTED_DIGEST
```

Verification checks the manifest against the protected digest and reconstructs it from the original pair. It then checks the readback identity and both files. A nonzero exit means stop and review. For differing contents, `differences` lists every affected region by vendor block ID, decimal file offset and region length in bytes, plus any file length mismatch. An extra trailing byte can cause a length mismatch with no changed region.

Exit zero means both ordinary flash files matched. The tool cannot prove the origin or independence of the captures, detect every fabricated fill or test a physical restore. A selective repair or first boot may legitimately change data. Preserve discrepancies and ask for an explanation before interpreting the result. Keep all exports, manifests and reports private.
