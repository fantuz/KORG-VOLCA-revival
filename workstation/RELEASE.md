# Import MIDI controller tracks and compare performances

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Desktop previews](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.3.0-beta.1)**

### Stable web edition

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.3.0/Volca-Revival-Studio-2.3-portable.zip) | Extract and open **studio.html** |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.3.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.3.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### Try Studio 2.3

| Feature | Start here |
| --- | --- |
| [DAW controller import](../workstation/automation.md) | Open a destination song. Use **MIDI → Automation → Import MIDI CCs**. Choose tracks, remap channels and inspect conflicts. Merge or replace individual lanes and undo the import in one step. [Download the two-lane study](https://fantuz.github.io/KORG-VOLCA-revival/Controller-study.mid). |
| [Saved timing comparison](../workstation/timing_compare.md) | In **MIDI → Timing**, compare two recordings and export a CSV. Try the [2.1](https://fantuz.github.io/KORG-VOLCA-revival/Studio-2.1-timing.json) and [2.2](https://fantuz.github.io/KORG-VOLCA-revival/Studio-2.2-timing.json) examples. One missed attacks. The other captured an attack 80.59 ms late. |
| [Change a passphrase](../recovery/migration.md) | Use **Librarian → Backups** to create a separately encrypted copy, verify the downloaded file and retain the original. An independent Python reader can compare both files offline. |
| [Bass and Keys comparison](../recovery/record_compare.md) | In **Inventory**, compare recorded steps, settings and sources against Live, another slot or a separate private records file. Unknown values stay visible. |

### Keep your music

[Save a backup](../recovery/librarian.md) before upgrading. Keep your [encrypted file](../recovery/protected.md) and passphrase separately. Older copies still accept their old passphrases. [Local checkpoints](../recovery/crash.md) stay unencrypted. [Review changes before restoring](../recovery/restore_previews.md).

The import reads standard MIDI controller messages. Export plug-in automation as MIDI CCs first and review the receiving instrument's mapping before arming any output. The timing tests measure internal recordings. See [Intel Mac timing](../workstation/intel.md) and [trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118).

[Coverage](../recovery/coverage_map.md) · [Bass and Keys records](../recovery/bass_keys_records.md) · [FM timelines](../recovery/fm_takes.md) · [Verify FM links](../recovery/fm_slots.md) · [Kick, Beats and Monotribes](../recovery/instrument_records.md) · [Keys motion](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

The offline ZIP includes Studio and four companion tools. Open **studio.html** after extraction. [Installation and rollback](../workstation/distribution.md#browser-support-and-upgrades) · [Virtual recovery limits](../recovery/rollback_evidence.md)

No firmware or hardware updater is included. Physical recovery remains unverified.
