# Compare two service proposals

**Bass and Keys · 13 December 2026 · desk study only.** Both exact board revisions, non-destructive access to both controllers and an independent return to service remain undocumented for the owner's units. No provider has been contacted or qualified. Use existing notes or fictional offers. Never create a SYNC failure to collect evidence.

## Which claim needs a follow-up?

| Provider statement | Ask for |
| --- | --- |
| “The tool recognizes this part.” | The full main and panel markings and board revisions. [Infineon's ISSP specification](https://www.infineon.com/assets/row/public/documents/30/436/infineon-issp-programming-specifications-programming-specifications-en.pdf#page=24) groups CY8C20436 with CY8C20436A and CY8C20636 with CY8C20636A in its ID checks. The check alone leaves the suffix unresolved. |
| “We can read the touch panel.” | A separate explanation of what a supported same-board restore would require. [Infineon's PSoC 1 note](https://community.infineon.com/t5/Knowledge-Base-Articles/Avaliability-of-read-out-programmable-file-using-PSoC-Programmer-read-function/ta-p/248523) distinguishes raw readable contents from a programming file. Confirm actual software versions and what happens on restricted access. |
| “All selected sectors passed.” | The ranges selected for the original exports and the fresh comparison after service, independently. [SEGGER's J-Flash manual](https://kb.segger.com/J-Flash#Sector_selection) describes selectable sectors. An unlisted region remains unknown. Include every ordinary area, even those expected to remain unchanged. |

## Run the comparison offline

The first command compares two **invented** offers per model. One covers only the main export and the other only the panel export. Both lack readback coverage. Neither provider receives credit for the other's work. The second command prints a blank proposal. Save private notes only under an ignored path such as `recovery/records/`.

```console
python -m recovery.offers demo
python -m recovery.offers template bass shop-a
python -m recovery.offers compare recovery/records/bass-1/bass-1.case.json recovery/records/bass-1/shop-a.json recovery/records/bass-1/shop-b.json
```

Use one [case](assessment.md) and one or more proposals for the same model. The comparison reads only the JSON files. It checks missing identity references and carries forward explicit negative findings in the case. Future tests left blank in the case do not prevent a desk review.

- **Identity.** Use one provider alias per proposal, the exact combined `revision` from the case and the [canonical main and panel chip names](independent.md) only after confirming the physical markings. Unknown fields stay `null`. A different revision needs its own evidence.
- **Method.** Use `"independent"` only for a proposed repair of those same boards without the installed updater. A `"sync"` retry and a `"replacement"` are separate service options. Each conflicts with the independent repair goal.
- **References.** In `evidence` and each controller's `restore_reference`, use a label such as `"ref:quote-3"` for a documented commitment, `false` for a refusal and `null` for an unanswered point. Require a stop without erase if access is denied. Check calibration, personal music and the [Keys product-information area](bench.md) independently of ordinary flash.
- **Ranges.** List `export` and `readback` as decimal `[file offset, byte count]` pairs relative to each ordinary file. For example `[[0, 4096], [4224, 3968]]` leaves one 128-byte hole in an 8,192-byte panel file. The report lists that hole as `[[4096, 128]]`. Empty lists leave the entire file unaccounted for. Overlapping, invalid and out-of-bounds ranges are rejected. Never infer omitted contents.

Exit 1 indicates gaps or conflicts in at least one proposal. Exit 2 indicates invalid or unreadable inputs. Exit 0 for `compare` means all offers require manual review with no recorded blockers. The tool cannot authenticate a quote, establish permission, verify actual file contents or approve an operation. Keep this assessment separate from the [actual readback comparison](evidence.md) and the [two cold starts](assessment.md).
