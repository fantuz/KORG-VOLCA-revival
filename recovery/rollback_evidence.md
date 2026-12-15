# What does a successful rollback establish?

**15 December 2026 · Bass, Keys and original FM** · [Studio rehearsal](transaction.md) · [Independent recovery assessment](assessment.md)

A useful recovery test has three observations. Check the source before using it, read the destination after restoring it, then establish that the intended work can resume. This separation follows the distinction between RC.RP-03 and RC.RP-05 in [NIST CSF 2.0, PDF page 28](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=957258#page=28). Here it is a way of organizing evidence for musical instruments. The framework does not specify a KORG procedure.

## Distinguish the failure cases

| Observation | Evidence to keep | Remaining uncertainty |
| --- | --- | --- |
| A saved file matches its original digest | Original digest from a separate trusted record, archive format, unit alias and capture date | An incomplete source can still hash correctly. |
| A virtual write is interrupted | Name of the interrupted step, previous state, verified rollback and successful clean retry | The page remains open. A browser crash, power loss or physical flash failure is outside the simulation. |
| A restore loads the expected song | Comparison of song, all seven virtual units and records before autosave, followed by a fresh-session import from the saved file | The private records have to come from the backup. The ordinary autosave contains the song only. |
| An existing external service report describes recovery without SYNC | Same board identity before and after, independently read regions, exceptions for changing values, dated cold-start observations and matched musical evidence | A replacement board or an unidentified unit cannot establish continuity for the original instrument. |

**A concrete counterexample.** Two copies can contain the same eight Keys memory positions and a different current phrase. Make a private copy of the virtual example and run **Lose the live Keys phrase** in the thirteen trials. The saved positions still agree. The working phrase fails comparison. If the working phrase already equals the first saved phrase, the mutation is inconclusive. Use the supplied example for this demonstration.

## Interpret the musical evidence

- **Bass.** The [owner’s manual](https://cdn.korg.com/us/support/download/files/c8dc45a2465c108921a3bfbcf71e6386.pdf#page=1) describes eight saved sequences, a conditional return after clearing, and a separate factory sequence reset. Logs mentioning a return to defaults do not establish that a particular user's patterns survived. Match dated saved slots, grouping and a working edit independently.
- **Keys.** The [owner’s manual](https://cdn.korg.com/jp/support/download/files/e5716312b3f916b1922f5c7fed4221fd.pdf#page=1) also describes eight saved locations. Flux can retain events away from the step grid. Two performances can share the same step labels yet differ in onset positions. Retain existing time-stamped observations and automation alongside any grid transcription. The simplified virtual rig cannot prove that these sub-step details were recovered.
- **Original FM.** [Timing and expression](preservation_review.md) can change a performance even with identical saved references. Link [take records](fm_takes.md) to the unit, sequence and original evidence. Keep unknowns explicit. The performance observations neither regenerate audio nor recover an unrecorded edit.

## Evidence still needed

For each Bass and Keys, examine any existing before-and-after records for the [same board](continuity.md), both controllers, configuration, product information where applicable, calibration and personal data. Require the service record to distinguish a working updater from a recovery completed without it. Keep missing regions and uncertain identities open. The virtual browser code and its tests share parsers and models, so a common modeling error can survive both checks. No board was connected or altered in this review.
