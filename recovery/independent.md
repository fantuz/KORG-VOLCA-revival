# Bass and Keys when SYNC fails

[Read the additional service evidence](field_notes.md) for regional intake guidance, main-controller documentation and what a panel checksum can cover.

**Status on 13 December 2026 · design only.** Both published boards have promising service paths to the main processor. Both also have a programmable touch panel. No physical unit has been identified, read, programmed or recovered in this study. A complete personal backup may be impossible if a controller restricts access. Keep working instruments on their current firmware.

Use the [equipment and service checklist](bench.md) to assess the probe, host and service scope. The [offline verification drill](evidence.md) checks all four main and 64 panel regions per model and tests a later readback against a protected baseline.

If an update might still be writing, preserve power and seek service. If a confirmed transfer failure leaves the updater responsive, use [the model's stock guidance](analog.md). The plan below concerns a failed receiver or a damaged application. It does not rely on the normal key combination, sound input, or an alternate entry into the same updater.

## Two processors on each instrument

| Published 2013 example | Volca Bass | Volca Keys |
| --- | --- | --- |
| Main assembly and part | KLM-3201, IC4, Toshiba TMPM330FWFG(C) | KLM-3203, IC20, Toshiba TMPM330FYFG |
| Main service labels on the drawing | CN1 DEBUG (NU), TP16 SERIAL | CN5 DEBUG (NU), TP3 SERIAL |
| Panel assembly and part | KLM-3200, IC301, CY8C20436A-24LQXIT | KLM-3202, IC301, CY8C20636A-24LQXIT |
| Normal main flash, inclusive | 0x00000000–0x0001FFFF, 131,072 bytes | 0x00000000–0x0003FFFF, 262,144 bytes |
| Main block sizes in ascending address order | 16 + 16 + 32 + 64 KiB | 32 + 32 + 64 + 128 KiB |
| Separate panel flash | 8,192 bytes | 8,192 bytes |
| Total ordinary flash across these two parts | 136 KiB in two files | 264 KiB in two files |
| Stock system file after decoding | [1.02](https://www.korg.com/us/support/download/software/0/140/4365/), 64 KiB | [1.03](https://www.korg.com/us/support/download/software/0/138/4366/), 128 KiB |

The figures refer to the example chips. The two files must stay separate. The total omits configuration and protection state, special manufacturer areas and any additional memory on a particular revision or MIDI add-on. Volatile RAM is outside the cold-start backup. The Keys chip has a separate manufacturer information area beyond ordinary flash. Exclude it and the reserved gap from user exports. Record any dependency on factory provisioning as a service requirement.

The decoded update length matches the size of the first three main blocks combined **and** the final block alone. That coincidence cannot tell us where KORG stages or installs data. Never pad, duplicate or concatenate an updater into a supposed full backup. The Keys update body even has the same length as a whole Bass main export.

The 2013 schematics show no obvious separate pattern memory IC on sheets 4–7. This does not locate patterns, globals or calibration. The service manuals distinguish main and panel versions. Neither a working display nor a stock version number proves that all saved state survived.

## Which recovery path could survive a broken updater?

| Path | Role in this plan | Evidence required before relying on it |
| --- | --- | --- |
| Main processor debug interface | First candidate for a non-destructive read of ordinary flash. The chip supports Serial Wire Debug (SWD) and JTAG. The drawings identify SWD signals. | Exact board routing, populated access, compatible probe and voltage reference, software support for the exact part, permitted read access, no automatic erase or unlock. |
| Toshiba Single Boot | The on-chip mask ROM can start independently of KORG application flash. It uses a serial host and an authorized service routine. This could allow a factory repair even after application loss. | Confirm the service connector and startup circuit for the revision, vendor authorization, compatible programming tool, correct image and verification method. ROM support alone offers no demonstrated full readback. |
| Panel service | The Cypress PSoC family has its own in-system serial programming interface (ISSP). Keep a healthy panel unchanged if only the main controller needs repair. | Independent panel support, access policy and a compatible backup or factory replacement. The main SWD path does not establish panel access. |
| Board service | A repair provider may be able to preserve the original board or replace a failed assembly. | Establish which board, data and calibration would be retained before consenting to replacement. Functional repair and personal-data recovery are different outcomes. |

The drawings mark both DEBUG references **NU**. A reference designator cannot establish that a connector is fitted, usable or electrically safe. The SERIAL label requires confirmation against the actual board and Toshiba interface. Never assume the modified MIDI OUT or SYNC jack carries that protocol. A logic analyzer may later document timing at a confirmed compatible point. It cannot program either chip. A probe labelled JTAG still needs explicit support for the routed interface. [Arm Keil lists both main parts in a deprecated pack](https://www.keil.arm.com/packs/tmpm3_dfp-keil/devices/). That listing gives no assurance about a particular probe, installed software or a KORG board.

**Stop if a tool proposes unlock, unprotect, erase, blank initialization or automatic firmware download.** Toshiba documents that erasing protection bits also erases flash data. A security setting can prevent debug communication. The service ROM can also reject access. Preserve the existing state and refer the unit to a qualified provider if access is restricted. Never test recoverability by causing a failure.

## How to establish a backup while the instrument works

These are requirements for a future service session. No connection, pin assignment or programming procedure has been validated.

1. **Make a private unit record.** Use an alias for the exact instrument. Record serial, board and chip markings, revision, both displayed versions, MIDI modifications, photos and the original operating state. Keep the serial and photos out of Git. A different revision requires a new assessment.
2. **Document what must survive.** For Bass, preserve all eight pattern slots, three VCO parts, grouping, slides, active steps and globals. For Keys, preserve all eight slots, chord voicings, Flux timing, motion, delay and globals. Include pitch and tuning references, panel response, clock and MIDI OUT traces where available. Audio and MIDI references help reconstruct a performance but may omit internal state.
3. **Confirm a read-only service method.** Ask for the provider's part support, exact scope and evidence that opening a session leaves nonvolatile contents and protection unchanged. If that cannot be confirmed, stop here. Treat user settings, calibration, special configuration and the MIDI modification as unresolved until a service report accounts for each.
4. **Establish repeatability within the authorized scope.** Ask whether service can compare two independent readings of the same stable state. Document main and panel coverage, skipped or synthesized ranges, tool version, date and errors. If retaining exports is restricted, ask for a comparison report. The file checker below is for synthetic inputs or independently obtained exports you are permitted to retain. A duplicate file provides no independent evidence.
5. **Compare and preserve.** Check byte equality, lengths, hashes and unexpected uniform blocks. Where a panel cannot be read, record main-only coverage. Keep redundant private copies of your own music, photographs and notes. [Bass](https://www.korg.com/us/support/download/software/0/140/4365/) and [Keys](https://www.korg.com/us/support/download/software/0/138/4366/) updater agreements specify one restoration backup of the licensed program. Confirm what may be retained from any particular service operation separately. Repeating a bad acquisition can produce two identical files.

Call the result **repeatable main export** or **repeatable main and panel exports** as appropriate. A complete backup also requires evidence for all persistent state and a supported way to restore it. A unit with an intact but inaccessible panel may still be repairable for a main-only fault.

## How a later restore would be judged

1. **Identify the fault.** Have service exclude power, reset, failed components, the SYNC input, panel link and MIDI modification. Preserve a separate as-found record if that can be done without writing. Never overwrite the last healthy evidence with a failed-state export.
2. **Select a compatible source.** Match the exact unit, board, chips, original versions and trusted hashes. Compare the provider's list of affected and preserved regions to the backup. If the source is only the public WAV, a different instrument, or an unverified dump, stop. Without a prior backup, ask KORG about a revision-specific factory repair and separately assess loss of personal data.
3. **Limit the scope.** A qualified provider would restore only the failed subsystem through a confirmed independent route. Preserve working panel firmware, factory configuration, calibration and current user data wherever possible. Unknown erase scope, missing calibration or a requirement to remove protection stops the proposed restoration. Settle any choice between an older backup and newer surviving work before service.
4. **Verify the result independently.** Request a fresh readback before startup where possible. Byte-compare against the approved target and confirm unaffected ranges. Toshiba's completion status alone is insufficient. If a selective repair or first boot legitimately changes data, preserve the discrepancy and require a documented explanation for each changed range. The checker below deliberately rejects all differences.
5. **Prove return to service.** After service confirms completion, require two starts from power off. Check both versions, saved work, touch response, pitch, transport, SYNC and modified MIDI OUT. On Bass compare each VCO, a slide, rest and Stop. On Keys compare a three-note chord, timing between steps, motion and delay. Check persistence on the second start. Record separately whether independent startup, original user state and normal updater availability were demonstrated.

An independent restore requires evidence that the repair path worked without the installed receiver. Successful simulation, identical files and a working stock update do not establish this. Keep Revival offline until that evidence exists for the exact revision.

## Try the file comparison without hardware

From the repository root, Python 3.10+ needs no additional packages for this demo.

```console
python -m recovery.snapshots demo
python -m unittest -v recovery.test_snapshots
```

The demo compares synthetic data for both models, then changes one bit in each part in turn. The tests also cover each block boundary, repeated files, wrong unit, wrong lengths, repeated halves and missing panel data. The optional stock test uses private archives when available.

For an actual future comparison, use private directories such as `recovery/records/bass-A/first`, `second` and `after`. Each holds `main.bin`, optional `panel.bin` and an `identity.json` file with six fields. The values below are placeholders for the documented Bass profile. Use the same alias and revision throughout, with a different capture ID for each independent export.

```json
{
  "model": "bass",
  "unit": "bass-A",
  "revision": "KLM-3201 + KLM-3200 / replace with actual revision",
  "main_chip": "TMPM330FWFG",
  "panel_chip": "CY8C20436A-24LQXIT",
  "capture": "first"
}
```

For Keys use `keys`, `TMPM330FYFG`, `CY8C20636A-24LQXIT` and a distinct unit alias and revision. The chip fields use the canonical profile names. Keep photographs and exact suffixes in the private service record.

If the provider supplied both formats for a capture, keep [the original HEX companions](evidence.md#when-service-supplies-both-hex-and-binary) alongside their binaries. The snapshot check also compares these pairs and reports the original HEX hashes in `hex_sha256`. Paired formats count as one acquisition.

With [controller session and range records](evidence.md#check-where-the-bytes-came-from), add `--require-sources` to the comparisons below. A main-only source record includes `format`, `identity` and `main`. The check requires matching coverage across all supplied passes. Keep the panel marked missing.

```console
python -m recovery.snapshots compare recovery/records/bass-A/first recovery/records/bass-A/second
python -m recovery.snapshots compare recovery/records/bass-A/first recovery/records/bass-A/second --after recovery/records/bass-A/after
```

The tool only reads existing files and prints JSON. Keep reports private. A zero exit code means the supplied files matched for the reported coverage. Inspect `panel`, `after`, `uniform` and individual hashes. Compare hashes with the original protected log. A mismatch returns a nonzero exit code. Offsets are file-relative. The tool cannot detect falsified metadata, copied files with new names, all possible filler patterns, inaccessible areas or an incomplete service procedure. It never reports a verified instrument restore.

## Primary evidence

- KORG service manuals, 2013, hosted by third parties. [Bass](https://cdn.hackaday.io/files/1698407266434560/korg_volca_bass_sm.pdf#page=4) and [Keys](https://www.synthxl.com/wp-content/uploads/2023/01/Korg-Volca-Keys-Service-Manual.pdf#page=4), pp. 3–7 for board diagrams, p. 11 for version indicators and final page for assemblies. [Keys manual landing page](https://www.synthxl.com/korg-volca-keys/).
- Toshiba TMPM330 family manual, printed pp. 23–30 for [debug and memory maps](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=43), p. 436 for [Single Boot](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=456), p. 465 for [flash blocks](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=485), pp. 467–469 and 479 for [erase effects and verification](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=487) and [security restrictions](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG#page=499).
- Infineon [CY8C20XX6A/S datasheet](https://www.infineon.com/assets/row/public/documents/30/49/infineon-cy8c20xx6a-s-1.8-v-programmable-capsense-controller-with-smartsense-auto-tuning-1-33-buttons-0-6-sliders-datasheet-en.pdf#page=40), pp. 40–42 for ISSP tooling and both panel parts' memory sizes.
