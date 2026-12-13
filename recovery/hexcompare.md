# Do two partial service exports agree?

**Bass and Keys · 13 December 2026 · synthetic evidence only.** Two panel files can each cover a different half of the 8,192 bytes. Together they mention every address, yet **zero bytes have been observed twice**. Even a later full read cannot tell which original bytes were reliable. Keep every pass separate.

## Reproduce a conflict inside one incomplete block

Run these commands from the project root. The example uses only a few invented records.

```console
python -m recovery.hexcompare demo
python -m unittest recovery.test_hexcompare
```

| File offset | First and second passes | Later pass | Conclusion |
| --- | --- | --- | --- |
| 0 | Agree | Differs | A change relative to both originals |
| 1 | Disagree | Matches the first | Original conflict remains unresolved |
| 2 | First only | Matches the first | No original agreement |
| 3 | Second only | Missing | No original agreement |
| 4 onward | Both missing | Missing | Unknown |

The [single-file audit](hexcheck.md) leaves this entire block out of the digest comparison. The three-pass check identifies a disagreement and a change inside that same block. Neither observation establishes the cause. A later matching byte cannot settle a dispute between the two earlier captures.

## Compare existing records privately

Use this only with authorized, independently acquired exports of the **same stable state**. Keep private notes and files under the ignored `recovery/records/` folder. Each folder requires [identity.json](independent.md#try-the-file-comparison-without-hardware) and the selected `main.hex` or `panel.hex`. The unit alias, model, board revision and chip names must agree. Use a distinct capture ID per pass. File aliases pointing to the same file are rejected.

Where available, include the original [coverage.json declarations](evidence.md) in file order. Supply four main and 64 panel entries. Use `"read"` only where the tool log records a successful acquisition, and `"unknown"` elsewhere. Missing declarations remain unconfirmed. The check uses the [same ordinary address and format limits](hexcheck.md) as the single-file audit.

```console
python -m recovery.hexcompare compare main recovery/records/bass-1/first recovery/records/bass-1/second
python -m recovery.hexcompare compare panel recovery/records/bass-1/first recovery/records/bass-1/second --after recovery/records/bass-1/after
```

- **Original bytes.** Each offset counts once as agreed, conflicting, first only, second only or unseen. Agreement means that the two files report the same value there. The tool never combines files or substitutes blank bytes.
- **Later bytes.** Only agreed original offsets can count as matched, changed or missing in the later file. Everything else counts as `no_consensus`. The report lists all affected [block IDs](bench.md) and up to eight offsets per type of disagreement.
- **Per-pass checks.** A block marked `read_but_incomplete` lacks file bytes despite a read declaration. Ask whether the exporter omitted blank regions. Confirm `unconfirmed_blocks` against the acquisition logs. Investigate uniform blocks and identical file halves before relying on any match.

Exit 1 reports differences, gaps or unresolved review items. Exit 2 indicates invalid, incompatible or unreadable evidence. Exit 0 for `compare` records consistency for the selected files and controller. It cannot prove independent acquisition, physical identity, preservation of the other controller or successful recovery. Keep the [pinned baseline](evidence.md), [personal music](performance.md) and [independent restore review](assessment.md) separate.

## Why compare addresses as well as hashes?

Microchip documents both [configurable HEX record lengths](https://onlinedocs.microchip.com/oxy/GUID-C3F66E96-7CDD-47A0-9AB7-9068BADB46C0-en-US-4/GUID-BB07A430-FAD8-4178-8D22-2C36CC195DF8.html) and [filling unspecified locations](https://onlinedocs.microchip.com/oxy/GUID-C3F66E96-7CDD-47A0-9AB7-9068BADB46C0-en-US-4/GUID-D767CCC4-BB8E-4784-8E3F-72F50EE4FD56.html). Different file hashes can describe the same bytes, and a processed file can appear complete. [Keil's cache options](https://www.keil.com/support/man/docs/ulinkpro/ulinkpro_ctx_debug.asp) also illustrate why two matching copies might reflect a single observation. Preserve originals and ask how the provider ruled out caching and transformations. No particular tool or configuration has been confirmed for either instrument.
