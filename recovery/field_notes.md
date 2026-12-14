# Bass and Keys service evidence

**14 December 2026 · public documentation review.** KORG Japan lists both models for repair. Its warning about possible data loss applies even to inspection. None of the sources below demonstrates a repair of the original controllers with the SYNC updater unavailable and the owner’s data intact. No provider was contacted and no instrument was accessed.

## A service listing and a preservation commitment are separate

[KORG Japan’s repair list](https://www.korg.com/jp/support/repair/list.php) includes Volca Bass, Keys, Beats, FM and Kick. Its [repair FAQ](https://www.korg.com/jp/support/repair/faq.php) explains that parts availability can limit repairs. The [intake guidance, section on stored data](https://www.korg.com/jp/support/repair/) warns that inspection or repair may erase or initialize data. It asks customers to disclose when the fault prevents backup and offers assistance where possible.

This is evidence for Japan. Eligibility in another region, acceptance of a MIDI OUT modification and the ability to preserve either original board remain open. The [distributor directory](https://www.korg.com/us/corporate/distributors/) identifies regional contacts. **Clarify data retention before inspection**, even if the initial request is only for a quotation.

For Switzerland, [KORG's distributor directory](https://www.korg.com/us/corporate/distributors/) lists [MUSIK MEYER International](https://www.musik-meyer.de/international/en). That provides a route for a future inquiry. Neither listing establishes that a modified unit qualifies or that the shop can preserve the original boards.

## How to interpret existing service records

| Finding beyond the [board profiles](independent.md) | Consequence for a case |
| --- | --- |
| Toshiba lists a TRST restriction for both [TMPM330FWFG](https://toshiba.semicon-storage.com/us/semiconductor/product/microcontrollers/tx03-series/detail.TMPM330FWFG.html) and [TMPM330FYFG](https://toshiba.semicon-storage.com/us/semiconductor/product/microcontrollers/tx03-series/detail.TMPM330FYFG.html). [Notice AKM00845-1, March 2015, p. 1](https://toshiba.semicon-storage.com/info/TMPM330FDFG_errata_en_20150330.pdf?did=29798&prodName=TMPM330FDFG#page=1) covers the TMPM330 family. It describes a configuration in which JTAG debugging is unavailable and explicitly excludes serial-wire debug from this specific issue. | A report saying only “JTAG failed” leaves the interface, failure cause and access policy unresolved. Ask which protocol the provider actually evaluated and whether the notice applies. Neither a failed JTAG report nor the SWD exception establishes that a Volca permits a read. |
| [Infineon’s CY8C20xx6A family manual, p. 45, §§3.1.2.8–10](https://www.infineon.com/assets/row/public/documents/30/57/infineon-psoc-cy8c20xx6a-as-l-family-technical-reference-manual-trm-additionaltechnicalinformation-en.pdf#page=45) distinguishes a 16-bit checksum that can cover only an initial portion of a bank from a separate calibration-data check. | “Panel checksum OK” needs a named check and explicit coverage. For example, a report covering the first 32 of 64 ordinary [panel blocks](bench.md) accounts for only 4,096 of 8,192 bytes. Even full ordinary coverage leaves the separate trim record unresolved. No source here identifies which check KORG uses on startup. |
| The accessory maker Amazing Machines identifies KLM-3201 in its [Bass guide, p. 6](https://www.amazingmachines.com.br/manuals/Volcano%20QIG%20Volca%20Bass%2020140301.pdf#page=6) and KLM-3203 in its [Keys guide, p. 6](https://www.amazingmachines.com.br/manuals/Volcano%20QIG%20Volca%20Keys%2020140306.pdf#page=6). The Keys guide explains that it reuses Beats photographs for two common steps. | The model-specific labels corroborate the 2013 main board references. Generic photos cannot identify a panel revision, an installed add-on, or a service interface on another instrument. Preserve the provenance of each image in a service file. |

The [Keys keyboard thread on Korg Forums](https://www.korgforums.com/forum/phpBB3/viewtopic.php?t=98695) describes intermittent keys, and [a Bass owner reports unresponsive buttons](https://www.reddit.com/r/volcas/comments/1hry8ms). These reports document symptoms. Neither establishes firmware damage, loss of SYNC reception or a verified independent repair. Record a control failure separately from the evidence for a failed updater.

## Questions for a future written assessment

1. **Before inspection** — Can the provider document what intake and diagnosis might change, which data cannot be backed up, and whether work can stop before any such change? Does the MIDI modification affect eligibility?
2. **For the main board** — Does an existing service case document the same revision, a failed receiver, the interface actually used and retention of the original controller? For Keys, how was the separate product-information area accounted for?
3. **For the panel** — Which results cover ordinary bytes, which cover calibration, and which areas remain inaccessible? If the panel stayed untouched, what evidence identifies it before and after?
4. **For the outcome** — Did both original boards return to service, was an assembly replaced, or was normal operation simply observed again? Which independent records establish the saved phrases and settings survived two cold starts?

Use the [offer comparison](offers.md) for proposed scope and the [strict review](review.md) for completed evidence. Leave unsupported fields unknown. A regional listing, an accessory photo and a chip-family notice cannot fill in a unit’s missing records.
