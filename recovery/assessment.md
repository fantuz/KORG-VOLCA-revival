# Independent recovery review for one Bass or Keys

If intake and return reports exist, [check the identity of both boards](board_records.md). An identical product ID can describe different physical parts.

If two startup reports already exist, [check their power histories](cold_starts.md) separately. A restart can occur with one or both boards still powered.

Use the [service history review](service_history.md) to compare uncertain or missing readback times against startup evidence. It keeps unrelated clocks separate.

Use [strict review](review.md) to require per-block provenance and corroboration of repeated regions. Try [a disposable archive rehearsal](drill.md) before reviewing personal records.

**13 December 2026 · No hardware verified.** For each of the owner's instruments, the exact board revisions, non-destructive access to both controllers and independent return to service remain open. A working instrument can stay that way. Never cause a failure, perform a write or restart a unit with unsaved music to fill out this review.

## Current decision for each model

| Model | Published ordinary flash profile | What prevents a complete recovery claim |
| --- | --- | --- |
| Bass | TMPM330FWFG main, 128 KiB · CY8C20436A panel, 8 KiB | No confirmed board match, independent main and panel read status, calibration record, or evidence of a same-board return to service. VCO grouping and slide behavior need their own reference. |
| Keys | TMPM330FYFG main, 256 KiB · CY8C20636A panel, 8 KiB | The same gaps, plus separate evidence for the 512-byte product-information page. The music comparison must also account for Flux, motion smoothing and delay. |

These [published examples](independent.md) still need to be checked against the owner's board revisions. The decoded stock Bass and Keys updater payloads are each half the size of the corresponding main flash in these examples. An updater cannot stand in for either full export. Existing logic analysis equipment can help compare timing. A possible JTAG probe still needs identification. Neither supplies evidence of a second controller backup. Keep purchases and instrument connections on hold pending a revision-specific [service assessment](bench.md).

## Start with existing evidence

Open [the private draft form](intake.html) from a local checkout. Select Bass or Keys and download a JSON record for each unit. The page keeps no history. Move personal records to an ignored folder such as `recovery/records/bass-1/`. Keep any original notes and protected digests separately. The form records report labels only. Fill in later evidence in a private copy of the JSON.

Alternatively, print an empty case to the terminal with the second command below. All commands run from the project root with standard Python 3.10 or later. The tool only reads files you supply.

```console
python -m recovery.assessment demo
python -m recovery.assessment template bass bass-1
python -m recovery.assessment check recovery/records/bass-1/bass-1.case.json
```

The demo uses the synthetic music library. Bass slot 1 has a score without linked audio and slot 2 is incomplete. Keys has a working score and no saved slots recorded. Both cases have gaps. An unrecorded slot might contain music.

## What counts for each check

Use `null` for unknowns, `false` for a failed check, and a reference such as `"ref:bench-03"` for a documented result. In the form these correspond to a blank, `!` and `bench-03`. Keep the dated source, outcome, exact unit and limits in the referenced report. References are labels only. The tool cannot authenticate them.

| Group | Evidence to review |
| --- | --- |
| Identity | Use the exact same lowercase unit alias in the library, case and service exports. Copy the actual combined board revision into `revision`. Check full part markings against the [published profiles](independent.md), both firmware versions and the MIDI modification. Never relabel another unit's files. |
| Acquisition | Ask for written [service scope](feasibility.md), a stop on restricted access without erase, fresh uncached exports of both controllers and results from a matching spare. A spare trial alone establishes nothing about this unit. |
| Configuration | Account for globals, tuning, panel trim, protection and every storage device. For Keys include the separate product-information area. Identify what must remain intact and what a provider can restore. See [bench notes](bench.md). |
| Independence | Require evidence of an actual unavailable SYNC updater, repair of the same boards without that updater and a new uncached comparison before application startup. Leave `failed_sync` unknown for a healthy instrument. A replacement board or a SYNC retry answers a different question. |
| Two cold starts | Give each start a distinct `report` reference. Enter eight `slots` outcomes in order, each `"match"`, `"changed"` or `null`. Reference version, panel, settings, tuning, clock, transport, modified MIDI OUT and model-specific comparisons in `checks`. Compare [musical behavior](performance.md) on both starts. |

**Ask exactly which bytes were compared.** [SEGGER's J-Flash guide, page 12](https://www.segger.com/downloads/jlink/UM08003_JFlash.pdf#page=12) describes smart readback that saves only nonblank portions. [J-Link verification](https://kb.segger.com/J-Link_flash_programming#L2-verify) can compare a CRC over programmed data. Neither result alone accounts for omitted addresses. Request the covered ranges and actual read status, including untouched regions. Never fill gaps with guessed blank bytes. These are examples of tool behavior. Provider support for either board remains unconfirmed.

## Check the underlying files

With evidence available, add either or both of the following option pairs to `check`. Paths come from the command line. The JSON cannot direct the reader to other files.

- `--library backups/session/take.vlib --media backups/session/media` rechecks the librarian's index and original files. Set `library_sha256` to the previously protected **internal** digest from the bundle. For this strict comparison, look for a single score plus a linked audio performance and program without listed gaps for the working state and each of eight memories. A file fingerprint cannot establish that a recording is audible or correct. Multiple scores, unknown slots and missing evidence require review.
- `--exports recovery/records/bass-1 --sha256 DIGEST` uses the separately protected [baseline digest](evidence.md). Replace `DIGEST` with its actual value. Two original exports alone yield `baseline_only`. If an `after` directory exists the tool compares each controller separately. Incomplete inputs such as a missing panel cannot satisfy this check. Use the [partial comparison](independent.md) separately for main-only evidence.

**Interpret results conservatively.** Exit 1 lists gaps or conflicts. Exit 2 means the supplied evidence could not be checked, for example because a file changed or the unit alias differs. Resolve the discrepancy against the original records. Exit 0 for `check` means the evidence is ready for manual review. Include a separate [review of repeated regions](evidence.md#review-repeated-regions) in matching exports. For flagged regions, look for [independent pre-service evidence](evidence.md#corroborate-repeated-regions). Even then, the report leaves physical restoration and whole-instrument recovery unverified. The review cannot approve a write or prove provenance.
