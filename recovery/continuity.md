# Does the report identify the same Bass or Keys board?

Use the [offline board worksheet](board_records.md) to compare existing intake and return records against these examples.

**15 December 2026 · Review of existing records only.** Two matching files can belong to the wrong instrument. A service report can also name a larger chip than the one on the board. The following checks apply to the [published 2013 examples](independent.md). The board revisions of both instruments in the collection remain unknown. No instrument was connected.

## A Keys report that appears twice as large

Suppose a service photo shows **TMPM330FYFG** on a Keys. Its service log shows a product name beginning **TMPM330FD**, six blocks and a flash span of 512 KiB. Preserve both records. Toshiba documents this combination in [table 17-8, printed pp. 445–447](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=465). Its Single Boot product report shares these fields between the FD and FY parts.

| Main controller in the example | Product report | Ordinary flash to account for |
| --- | --- | --- |
| Bass · TMPM330FWFG | TMPM330FW prefix, four blocks | 128 KiB in four blocks |
| Keys · TMPM330FYFG | TMPM330FD prefix, six blocks | 256 KiB in four blocks |

The ordinary sizes come from [Toshiba figures 4-2 and 4-3](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=49) and [figures 17-10 and 17-11](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=485). Check the source of the label first. A shop's manually entered part number or another tool's identification may have a different meaning. Keep an unexpected 512 KiB file intact and request the provider's address and acquisition record. Never truncate it to make a comparison pass.

## What a matching ID leaves open

- **Keys product information.** [Section 17.2.10.3, printed pp. 453–455](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=473) describes just four software ID bytes. A match there leaves 508 bytes of the separate 512-byte page unaccounted for by that field. The endpoints in the note on p. 454 disagree with figure 17-10. Leave `configuration.product_information` unknown until a qualified provider documents the actual scope and retention of that area. Nothing here locates user patterns.
- **Both touch panels.** [Infineon's identification table, PDF p. 25](https://www.infineon.com/assets/row/public/documents/30/436/infineon-issp-programming-specifications-programming-specifications-en.pdf#page=25) groups CY8C20436 with CY8C20436A and CY8C20636 with CY8C20636A. The [family manual, pp. 44–45](https://www.infineon.com/assets/row/public/documents/30/57/infineon-psoc-cy8c20xx6a-as-l-family-technical-reference-manual-trm-additionaltechnicalinformation-en.pdf#page=44) distinguishes die revision, silicon ID and separate manufacturing tables. A matching identification result alone cannot establish the exact suffix, retention of the original panel or preservation of its trim.

## Review an existing case

For each board, link the unit alias to dated photographs or intake records, the full part marking, an explicit retained or replaced outcome and the original session report. Keep personal identifiers private. [Compare ordinary exports](evidence.md) separately from [music and settings](restore_evidence.md). If the records cannot distinguish a replacement from a repair, leave same-board continuity unresolved in the [service assessment](assessment.md), even after a successful [virtual restore](rehearsal.md).
