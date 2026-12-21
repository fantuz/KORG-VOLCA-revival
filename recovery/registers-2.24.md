# Comparing Bass and Keys recovery histories

[Use the two-register check](range_sources.md#reconcile-two-review-registers) · [Hardware evidence still needed](https://github.com/fantuz/KORG-VOLCA-revival/issues/9)

## Studio 2.24 research note

A checksum can confirm that two copies agree. It cannot tell us whether either keeper ever received a later withdrawal. The two-register check separates that question from the comparison of reported bytes.

Consider two inventories for a fictional Keys controller.

| Number | Keeper A | Keeper B | Interpretation |
| --- | --- | --- | --- |
| 6 | Initial record | Outside the retained range | Only A can speak for this number |
| 7 | Same reference and history | Same reference and history | One matching decision |
| 8 | Missing | Withdrawal | Keep the exclusion even if A later reports a match |
| 9 | Review X | Review Y | Preserve both versions and flag the conflict |

If B labels review X as number 10, investigate that reference across the full lists as well. Neither a later number nor a majority of matching files resolves the competing claims. Keep originals private and ask both custodians for the dated record and the reason for the change. A gap in both lists is detectable only inside their stated ranges.

This design draws on the distinction between [version sequence in OCFL 1.1](https://ocfl.io/1.1/spec/) and [identifier constraints in W3C PROV](https://www.w3.org/TR/prov-constraints/). The checker uses a local review format. Its numbering can start above one and each keeper can retain a different interval. It makes no claim of conformance or independent custody.

### What would change the recovery assessment?

The official [volca bass 1.02](https://www.korg.com/us/support/download/software/0/140/4365/) and [volca keys 1.03](https://www.korg.com/us/support/download/software/0/138/4366/) pages document audio updates. Neither download establishes an independent recovery method for an instrument that no longer accepts SYNC.

For each physical unit we still need a same-revision board identification, an authorized service inventory for both controllers, and evidence that configuration, calibration and user music were included or separately recoverable. Preserve two independent captures and their range descriptions. Check the proposed recovery on an appropriate spare using an approved service procedure, with the audio updater unavailable. Compare the restored data and saved music and check two cold starts. A successful virtual rehearsal leaves all these hardware questions open.
