# Recovery design for the whole collection

**Decision for current, functioning instruments: keep the installed firmware.** The design has three possible outcomes after a fault. The instrument can resume normal operation, a working updater can complete a supported repair, or recovery depends on an independent service route. There is no evidence yet of a guaranteed independent restore for any of the target instruments.

## Where a fault happens matters

| Last known state | What can be concluded | Correct recovery classification |
| --- | --- | --- |
| File selected, nothing transmitted | No device state has changed. | Reject a mismatch or incomplete file set locally. |
| Transfer displays the documented failure indication | Enough of the receiver is running to report a fault. Its ability to retry depends on the release. | Use the model's documented retry procedure only for an eligible stock package. |
| Transfer finished but program or verification phase is unclear | An apparent pause is inconclusive. Some units can still be writing. | Preserve power and seek guidance. Never use power loss as a test. |
| Update reports success but sound, panel or patterns differ | The update status does not establish a complete return to service. | Compare the affected subsystem with the original baseline. Do not presume an OS fault. |
| New firmware runs but rejects the old package | A working updater may still enforce a version restriction. | Record rollback as unproven. A second copy of the older file will not solve version rejection. |
| Application fails but the model-specific updater responds | Some recovery code remains reachable. | Check version eligibility and the exact phase. A prompt alone does not guarantee a successful write. |
| Neither application nor updater responds | No working software transfer path has been demonstrated. | Independent processor recovery or qualified board service is required. No speculative reset or alternate image. |

## Design requirements for future Revival builds

1. **Preserve the stock recovery path.** Identify the code, startup selection, communications, data formats and persistent settings needed by that model's updater. Keep a byte-level change list and account for any shared dependencies. An unchanged checksum function is insufficient if startup can no longer reach it.
2. **Define the return path before assigning a release number.** For each proposed build, assess current stock to candidate, candidate to exact stock, and a failed retry. Version ordering can make these different decisions. Treat the existing Bass 1.03 tag as a lab identifier only.
3. **Preserve the owner's state.** Track the OS, panel controller, calibration and factory values, global settings, patterns, motion, patches and sample data separately. Each category needs its own evidence of coverage or a documented reason it does not apply. Keep temporary performance features in volatile state where feasible.
4. **Plan for loss of power without inducing it.** In a design with a documented inactive image bank, the previous verified image should remain selectable until the replacement is validated and starts successfully. On hardware without proven isolation, assume no automatic fallback. Spare-looking space or a successful receive checksum does not prove dual-bank recovery.
5. **Keep the independent route separate.** It must be able to restore the exact board when normal startup and the updater are unavailable. A second key combination in the same application is still dependent on that code. No JTAG or SWD route is assumed to exist on an unverified board.

## What the offline tests establish

These results apply to the exact current packages in this snapshot. The archive check covers older packages separately. The figures below describe update data, not installed flash capacity.

| Stock release | Data checked | Evidence obtained |
| --- | --- | --- |
| Bass 1.02 | 64 KiB | Stock checksum arithmetic plus separate Bass version and staging rehearsal |
| Beats 1.04 | 32 KiB | Stock checksum arithmetic and offline corruption checks |
| Keys 1.03 | 128 KiB | Stock checksum arithmetic and offline corruption checks |
| Monotribe 2.11 | 32 KiB | Japanese WAV checksums and a separate comparison to the US AAC signal |
| Modular 1.08 and NuBass 1.07 | 96 and 112 KiB | Stock checksum arithmetic, including errors on both sides of the two calculation ranges |
| Kick 1.05 | 512 stereo pages | Release identity, packet CRC, error-correction bytes, fill pages and image sum |
| Original FM 1.07 | Two files of 512 pages each | File order and combined image checksum. Missing, duplicate and swapped stages rejected locally. |
| Original Sample and OK GO 1.42 | 512 shared stereo pages | Same system image. Factory sample banks remain edition-specific. |
| Drum 1.14 | 1,728 stereo pages | Packet checks and whole-image integrity. Reception and programming remain distinct. |
| FM2 1.12 | 384 pages | Header, 301 data CRCs, 83 fill complements and combined image sum |
| Sample2 1.01 | 96 KiB system body | Windows and Mac packages contain the identical system file. Disk image CRCs verified without mounting. |
| Mix | No published system package | Separate power, synchronization and audio diagnosis |

For six mono releases the emulator executed only the stock checksum calculations on synthetic buffers. All 464 results matched the supplied CRC tables. Sixteen one-bit errors in separate copies changed exactly the expected table entry. Packet inspection for other models is implemented independently on the computer. None of these experiments tests actual write interruption, first boot or user-data survival.

## Conditions for calling a restore proven

The evidence would have to identify the precise board and original versions, the path used, the data preserved, a completed write, and two successful starts from power off with normal controls, voice response, MIDI, sync and saved work. Record operating-system recovery and user-data recovery as separate outcomes. A board replacement can restore sound while losing personal state. No such trial is requested at this stage.
