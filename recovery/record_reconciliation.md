# Did every service record describe the same Bass or Keys?

Suppose the intake and return sheets both identify panel `p-1`. The repair report omits the panel, the pre-start readback lists `p-2`, and both start reports say `p-1`. The service dates can be in order and the end boards can agree while the readback belongs to another panel.

The [offline reviewer](record_reconciliation.py) reports both findings in this fictional example.

| Finding | What to ask the provider |
| --- | --- |
| `panel.repair.board_alias` in gaps | Which physical panel did the repair record cover? |
| `panel.alias_disagreement.intake.readback` in failures | Can the original readback report and the intake record be linked to the same panel? |

A transcription error can also produce this result. Preserve the originals. Leave unknowns as JSON `null`. Do not cause a SYNC fault, connect a probe or interrupt power to fill gaps.

## Check existing records

Use Python 3.10 or later from the repository root. Run the [nine synthetic tests](test_record_reconciliation.py) without any private documents.

```sh
python -m unittest -v recovery.test_record_reconciliation
```

For a private review, gather the [case](assessment.md), [board worksheet](board_records.md), [two-start timeline](cold_starts.md) and [service history](service_history.md) for one service event. The commands below use example filenames. Substitute their private paths. Keep the records, aliases and printed template out of version control.

```sh
python -m recovery.record_reconciliation template case.json boards.json timeline.json history.json
python -m recovery.record_reconciliation check case.json boards.json timeline.json history.json observations.json
```

1. Save the first command's output as a new UTF-8 file named `observations.json`. Preserve its identity, timeline and report references. If a source reference changes, retain the old worksheet and start a new one.
2. For each observation, enter the physical board aliases documented for `main` and `panel`. Use the same private naming scheme as the board worksheet. Check the failed SYNC report, completed repair, readback and each of the two starts separately. Never infer a missing alias from a previous stage, model, assembly or product code.
3. Under `readback` enter `main_bytes` and `panel_bytes` only for documented ordinary payload lengths. Exclude containers and supplementary areas. Leave either count unknown when only an aggregate is available. Run the second command.

For the [2013 example boards](board_records.md), [Toshiba's product list](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=21) gives 131,072 ordinary bytes for Bass FW and 262,144 for Keys FY. The [Keys memory map](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=49) describes an additional area separately. [Infineon's panel tables](https://www.infineon.com/assets/row/public/documents/30/436/infineon-issp-programming-specifications-programming-specifications-en.pdf#page=19) give both example panels 128 blocks of 64 bytes. Even a correct 8,192-byte count cannot tell these panels apart.

## Interpret both lists

The checker combines both earlier reviews and compares each available alias with the first documented alias for that board. It also flags a shared alias across boards. A missing intake or an unrelated clock cannot mask a later disagreement.

| Exit | Meaning |
| --- | --- |
| 1 | `conflicts` takes priority over `gaps`. Review both lists, including startup, slot and event-order findings. |
| 2 | Invalid file, field or reference. Run each earlier review separately to isolate the source. |
| 0 | `manual_review` for board continuity and service history only. Check the underlying documents and their provenance. |

This review cannot authenticate labels, compare payload contents, or establish that both starts operated correctly. Review [archive evidence](review.md) and [music and settings](restore_evidence.md) separately. Both personal instruments and [physical restoration](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) remain unverified.
