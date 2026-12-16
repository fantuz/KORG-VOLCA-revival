# Rehearse MIDI controls and inspect your backups

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Desktop previews](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.4.0-beta.1)**

### Stable web edition

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.4.0/Volca-Revival-Studio-2.4-portable.zip) | Extract and open **studio.html** |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.4.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.4.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### Try Studio 2.4

| Feature | Start here |
| --- | --- |
| [Bass and Keys mapping](../workstation/automation.md) | Import the [controller study](https://fantuz.github.io/KORG-VOLCA-revival/Controller-study.mid). Under **MIDI → Automation → Map & audition**, try previewing channel 1 CC74 as Keys CC44. Check the destination and channel. |
| [Audition a range](../workstation/automation.md#map-and-audition-one-lane) | Enter ticks 0 to 96 and choose **Listen locally**. A reference tone follows the values over the first beat. One-time MIDI output requires a separate arm. Preview choices leave the saved curve and exports unchanged. |
| [Repeats by order](../workstation/timing_compare.md) | Open the [eight-pair Intel Mac study](https://fantuz.github.io/KORG-VOLCA-revival/Studio-2.3-order.json) under **MIDI → Timing → Compare saved timing**. Compare workloads, check incomplete takes and export the groups as CSV. |
| [Inspect a backup](../recovery/inspection.md) | Choose **Librarian → Backups → Inspect file**. Check virtual and observed positions separately. Save a counts report or compare it with the independent reader. |
| [Kick and Beats comparisons](../recovery/record_compare.md) | In **Inventory → My notes**, compare a recorded slot with Live or a separate records file. Pick a step lane and navigate known differences and missing evidence separately. |

### Keep your music

[Back up the project](../recovery/librarian.md) before upgrading. Keep [encrypted files](../recovery/protected.md) and passphrases separately. [Change a passphrase on a copy](../recovery/migration.md). [Local checkpoints](../recovery/crash.md) remain unencrypted. [Preview changes](../recovery/restore_previews.md) before applying a restore.

A receiver may retain the last controller value. Verify the channel and control before arming a send. Timing measures internal recordings. See [Intel Mac checks](../workstation/intel.md) and [trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).

[Coverage](../recovery/coverage_map.md) · [Bass and Keys](../recovery/bass_keys_records.md) · [FM timelines](../recovery/fm_takes.md) · [Verify FM links](../recovery/fm_slots.md) · [Kick, Beats and Monotribes](../recovery/instrument_records.md) · [Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

The offline ZIP includes Studio and four companion tools. Open **studio.html** after extraction. [Installation and rollback](../workstation/distribution.md#browser-support-and-upgrades) · [Virtual recovery limits](../recovery/rollback_evidence.md)

No firmware or hardware updater is included. Physical recovery remains unverified.
