# Did the same Bass or Keys boards come back?

A Keys service report names a TMPM330FD. The intake record identifies a TMPM330FYFG. That combination can be consistent, even though the two device names differ. An ordinary export of 524,288 bytes for that FY part is a separate discrepancy. Keep the original export intact and ask the provider what address range and format it covers.

The [offline checker](board_records.py) tests a narrow claim. Can the intake and return records describe both original boards, with ordinary payload sizes consistent with the published example? It never contacts a device, verifies a service provider or certifies a restore. Both personal instruments still lack confirmed board revisions.

## Read the existing evidence

| 2013 example | Assembly | Controller profile | Ordinary bytes | Optional identifier in a provider report |
| --- | --- | --- | ---: | --- |
| [Bass main, IC4](https://cdn.hackaday.io/files/1698407266434560/korg_volca_bass_sm.pdf#page=6) | KLM-3201 | TMPM330FWFG | 131,072 | TMPM330FW |
| [Bass panel, IC301](https://cdn.hackaday.io/files/1698407266434560/korg_volca_bass_sm.pdf#page=4) | KLM-3200 | CY8C20436A-24LQXIT | 8,192 | CY8C20436 |
| [Keys main, IC20](https://www.synthxl.com/wp-content/uploads/2023/01/Korg-Volca-Keys-Service-Manual.pdf#page=6) | KLM-3203 | TMPM330FYFG | 262,144 | TMPM330FD |
| [Keys panel, IC301](https://www.synthxl.com/wp-content/uploads/2023/01/Korg-Volca-Keys-Service-Manual.pdf#page=4) | KLM-3202 | CY8C20636A-24LQXIT | 8,192 | CY8C20636 |

KORG's service drawings are hosted by third parties. The table uses the [export profiles](blocks.py) for these four examples. The Bass drawing prints TMPM330FWFG(C). Preserve the full text in the original report. Use the profile designation in `part` only when the provider has identified that controller. An unfamiliar revision needs its own evidence.

- [Toshiba table 17-8](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=465) groups FY with FD in Single Boot product information. The `single_boot_prefix` identifies a reported product group. [Figures 17-10 and 17-11](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=485) distinguish the physical flash arrangements.
- [Infineon's ISSP identification table, p. 25](https://www.infineon.com/assets/row/public/documents/30/436/infineon-issp-programming-specifications-programming-specifications-en.pdf#page=25) groups the A and non-A variants of each panel family. Record the family in `silicon_family` only if documented. A family match cannot establish the exact part suffix or which panel returned.
- The [identification notes](continuity.md) explain why some information and trim areas remain unresolved. The size column counts the ordinary payload for one controller. File headers, a product report's apparent span, a stock updater and a combined instrument total all measure something different.

## Try it with synthetic data

Run from the repository root with Python 3.10 or later. The [eleven tests](test_board_records.py) use fictional aliases, revisions and outcomes. No private records are required.

```sh
python -m unittest -v recovery.test_board_records
```

For an existing [assessment case](assessment.md), print a matching worksheet. Save the output as a new UTF-8 file beside the private case, for example `boards.json`. Keep all service documents, identifiers and images out of GitHub.

```sh
python -m recovery.board_records template recovery/records/keys-1/case.json
python -m recovery.board_records check recovery/records/keys-1/case.json recovery/records/keys-1/boards.json
```

1. Leave the case identity, `original_boards` and both `report` fields as printed. They link to the case's retention evidence and board references. A stale or mismatched worksheet must be reconciled with the case.
2. For each board, enter `retained` or `replaced` in `outcome` only where the provider explicitly records that outcome. Use JSON `null` for all unknowns. Never copy an intake value into a blank return field.
3. In each `intake` and `return` section, use a private `board_alias` tied to a documented **physical board**. Use 1–48 lowercase letters, digits, hyphens or underscores starting with a letter or digit. Keep the aliases distinct between boards. Neither a part number nor an assembly label can establish identity.
4. Enter each board's own `revision`, `assembly`, `part` and documented `ordinary_bytes` as a whole byte count without commas. Leave the optional identifier blank as `null` if the report lacks that specific identification method. The case revision binds the worksheet to the case. The individual board revisions are compared across intake and return independently.

## Interpret the result

| Result | Example | Follow-up |
| --- | --- | --- |
| `conflicts` · exit 1 | Return panel has a different alias, a replacement is documented, a known assembly is on the wrong model, or ordinary bytes differ from the example. | Preserve conflicting documents. Confirm the controller, actual payload and chain of custody with the provider. A conflict alone cannot diagnose a swap. |
| `gaps` · exit 1 | Only a family ID survives, the assembly is unfamiliar or the provider did not say which board was retained. | Seek the corresponding dated record. Never force an unknown board into a known profile. |
| `manual_review` · exit 0 | Records agree with these examples and no required identity fields are missing. | Review the underlying originals. Identical labels can be copied and matching byte counts say nothing about contents. |
| Invalid input · exit 2 | Different case reference, unknown field, duplicate JSON key or malformed value. | Check the source and worksheet format. |

Conflicts take priority and the report still lists gaps. A clean worksheet cannot clear a failed [service chronology](service_history.md), confirm [ordinary readbacks](evidence.md), or replace [music and settings comparisons](restore_evidence.md). Even two successful [startup records](cold_starts.md) leave physical recovery unverified here.
