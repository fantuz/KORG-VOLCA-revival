# Will the original Volca FM recall the same sounds?

For a browser comparison, choose **Librarian → FM bank** in [Studio](https://fantuz.github.io/KORG-VOLCA-revival/#librarian). Load the original inventory and compare a copy for that same unit. [Save a private backup](librarian.md) or feed either inventory to the [coverage checker](coverage_map.md).

Sequence 1 still plays the same notes and still selects program 1. Someone exchanged programs 1 and 32. The phrase now selects the wrong sound. This [offline check](fm_slots.py) catches that change even when every sequence fingerprint matches.

The [original FM manual, page 3](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=3) describes 32 saved programs, 16 sequences and a program number saved with each sequence. Current edits, global settings and the [two firmware files](fm_reader.md) need separate records. See [FM recovery evidence](fm_evidence.md) for those limits. This check covers the original FM only.

## Try the five synthetic cases

Run from the repository root with Python 3.10 or later. The demo uses memory only.

```console
python -m recovery.fm_slots demo
```

| Candidate | Changed or missing program slots | Changed or missing sequence slots | Sequences with a changed or unknown sound |
| --- | --- | --- | --- |
| Exact copy | None | None | None |
| Swap programs 1 and 32 | 1, 32 | None | 1, 16 |
| Missing program 1 | 1 | None | 1 |
| Different bank, same saved numbers | All 32 | None | All 16 |
| Swap 1 and 32 and revise both references | 1, 32 | 1, 16 | None |

In the last case the voices resolve correctly, but the stored program numbers changed. Only the exact copy passes the preservation check.

To inspect one comparison, create two new files in the ignored `backups/` folder. The example command refuses to overwrite files. The last command deliberately exits with status 1.

```console
python -m recovery.fm_slots example backups/fm-before.case.json
python -m recovery.fm_slots example backups/fm-after.case.json --case swapped
python -m recovery.fm_slots compare backups/fm-before.case.json backups/fm-after.case.json
```

For sequence 1 the report shows `before` and `after` both equal to 1, `voice` equal to `different` and `found_at` equal to `[32]`. Sequence 16 shows the reverse. All candidate locations are reported when identical voices appear more than once. Nothing gets renumbered or rewritten.

## Prepare two private inventories

Keep the original dated bank and sequences together. Build the first inventory from that trusted reference. Build the second independently from the candidate restoration. Use fresh copies of the example for structure and replace **every** example entry, using `null` wherever evidence is missing. Keep both JSON files and the material they describe private. The checker reads only the two UTF-8 JSON files.

| Field | Value |
| --- | --- |
| `format` | `revival-fm-slots/1` |
| `model` | `fm` |
| `unit` | Same local alias in both inventories, such as `fm-a`. Use 1–48 lowercase ASCII letters, digits, hyphens or underscores and begin with a letter or digit. |
| `programs` | Exactly 32 entries in bank order. Each is the 64 lowercase hexadecimal digits of a program SHA-256 or `null`. |
| `sequences` | Exactly 16 entries in saved order. Each has an integer `program` from 1 through 32 and a `sha256` for the sequence. Use `null` for the entire entry when either is unknown. |

**Numbering is one-based in this archive.** The first array element, at Python index 0, represents slot 1. Program 32 selects the final element, at index 31. Convert a documented zero-based source exactly once by adding 1. Never infer a device display convention or a MIDI message from these positions. Keep gaps in place.

Fingerprint each preserved program and phrase separately using the same representation on both sides. A program fingerprint must follow its content across locations. Exclude the destination slot and filename from its identity. Record the numeric reference separately from the phrase. If the only available evidence is a combined recording or a bank-wide checksum, leave unverified entries unknown. Keep the recording itself for later study.

For virtual data, `recovery.fm_slots.digest(value)` hashes compact UTF-8 JSON with sorted keys. Use the whole musical record, including any motion and hidden steps. The [librarian](../librarian/README.md) and this checker use separate formats. A Studio track label cannot establish which hardware program was selected.

## Interpret the comparison

The `programs` and `sequences` lists identify changed or missing slots. The `links` list identifies sequences whose expected voice differs from the restored one or cannot be verified. The checker follows each sequence's recorded number into its **own** bank. The `details` rows explain changed numbers and unresolved links. A changed phrase can still recall its original voice.

Exit status 0 means all 48 entries and every link matched. Status 1 means incomplete or different evidence, including a gap shared by both files. Status 2 means invalid input, unavailable files or a comparison with the same file. Reports omit private hashes and filenames.

The inventories describe preserved material. They cannot recreate missing voices, prove the accuracy of the original inventory, or establish hardware recovery. The [tests](test_fm_slots.py) use invented data only.
