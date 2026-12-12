# Independent recovery after a failed startup

The key question is whether a path back to the stock operating system would still work if the code processing the normal update were unavailable. No physical restore has been demonstrated for these instruments.

For Bass and Keys see [the two-controller backup and restore plan](independent.md) for board references, storage areas, independent service options and offline comparison tests.

## What the available tools could establish

| Equipment | Useful evidence | What remains unknown |
| --- | --- | --- |
| Logic analyzer | A time record of digital activity at a documented, electrically compatible observation point. A healthy reference could establish the order and timing of MIDI and sync events. | Audio amplitude, analog distortion, flash contents and successful programming cannot be inferred from pulse timing alone. |
| Possible JTAG probe, model unknown | A candidate for a future independent service route if the exact processor, protocol and programming support match. | JTAG and Serial Wire Debug (SWD) are distinct protocols. Confirm explicit SWD support, device support, target voltage compatibility and board documentation. No connection or programmer purchase is assumed. |
| Second Monotribe | Independent reference for visible indicators, sync timing, MIDI behavior and audio under the same documented settings. | Matching behavior cannot establish matching calibration or hardware revision. Keep the two units' data separate. |

[Arm's description of the two debug interfaces](https://developer.arm.com/-/media/Arm%20Developer%20Community/PDF/Low_Pin-Count_Debug_Interfaces_for_Multi-device_Systems.pdf#page=3) explains why a probe described simply as JTAG is an open question. The [Toshiba processor family manual](https://toshiba.semicon-storage.com/info/datasheet_en_20230731.pdf?did=586#page=158) also describes an internal boot program distinct from normal application startup. This makes processor-level recovery worth investigating for the documented Bass and Keys examples. A processor feature alone does not establish board access or availability of a suitable restoration image.

## Three different recovery claims

| Claim | Evidence that would support it | Limit |
| --- | --- | --- |
| Retry a failed transfer | The correct updater still runs, reports an explicit error and accepts a complete valid transfer | Depends on the updater and its input path |
| Roll back from a newer build | The installed updater accepts the older package, finishes programming it and cold-starts the original system | Acceptance in emulation covers only the steps simulated |
| Restore without the installed updater | The exact hardware revision has a documented independent service route, a compatible and complete recovery source, and evidence of successful restoration through that route | A functioning alternate key combination, a schematic or a programmer listing alone cannot demonstrate this |

For a current, functioning instrument the least disruptive decision is to leave it unchanged. A successful power-on version check cannot distinguish a recoverable board from one whose recovery depends on the very firmware about to be replaced.

## Evidence for the six target models

The boards below come from published examples. Hardware revisions and processor markings on individual instruments remain unknown. **Serial Wire Debug (SWD)** is a processor service interface. A drawing showing those signals says nothing about the accessibility of stored data or whether an independent restore would succeed on a particular production unit.

| Instrument | Published evidence | What remains unresolved |
| --- | --- | --- |
| Bass | The 2013 KORG service manual identifies assembly [KLM-3200/1](https://www.manualslib.com/manual/2551771/Korg-Volca-Bass.html?page=23). Its [main schematic](https://www.manualslib.com/manual/2551771/Korg-Volca-Bass.html?page=6) identifies the Toshiba TMPM330FWFG and SWD signals. | Which regions a service image would replace or preserve. The alternate updater observed in the simulation still uses installed code. |
| Keys | The [2013 KORG service manual](https://www.synthxl.com/wp-content/uploads/2023/01/Korg-Volca-Keys-Service-Manual.pdf#page=6) identifies TMPM330FYFG, SWD signals and a separate touch controller. The parts list names KLM-3202/3. | Whether a given fault concerns the main controller, panel or analog circuitry. The Bass memory layout cannot be assumed. |
| Beats | [A MIDI modification supplier's board photographs](https://www.amazingmachines.com.br/manuals/Volcano%20QIG%20Volca%20Beats%2020140305.pdf#page=7) show a KLM-3199 example. [KORG](https://www.korg.com/us/products/dj/volca_beats/page_2.php) distinguishes the analog percussion from PCM sounds. | No independent service procedure established. A single failed analog voice with working PCM and transport would point to a different diagnostic question from a failed startup. |
| Kick | [KORG's 1.05 release](https://www.korg.com/us/support/download/software/0/726/3497/) describes a system updater. Its [performance functions](https://www.korg.com/us/products/dj/volca_kick/specifications.php) include motion and Touch FX. | No verified board-specific restoration route beyond the responsive updater. Processor identity and separation of user data from code require evidence for this model. |
| Original FM | [Emil's first-hand board study](https://uglyduck.vajn.icu/ep/archive/2018/01/MIDI_Note_Velocity_for_Korg_Volca_FM.html) identifies an MB9BF164L, a separate panel controller and an external service interface on his example. This is community evidence. | That report does not establish recovery on another revision or on FM2. [KORG's two-file release](https://www.korg.com/us/support/download/software/0/558/3012/) needs both phases. A complete restoration must also account for program and sequence data. |
| Monotribe A and B | [KORG's public schematic](https://www.korg.com/us/support/download/others/0/310/1907/) covers the rhythm circuitry. It does not document a main-processor recovery interface. [KORG's 2.11 package](https://www.korg.com/us/support/download/software/0/310/1473/) supplies the audio update. | Both boards need their own revision and data records. A working second unit provides a behavioral reference. It cannot supply the first unit's original state. |

## Why the stock package alone is insufficient

For the two documented Toshiba boards, compare [Toshiba's flash capacities, page 21](https://toshiba.semicon-storage.com/info/TMPM330FWFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FWFG#page=21) with the decoded image sizes from this archive.

| Example board | Main flash capacity | Decoded system payload | Fraction by size |
| --- | ---: | ---: | ---: |
| Bass, TMPM330FWFG | 128 KiB | 64 KiB | 50% |
| Keys, TMPM330FYFG | 256 KiB | 128 KiB | 50% |

The system payload could contain all the code required for a supported update. Its size alone cannot tell us which other regions are blank, temporary, duplicated or device-specific. Neither WAV contains a byte-for-byte snapshot of the whole main flash, and neither records the instrument's saved work. No assumptions about calibration addresses or the purpose of the remaining capacity are warranted.

## Other models

The same distinction applies to FM2, Drum, Sample, Sample OK GO, Modular and NuBass. Each has a model-specific package with a documented updater. No independent board restoration was verified for them. The [Sample2 Windows utility](https://www.korg.com/us/support/download/software/0/867/4647/) depends on an instrument that can still enter the required USB mode. A USB connector alone does not prove permanent recovery capability. [Mix](https://www.korg.com/us/support/download/product/0/772/) has no published system updater in this archive. Its recovery question concerns power, audio, synchronization and service.

## What would count as evidence of restoration

These criteria describe a future service report. They do not call for a deliberate failure or an experiment on a working instrument.

1. **Identity.** The report matches the exact model, board revision, main and panel controller versions and MIDI modification. A similar model or a matching outer case is insufficient.
2. **Independent path.** The provider identifies which component would receive and validate a service image if the normal operating system and audio updater were both unavailable. A replacement board may restore function while losing original data. Record that outcome separately.
3. **Data coverage.** The report distinguishes operating code, panel firmware, calibration or factory data, patterns, patches and samples. Where backup is supported, two consistent readbacks with lengths and hashes establish repeatability. Matching hashes cannot prove that the backup covered everything. Unknown or inaccessible regions stay marked unknown.
4. **Return to service.** Evidence includes startup from power off with stock versions, persistence after another restart, recognizable saved material, functional voices, pitch response, panel, transport, sync and the modified MIDI path. A reported update success alone is partial evidence.

For a future service inquiry, [KORG's distributor directory](https://www.korg.com/us/corporate/distributors/) is the starting point. A useful question is “For this model and board revision, can you restore the factory operating system when the normal updater cannot start, and which of my settings, calibration and saved work would survive?” No provider has confirmed this capability for these instruments.
