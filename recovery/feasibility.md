# Evaluating a service offer for Bass or Keys

**13 December 2026 · documentation review.** A repair shop may support the processor yet be unable to preserve the instrument. Ask how the proposed tool behaves **on connection**, which bytes its verification covers and what happens if either controller refuses access. No provider, probe or physical restore has been tested here.

## Check the proposed tools before connecting

**Main controller.** [PEmicro's Toshiba M33x list](https://www.pemicro.com/arm/device_support/Toshiba_TX03/M33x/index.cfm) includes TMPM330FWFG and TMPM330FYFG, the two base parts in the [published board profiles](independent.md). This is a lead for a service provider. The exact device suffix, board routing and installed software still need confirmation.

The [CPROGACMP configuration guide](https://www.pemicro.com/manuals/cprogacmp/script-configuration-commands/) documents automatic unsecuring as the default when the tool detects a secured target. That operation requires mass erase. The [startup guide](https://www.pemicro.com/manuals/cprogacmp/startup/) also describes optional erase on connection and default speed detection that can execute a timing routine on the target. These are tool-level warnings. Their applicability to either Volca remains unknown.

**A request for a read alone is insufficient.** Require evidence from the provider that the exact setup stops with an error on restricted access and leaves nonvolatile state intact. Review startup behavior as well as the intended operation. If the provider cannot confirm both, keep the original board disconnected.

**Touch panel.** [Infineon's Windows PSoC Programmer listing](https://softwaretools.infineon.com/tools/com.ifx.tb.tool.psocprogrammer) includes the PSoC 1 family. [Infineon's explanation of partial PSoC 1 reads](https://community.infineon.com/t5/PSOC-5-3-1/Reading-from-partiallly-read-protected-Psoc1/td-p/285879) describes a case where a log displayed readable regions alongside placeholders for protected bytes, while export to HEX failed. Preserve this as partial evidence. Mark affected blocks unknown and never substitute zeros or blank bytes.

## Interpret a successful verification

[PEmicro's verification guide](https://www.pemicro.com/manuals/cprogacmp/verification-overview/) distinguishes several results. Ask which result appears in the report and request its address coverage.

| Result | What it establishes | What still needs evidence |
| --- | --- | --- |
| Verify Module | Queued object bytes matched the target | Every gap and untouched area outside those bytes |
| Object CRC | Checksums agreed over the programmed ranges | Unrepresented addresses and an independent byte comparison |
| Whole-module CRC, where supported | The selected module's checksum includes blank areas | A restorable export, the other controller and separately provisioned data |

For example, a hypothetical comparison covering only 64 KiB of a Bass leaves another 64 KiB of ordinary main flash and all 8 KiB of panel flash unverified. The corresponding Keys example covers 128 KiB and leaves 128 KiB plus 8 KiB unverified. These examples assume no installation address or memory purpose.

Record the exact tool version, acquisition method, covered ranges, skipped bytes and independent readback outcome privately. Use the [baseline comparison](evidence.md) only for complete ordinary exports. Judge preservation of [personal music](performance.md) and [independent startup](bench.md) separately.
