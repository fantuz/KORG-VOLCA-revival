# Bass and Keys · What was the first review supposed to be?

A receipt showing that two files have identical bytes cannot tell us that the keeper received the first and last reviews. Record expected coverage separately from the surviving files. The [register checker](range_sources.md#compare-declared-coverage-in-studio-225) now accepts those limits.

## A fictional example

Two keepers retain the same decisions for reviews 4 and 7. Both histories point at the same ordered sessions. They retained different receipts.

| Inventory | Expected numbers | Surviving rows | Missing intervals |
| --- | --- | --- | --- |
| First keeper | 2–10 | 4, 7 | 2–3, 5–6, 8–10 |
| Second keeper | 3–9 | 4, 7 | 3, 5–6, 8–9 |
| Shared range | 3–9 | 4, 7 | 3, 5–6, 8–9 |

With only the older registers, the shared range would appear to be 4–7. Missing reviews 3, 8 and 9 would go unnoticed. Review 10 belongs to the first keeper alone. Check that keeper’s own list even after the second agrees on every shared decision.

If both retain review 5 under a shared reference but disagree about a withdrawal, retain both histories. The checker withholds every affected source. Request a dated copy from each custodian. A later matching review cannot prove what the absent decision said. A completely absent inventory stays unknown.

## Sources and limits

[BagIt, RFC 8493](https://www.rfc-editor.org/rfc/rfc8493.html#section-3) distinguishes a package containing its required files from one whose checksums also verify. The [Oxford Common File Layout](https://ocfl.io/1.1/spec/) describes a version sequence and its inventory. We use these distinctions to examine missing records in our own local format. The files do not implement those standards or authenticate either keeper.

KORG lists [Bass 1.02](https://www.korg.com/us/support/download/software/0/140/4365/) and [Keys 1.03](https://www.korg.com/us/support/download/software/0/138/4366/) as system updaters. Neither listing demonstrates recovery of a specific board when SYNC no longer works. This review found no new same-revision proof of full recovery.

Keep the [physical assessment](independent.md) open. For each controller on each revision we still need an independently verified inventory of code, configuration, calibration and user data, with evidence for each covered range. Any later service rehearsal would require a suitable spare, an approved procedure independent of SYNC, comparisons after restoration and checks of the saved music after cold starts. No instrument was used in this study.

Run `python -m unittest recovery.test_label_history recovery.test_range_sources` for generated cases, including two nonempty lists whose entire overlap is missing. Reports use compact intervals even when the last review number is 2,147,483,647.
