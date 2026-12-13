# Verify the same Bass or Keys after service

This offline check answers one question. **Do the post-service main and panel exports match the two independently captured while this unit worked?** It compares ordinary flash only. The [independent recovery plan](independent.md) describes the additional evidence needed for calibration, settings, protection, personal music and a working instrument.

## Try it with synthetic files

Run from the repository root using Python 3.10 or newer. These tests create temporary mock exports for both models. No hardware, vendor image or extra package is needed.

```console
python -m recovery.evidence demo
python -m unittest -v recovery.test_evidence
```

The demo changes one bit in each of the four main and 64 panel blocks at once. It requires all 68 differences to be detected, then checks a clean simulated readback. Other examples locate a cached interval, a block swap and repeated regions in otherwise complete exports. The demo uses temporary files only. It exercises the comparison, with no programming or acquisition.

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

## When service supplies both HEX and binary

**13 December 2026 · Synthetic Bass and Keys tests.** Two full 8,192-byte panel binaries matched exactly. One accompanying HEX file omitted a single address whose binary value was zero. The new check stopped before creating the baseline. A zero in a binary can represent either an observed value or a gap in the source.

Ask which file came directly from the tool, which conversions ran and what address corresponds to byte zero. [SRecord's binary file manual](https://manpages.debian.org/trixie/srecord/srec_binary.5.en.html) explains how holes can read back as zeros. [GNU objcopy](https://sourceware.org/binutils/docs/binutils/objcopy.html) can start a binary at the lowest copied load address, fill gaps and pad its end. These are examples of possible transformations. No specific service setup has been confirmed.

1. Keep each authorized original pair in **one** capture folder, such as `first/main.hex` beside `first/main.bin`. Use `panel.hex` with `panel.bin`. Do the same for `second` and `after` wherever the provider supplied both. Two formats from one acquisition count as one pass.
2. Confirm zero-based ordinary byte offsets for that controller. The [paired file audit](hexcheck.md#compare-a-binary-with-its-hex-source) shows the locations of gaps and disagreements. Keep unfamiliar records intact and ask the provider for their meaning.
3. Run the usual `pin` or `verify` command. It checks every original companion present under those exact names. One missing address, conflicting byte or reused file stops the check. A matching pair still needs the service log and a separate independent capture.

The protected manifest includes `hex_sha256` by capture ID and controller when companions are present. Even changing record order or line endings after pinning will invalidate the saved evidence. Keep earlier folders unchanged. Existing binary-only manifests still work. Missing companion files at the time of pinning cannot be detected. The later report lists only the SHA-256 values of companions supplied in `after`. An empty map means no such comparison was made for that readback.

Capture IDs must remain distinct when ignoring surrounding whitespace and case. Duplicate JSON keys are rejected to avoid conflicting identity or coverage claims. Preserve ambiguous originals privately and request clarification.

## Check where the bytes came from

**13 December 2026 · Synthetic evidence only.** Both binary files can match, the HEX files can agree with them and every block can be marked `read`, yet one controller's second export can still contain cached bytes. In the demo, the source review caught 256 cached bytes starting at file offset `0x3fff` on Bass and `0x7fff` on Keys. Each interval crossed the first main block boundary. In another test the second capture had a new ID but reused the first panel session. Both cases stopped the review.

Ask the service provider what supports a fresh read for **each controller in each pass**. [Keil documents](https://www.keil.com/support/man/docs/ulinkpro/ulinkpro_ctx_debug.asp) that a debugger can supply code from the computer. Detailed access logs may abstract several transactions into one record or span several files. [SEGGER identifies cached flash areas](https://kb.segger.com/J-Link_Control_Panel#Flash) and describes [excluded ranges that persist across sessions](https://kb.segger.com/J-Link_memory_maps#Before_startup_completion_point). A new session alone cannot resolve the question. These are examples of main-controller tool behavior. Panel evidence needs its own provider report, including any [restricted PSoC blocks](bench.md#reconcile-the-readback-with-the-drawing).

### Optional source record

Keep original service reports private. For a new baseline with this evidence, put a `read-sources.json` beside each capture's `identity.json`. This project-specific summary records what the reports say. It does not parse a vendor log. Use the six identity fields exactly as recorded for the pass. For each controller, record its service session alias and the lowercase SHA-256 of its corresponding binary. Use a consistent private alias for each actual session, even if a log was split into multiple files. The example contains placeholder digests.

```json
{
  "format": "revival-read-sources/1",
  "identity": {
    "model": "bass", "unit": "demo", "revision": "synthetic", "capture": "a",
    "main_chip": "TMPM330FWFG", "panel_chip": "CY8C20436A-24LQXIT"
  },
  "main": {
    "session": "main-a", "binary_sha256": "replace-with-main-sha256",
    "ranges": [[0, 16383, "device"], [16383, 256, "cache"], [16639, 114433, "device"]]
  },
  "panel": {
    "session": "panel-a", "binary_sha256": "replace-with-panel-sha256",
    "ranges": [[0, 8192, "unknown"]]
  }
}
```

Each range gives a zero-based file offset, positive byte count and origin. Only `device` means the provider documented a fresh, successful, unrestricted read for that interval. Use `cache`, `excluded`, `fill`, `restricted` or `unknown` as appropriate. Leave unresolved ranges uncredited. The example would remain blocked after replacing the digests. Never deduce origin from file contents.

The checker rejects overlapping or out-of-bounds intervals and reports the unconfirmed byte count and first gap or suspect origin. It evaluates each pass separately. Session aliases use 1–64 lowercase letters, digits, dots, underscores or hyphens, starting with a letter or digit. Reusing a session for the same controller in any later pass stops comparison.

```console
python -m recovery.evidence pin recovery/records/bass-A --require-sources
python -m recovery.evidence verify recovery/records/bass-A --sha256 PROTECTED_DIGEST --require-sources
```

The option requires source records even when none were supplied. If either original has a record, both are checked automatically. The protected manifest pins each record's hash and session aliases under `read_sources`. A later readback must then supply its own record even without the flag. The [main-only comparison](independent.md#try-the-file-comparison-without-hardware) also accepts the flag and omits the panel field when no panel file exists.

Keep older pinned folders unchanged. Without any source records or the flag, earlier comparisons still work. A `null` readback source result means the range review was absent. A source record supplied only after an older baseline cannot establish independent sessions. Even a complete declaration cannot authenticate a log or prove the reported reads happened.

## Check blocks before file assembly

**13 December 2026 · Synthetic evidence.** Two service exports may repeat the same assembly error. In our test both files swapped the first two equal-sized main blocks. File lengths, the two whole-file digests and the source declarations agreed. Independent block digests identified Bass blocks 2 and 3 (16 KiB each) and Keys blocks 4 and 5 (32 KiB each). Swapping panel blocks 0 and 1 (128 bytes each) also failed on both models.

Ask for a SHA-256 digest of the raw bytes at each documented location **before** any joining, sorting or conversion. Keep those reports with the service session references. Hashing slices of the delivered file itself would reproduce the same error. If only the assembled file exists, leave the block evidence unconfirmed.

For a new baseline, use the source record above with `format` set to `revival-read-sources/2`. Keep each controller's session, ranges and whole-file digest. Add `address_view` and `blocks` to each controller. Follow the [file order and offset table](bench.md#reconcile-the-readback-with-the-drawing).

| Controller | `address_view` | Rows required in `blocks` |
| --- | --- | --- |
| Bass or Keys main | `user-boot-bytes` | Four ordinary blocks, each with its Toshiba ID and zero-based user address in bytes |
| Corresponding panel | `program-bytes` | 64 program blocks, with each offset equal to the block ID times 128 |

Here is one row for the second Bass main block. Replace the placeholder with the provider's 64 lowercase hexadecimal digits. Use an array of rows in any order, exactly one per block.

```json
{"block_id": 3, "offset": 16384, "bytes": 16384, "sha256": "replace-with-pre-assembly-digest"}
```

The [Toshiba block figures](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=485) and the user column in [table 17-17](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=495) agree on the four ordinary blocks for each example. The Single Boot column in the table lists overlapping starts for blocks 4 and 5 on the Keys family. Figure 17-10 shows distinct starts. Obtain clarification for any alternate address view. The checker accepts only user offsets and excludes the Keys product-information area. [Infineon table 2-3](https://www.infineon.com/assets/row/public/documents/30/436/infineon-issp-programming-specifications-programming-specifications-en.pdf#page=19) identifies the program block and byte counts for both panel parts.

```console
python -m recovery.evidence pin recovery/records/bass-A --require-blocks
python -m recovery.evidence verify recovery/records/bass-A --sha256 PROTECTED_DIGEST --require-blocks
```

This flag includes the fresh-source check. Version 2 records activate block checking automatically. All passes must use the same version. A successful review includes `addressed_blocks` counts under each source result. The existing manifest still pins each original record. A later record that agrees with its own export must also pass the separate baseline comparison. `recovery.snapshots compare` accepts the flag for main-only evidence, leaving panel coverage missing. These records cannot prove provenance, recover a missing region or verify a physical restore.

## Review repeated regions

**13 December 2026 · Synthetic Bass and Keys exports.** What if an export contains the same data at two different addresses *before* the service tool calculates its block digests? In our test the last region held a copy of the first. Both originals and the readback had independent session labels. Their file sizes, source declarations, block hashes and whole-file checks all agreed. None had identical file halves. The extra review found the duplicate locations.

Run this read-only check on a protected pair, even without a later readback. Use the separately saved digest from `pin`. The command verifies both originals against the manifest first. It leaves that manifest and the backups untouched.

```console
python -m recovery.evidence repeats recovery/records/bass-A --sha256 PROTECTED_DIGEST
```

Each controller is split into equal windows starting at file offset zero. Their width is the smallest ordinary block in that controller’s [existing profile](bench.md#reconcile-the-readback-with-the-drawing). For a larger main block, several windows have the same block ID. The checker groups byte-for-byte matches within a controller and reports all locations in each group. Offsets and lengths are in decimal bytes.

| Synthetic example | Windows | First location | Repeated location |
| --- | --- | --- | --- |
| Bass main | 8 × 16,384 | Block 2 at 0 | Block 0 at 114,688 |
| Keys main | 8 × 32,768 | Block 4 at 0 | Block 2 at 229,376 |
| Either panel | 64 × 128 | Block 0 at 0 | Block 63 at 8,064 |

The [tests](test_evidence.py) tried all 4,088 possible single pairs across the four synthetic files, including repeats within one main block. They also grouped three identical regions together and excluded a fourth differing by one bit.

- `review_repeats` (exit 1) flags a question for the service provider. Preserve the originals. Ask whether the locations are expected to contain identical data and how each address was independently observed. Valid repeated patterns or blank areas may also be flagged. The report cannot identify which copy, if any, is wrong.
- `no_aligned_repeats` (exit 0) only excludes exact duplicates at these boundaries. Smaller, shifted or modified copies can escape this check. A failed input or manifest check prints `Stop` and exits 1 without a result.

The usual `verify` report includes the same inspection of the later files under `readback_repeats`. A controller with an unexpected file length gets `null` there if comparison can proceed. Check `differences` separately. An identical readback can still reproduce the same questionable repetition. The repeat review never changes the equality result.

## Corroborate repeated regions

**14 December 2026 · Synthetic Bass and Keys records only.** Identical data can be intentional. How could a reviewer tell? Ask for an explanation specific to those offsets and a third observation made **before intervention**, independent of the first two. A later readback could simply reproduce an earlier mistake. If the extra evidence never existed, leave the question open.

The offline checker requires the pinned pair with [version 2 source records](#check-blocks-before-file-assembly) and at least one flagged group. It leaves the original manifest and repeat result unchanged. Run the examples from the repository root. The tests generate their own temporary files.

```console
python -m unittest -v recovery.test_evidence
python -m recovery.corroborate template recovery/records/bass-A --sha256 PROTECTED_DIGEST
```

For a private review, keep the third export in `witness/` alongside `first/` and `second/`. Use the same files and version 2 records with distinct capture and controller session aliases. Keep all records offline. Save the template output as UTF-8 `witness/review.json`. Preserve the format, baseline digest, group order and offsets. Complete these fields from the independent records.

| Field | Evidence to retain |
| --- | --- |
| `pre_intervention` | Set to `true` only with a dated record establishing that this capture predates intervention. |
| `witness_sources_sha256` | Lowercase SHA-256 of the original bytes of `witness/read-sources.json`. This binds the review to its identity, sessions, binary digests and addressed blocks. |
| `independent` for each controller | A private reference such as `ref:panel-log` explaining how the provider independently observed the addresses and ruled out reuse of the same cached or assembled data. |
| `expected` for each group | A private reference such as `ref:map-entry-3` explaining why those locations should agree for this unit and revision. A matching file hash alone leaves this unresolved. |

For the two reference fields, use `null` for unknown and `false` for contrary evidence. Reference labels use the same characters as session aliases after the `ref:` prefix. Save the completed review's own SHA-256 separately, alongside the protected baseline digest. Use these preserved values for subsequent checks.

```console
python -m recovery.corroborate check recovery/records/bass-A --sha256 PROTECTED_DIGEST --report-sha256 REVIEW_DIGEST
```

The check compares **both whole exports**, including all 68 blocks. It also compares each repeated window extended by up to 64 bytes on each side, clipped at the file boundaries. This is a screening heuristic. Identical expanded windows leave those offsets ambiguous. Different surroundings, including different boundary lengths, cannot establish correct addressing. If an `after/` folder exists, it must have a complete separate record. The checker screens for reuse of that capture, its sessions or linked data files. Run [readback verification](#check-a-fresh-readback) separately to evaluate its contents.

| Outcome | Interpretation |
| --- | --- |
| `conflicts` · exit 1 | An explanation contradicts the assumption or the third export differs, even outside the repeated windows. See `differences` for affected block IDs. |
| `gaps` · exit 1 | A reference is missing or multiple locations still have identical surroundings. Conflicts take precedence. |
| `manual_review` · exit 0 | Compare the cited private records against the actual locations and method. The checker cannot authenticate the references or verify their meaning. |
| `Stop` · exit 2 | The case is inapplicable or evidence failed validation. Check the saved digests and original records. |

The synthetic tests demonstrate a limit. Copying data into new files with fresh session names can produce a consistent report. Only independent service evidence can address that possibility. No result certifies a complete backup, a physical restore or permission to program a device.

## Check a fresh readback

Put the service readback in `after` with its own capture ID. Reusing an original binary or HEX file through a hard link fails verification even with a new session alias. A separate copy can still be indistinguishable from a fresh export. When possible, request the readback before first startup. Replace `PROTECTED_DIGEST` with the previously saved digest.

```console
python -m recovery.evidence verify recovery/records/bass-A --sha256 PROTECTED_DIGEST
```

Verification checks the manifest against the protected digest and reconstructs it from the original pair. It then checks the readback identity and both files. A nonzero exit means stop and review. For differing contents, `differences` lists every affected region by vendor block ID, decimal file offset and region length in bytes, plus any file length mismatch. An extra trailing byte can cause a length mismatch with no changed region.

Exit zero means both ordinary flash files matched. The tool cannot prove the origin or independence of the captures, detect every fabricated fill or test a physical restore. A selective repair or first boot may legitimately change data. Preserve discrepancies and ask for an explanation before interpreting the result. Keep all exports, manifests and reports private.
