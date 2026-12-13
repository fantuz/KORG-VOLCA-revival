# Does a service HEX file cover every ordinary byte?

**Bass and Keys · 13 December 2026 · synthetic tests only.** A provider may list every flash region in a [proposal](offers.md) yet deliver an export with gaps. [SEGGER's J-Flash guide, page 12](https://www.segger.com/downloads/jlink/UM08003_JFlash.pdf#page=12) describes a smart readback option that saves only nonblank portions. If a later conversion fills the gaps, a binary can have the expected length without recording what was actually read.

Keep the original file, service log and exact unit identity together and private. Ask for confirmation that the export uses **ordinary byte offsets starting at zero**, one controller per file. An address map, a coverage claim, and evidence that the tool actually read the unit are separate questions. Use only files you may retain. No service export from an actual Volca has been tested.

## Try a sparse example

Run from the repository root with Python 3.10 or later.

```console
python -m recovery.hexcheck demo
python -m unittest recovery.test_hexcheck
```

The synthetic example supplies bytes at offsets 0, 1 and 3. The first gap is `[2, 1]` in **offset, byte count** order. The remaining gap begins at offset 4. The omitted total is 131,069 bytes for Bass main, 262,141 for Keys main or 8,189 for either panel. Even if the baseline contains a zero at offset 2, the comparison leaves that block incomplete.

## Review a future service export

The following commands read existing private files. The first checks coverage alone. The second also checks the [protected baseline](evidence.md) for this model and compares fully represented blocks. Replace `DIGEST` with the previously protected manifest digest. For a panel export choose `panel`, and for Keys choose `keys` with that unit's own records.

```console
python -m recovery.hexcheck audit bass main recovery/records/bass-1/service/main.hex
python -m recovery.hexcheck audit bass main recovery/records/bass-1/service/main.hex --baseline recovery/records/bass-1 --sha256 DIGEST
```

| Result | How to follow up |
| --- | --- |
| `missing_bytes`, `gap_count`, `first_gaps` | The count covers every omission. The report shows up to eight examples. Ask how the provider distinguished a confirmed blank region from one skipped or inaccessible. |
| `incomplete_blocks` | These [controller block IDs](bench.md) contain gaps. No comparison digest was calculated for them. |
| `changed_blocks` | When a baseline is supplied, these complete blocks differ. A file can have both changes and omissions. |
| `uniform_blocks` or `repeated_halves` | Review possible filler or repeated content. A legitimate blank block can also trigger this warning. |
| `baseline_comparison` | `not_requested` checks coverage only. `matched` requires every ordinary block to be present and agree with the protected reference. `incomplete` and `different` leave unresolved evidence. |

Exit 1 flags gaps, differences or suspicious repetition. Exit 2 stops on malformed or unsupported input or baseline errors. Exit 0 for `audit` means the requested file checks passed. The tool never writes a binary, interprets execution addresses, verifies a source device or establishes successful recovery.

## Compare a binary with its HEX source

For an existing pair from the **same capture**, check the instrument identity, controller and source offset in the provider's report. Both files must use ordinary byte offset zero as their origin. Compare the pair privately before counting it as one of the [baseline passes](evidence.md#when-service-supplies-both-hex-and-binary).

```console
python -m recovery.hexcheck audit bass panel recovery/records/bass-1/first/panel.hex --binary recovery/records/bass-1/first/panel.bin
```

`binary_comparison` counts each binary byte once. Add `agreed_bytes`, `conflict_bytes` and `binary_only_bytes` to get the controller's full ordinary length. The first eight conflicts are listed by offset, even inside incomplete blocks. `zeros_without_hex` and `ff_without_hex` are subsets of binary-only bytes. Any value at an omitted address remains unconfirmed. A wrong binary length stops the check. The separate `baseline_comparison` describes only complete HEX blocks.

The demo's invented HEX contains three bytes. Swapping the first two in an otherwise zero-padded binary preserves the byte sum. The check reports one agreement, two conflicts and 8,189 binary-only positions. This illustrates a limit of [Toshiba's additive sum, §17.2.10.8](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=482) on the **main** controller. The demo uses a panel-sized file for convenience. It simulates neither controller's protocol. [Infineon §§2.9 and 2.11](https://www.infineon.com/assets/row/public/documents/30/436/infineon-issp-programming-specifications-programming-specifications-en.pdf#page=16) distinguish a panel device checksum from individual HEX record checksums and warn that a restricted block may return invalid bytes.

## Supported format and limits

The read-only checker follows Microchip's [record specification](https://onlinedocs.microchip.com/oxy/GUID-BB433107-FD4E-4D28-BB58-9D4A58955B1A-en-US-9/GUID-DF9E479D-6BA8-49E3-A2A5-997BBA49D34D.html) and [extended linear address description](https://onlinedocs.microchip.com/oxy/GUID-4DC87671-9D8E-428A-ADFE-98D694F9F089-en-US-7/GUID-CDB3592D-9D0C-4B9E-A218-A585E83E6DF2.html) for a strict subset of Intel HEX. It accepts data, final EOF, extended linear address and at most one start linear address record. All record checksums and lengths must agree. The optional start record is reported only as metadata.

The 4 MiB limit, rejection of comments, overlaps, segmented records and data lines spanning a 64 KiB boundary are review choices. Other formats can be legitimate. If the file includes extra regions or vendor metadata, preserve it unchanged and ask for an address description. Do not strip records or guess a base address. The [Keys product-information area and factory data](bench.md) remain outside the ordinary files. Keep the [independent service and cold-start review](assessment.md) open even when both files match.
