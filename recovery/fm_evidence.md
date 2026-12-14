# What the two original Volca FM files can establish

**14 December 2026 · offline review.** The original FM 1.07 transfer carries 256 KiB of decoded data across two WAVs. That matches the MainFlash capacity of one documented controller. It leaves a separate 32 KiB WorkFlash area, the touch controller and the owner’s music unaccounted for. No public report reviewed here establishes a complete return to the original boards after loss of the SYNC updater.

## Identify the release before comparing files

| Instrument | Manufacturer record | Project evidence |
| --- | --- | --- |
| Original FM 1.07 | [KORG US](https://www.korg.com/us/support/download/product/0/558/) and [KORG Japan](https://www.korg.com/jp/support/download/software/0/558/3011/), 10 September 2019. Japan names the same ZIP and lists a Song Position Pointer fix. | The [catalog](catalog.json) records two different WAVs. The [stereo reader](stereo.py) checks 512 × 256-byte pages per stage, including expanded fill pages. The two stages contribute 128 KiB each. |
| FM2 1.12 | [KORG US](https://www.korg.com/us/support/download/software/0/892/4964/) and [KORG Japan](https://www.korg.com/jp/support/download/software/0/892/4963/), 10 July 2023. KORG describes power and factory-initialization fixes. | One WAV. The [FM2 reader](remaining.py) checks 384 × 512-byte pages, totalling 192 KiB. The [recorded result](theory.md) distinguishes 301 data pages from 83 fill pages. |

The second original FM file belongs to **the same instrument and release** as the first. “Part 2” has no connection to the name FM2. An added MIDI OUT connector also cannot identify the generation.

### Read an existing incident log

KORG's [original 1.07 guide, pp. 2–4](https://uglyduck.vajn.icu/Korg_Volca_FM/fw/docs/volca_fm_firmware_update_EN_0107.pdf#page=2) is a third-party mirror of the English document identified on the [US release page](https://www.korg.com/us/support/download/software/0/558/3012/). These observations clarify the [digital recovery guide](digital.md#original-fm). No live transfer is needed for this review.

| Recorded observation on original FM | Interpretation |
| --- | --- |
| Progress through the first file followed by automatic power-off | Consistent with the documented midpoint. Power loss of unknown timing alone cannot establish that the first stage finished. |
| Knobs blinking during the transfer | Documented failure indication. Preserve the last known stage, display, timing and source identity. The indicator alone cannot locate changed bytes. |
| No updater display, uncertain interruption, or no reliable second-stage record | Outcome unknown. The guide also mentions depleted batteries as a reason the updater may be unavailable. No inference about permanent damage or a safe resume point follows. |
| `End` after the second file | Documented completion indication. A later version record, startup behavior and personal content still need separate evidence. The guide says an already updated system cannot repeat the same update. |

An [October 2016 owner report](https://www.korgforums.com/forum/phpBB3/viewtopic.php?t=106628) describes a decode error as the second WAV began on **1.02**. Retain the exact release and last observed message with any similar report. The thread cannot establish how 1.07 handles an interruption.

## Check the archive independently of the incident

1. Match the package and each named WAV against its own [catalog entry](catalog.json). The two original FM members are `volca_fm_sys_1_0107.wav` (6,237,964 bytes) and `volca_fm_sys_2_0107.wav` (5,429,708 bytes). Equal **decoded** lengths are compatible with different encoded file sizes. A matching name in two regions does not establish matching bytes. A search for the stock names and full SHA-256 values found no independent published match for either WAV or the ZIP.
2. Keep the order, per-stage identity and per-stage decoded hashes alongside the combined checksum. A sum across the pair cannot detect an order reversal. The [existing tests](test_stereo.py) distinguish missing, duplicated and reversed stages. A [second reader](fm_reader.md) corroborated both stages on the same two inputs. It cannot supply independent provenance for those inputs.
3. Keep all transfer checks separate from device evidence. [Emil’s board account](https://uglyduck.vajn.icu/ep/archive/2018/01/MIDI_Note_Velocity_for_Korg_Volca_FM.html), dated 4 January 2018, identifies an MB9BF164L and a CY8C20636A. The article’s worked example concerns **1.09RC**. Its description of the contents of each stage cannot be assigned to stock 1.07 without separate evidence.

### Why a 256 KiB match leaves gaps

[Cypress’s MB9B160L memory map, Japanese edition, p. 43](https://www.infineon.com/assets/row/public/documents/30/49/infineon-cy9b160l-series-32-bit-arm-cortex--m4f-fm4-microcontroller-datasheet-ja.pdf#page=43) distinguishes 256 KiB MainFlash and 32 KiB WorkFlash on the MB9BF164L. The [CY8C20636A datasheet, p. 42](https://www.infineon.com/assets/row/public/documents/30/49/infineon-cy8c20xx6a-s-1.8-v-programmable-capsense-controller-with-smartsense-auto-tuning-1-33-buttons-0-6-sliders-datasheet-en.pdf#page=42) lists 8 KiB of panel flash. These capacities apply to the reported parts. No location for saved programs, patterns, globals or calibration follows from the numbers. The map also distinguishes security and trim information. An updater file cannot demonstrate what an individual instrument held before service.

For a future service record, establish the exact board revisions first. Account separately for MainFlash, WorkFlash, panel, configuration and any other storage, including what was retained untouched or inaccessible. Look for independently recorded evidence from before and after a repair without a working SYNC receiver, on both original boards. [KORG Japan lists both FM generations for repair](https://www.korg.com/jp/support/repair/list.php), with [data-retention limits at inspection](field_notes.md). The project’s Bass and Keys file profiles do not apply to FM.

## Protect the link between sound and sequence

Both [original FM](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=3) and [FM2](https://cdn.korg.com/us/support/download/files/fd37180c39c87b20df510643347ee119.pdf#page=3) manuals describe saving a **program number with each sequence**. The same notes can recall the wrong sound if a bank has been reordered. Both manuals warn that factory restoration erases saved programs and sequences.

| Check on existing personal material | Evidence to preserve |
| --- | --- |
| Bank and slot coverage | Original FM has 32 programs and 16 sequences. FM2 has 64 programs and 16 sequences. Keep the current program and phrase distinct from saved slots. For every sequence, compare its referenced program number against the **same dated bank**, including the sound occupying that slot. |
| Export scope | The manuals list current and bank exports and a combined `CLOnE` option for those items. Keep the original recording with its export type. [Pajen’s program converter](https://github.com/pajen/volcafmpatchdecoder) describes two SysEx files for a 64-program FM2 bank. Those two files are program data. They establish neither sequence coverage nor system recovery. |
| Global and performance context | Preserve MIDI channel and clock source, short-message setting, sync polarity and pulse unit, tempo range and any model-specific settings separately. The export list gives no assurance of global coverage. Compare motion, active steps, clock division, velocity, arpeggiator and a reference recording for the same phrase. |
| Version differences | [KORG Japan’s original FM FAQ](https://www.korg.com/jp/support/faq/558/) dates selectable program save destinations to 1.02. [FM2 release history](https://www.korg.com/us/support/download/software/0/892/4964/) warns that older 1.01 sequences with four or more notes can sound different with ARP enabled after the 1.10 change. Preserve the originating version when interpreting a mismatch. |

These are checks on existing records. The survey involved no firmware downloads, device tests, writes or attempted restoration.
