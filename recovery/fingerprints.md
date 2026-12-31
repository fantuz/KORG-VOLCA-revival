# Checking public firmware fingerprints

Source review updated 31 December 2026. [Register](fingerprints.json) · [Full package catalog](catalog.json) · [Corrections and new evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/80)

The manufacturer pages below establish reported versions and release dates. The catalog contains our locally measured SHA-256 values. A second parser of the same WAV can confirm how we decoded it. A separately published digest answers a different question about file identity. Neither reveals what is installed on any one board.

## Stock transfer review

| Official release | Date listed by KORG | Exact member | Separate published SHA-256 |
| --- | --- | --- | --- |
| [Bass 1.02](https://www.korg.com/us/support/download/software/0/140/4365/) | 10 September 2019 | `volcabass_sys_0102.wav` | Unresolved. The [Bass developer](https://github.com/mpasserini/volca-bass-custom-firmware) names 1.02 as the base for changes. The [component comparison](research.md) covers only the last 8 KiB of the decoded image. |
| [Keys 1.03](https://www.korg.com/us/support/download/software/0/138/4366/) | 10 September 2019 | `volcakeys_sys_0103.wav` | Unresolved. [The community thread](https://www.reddit.com/r/volcas/comments/1xnlb6a/keys_firmware_discussion/) and [Web MIDI editor](https://github.com/rolodato/volca-keys-editor) provide context, with no matching digest found. |
| [Kick 1.05](https://www.korg.com/us/support/download/software/0/726/3497/) | 10 September 2019 | `volca_kick_sys_0105.wav` | Unresolved. [KORG's SDK](https://github.com/korginc/volcasample) covers sample and sequence encoding. [Our stereo cross-check](kick_reader.md) compared both readers on one local input. |
| [Beats 1.04](https://www.korg.com/us/support/download/software/0/141/1474/) | 3 October 2019 | `volcabeats_sys_0104.wav` | The full 64-digit value in the [pinned BEATROOTS README](https://github.com/pauloricca/beatroots/blob/78847a3a15f2d6d281e884aaea1b1c5f92fc3fcb/README.md#expected-sha-256-values) matches. Its second digest describes a modified file. |
| [Original FM 1.07, stage 1](https://www.korg.com/us/support/download/software/0/558/3012/) | 10 September 2019 | `volca_fm_sys_1_0107.wav` | Unresolved. [Japanese release notes](https://www.korg.com/jp/support/download/software/0/558/3011/) corroborate the package identity by name and version. |
| [Original FM 1.07, stage 2](https://www.korg.com/us/support/download/software/0/558/3012/) | 10 September 2019 | `volca_fm_sys_2_0107.wav` | Unresolved. [Two readers](fm_reader.md) agree on both stages but share the same inputs. |
| [NuBass 1.07](https://www.korg.com/us/support/download/software/0/820/4364/) | 12 July 2021 | `volca_nubass_updater_0107/volca_nubass_sys_0107.wav` | The [published input digest](https://github.com/cboshuizen/volca-nubass-mod/blob/aa86c52c75f5ef0655dde3b1127d6d0b84616bc3/nubass_mod/patches_1_15.json#L3) matches the full WAV. The [input check](https://github.com/cboshuizen/volca-nubass-mod/blob/aa86c52c75f5ef0655dde3b1127d6d0b84616bc3/nubass_mod/build.py#L32-L51) runs before decoding. |

The search covered release pages, exact filenames, full digests, public author repositories, issues and indexed community discussions. No separately published matching stock digest surfaced for Bass, Keys, Kick or either original FM stage. Absence in a search does not imply a defect in the archive or prove that a digest was never posted. The [developer's Drum correction under an existing version number](https://www.reddit.com/r/volcas/comments/1w9m298/hj_firmware_v121_bug_fix/) is a reason to retain the actual digest and observation date.

## Reproduce a comparison without vendor files

From the repository root, use Python 3.10 or later. The first command compares the saved observations with catalog values. The second checks a single digest copied from the cited public source. Neither command uses the network, downloads files or opens a path supplied as an argument.

```console
python -m recovery.fingerprints report
python -m recovery.fingerprints compare beats 1.04 payload volcabeats_sys_0104.wav 20b965026f95ca8781254489bd5e9de1c41385862c8ffd58bed3bedb9b716e44
python -m unittest recovery.test_fingerprints
```

The single comparison accepts any cataloged model and exact version. Use `package` for the named ZIP or DMG and `payload` for a named member. Preserve case and subdirectories. On original FM, keep the first and second WAVs distinct. Do not compare a digest of decoded pages, an experimental build or an instrument readback with a transfer digest.

- Exit 0 on a single comparison means the supplied value matches that local catalog entry. It says nothing about the source of the supplied value.
- Exit 1 means a different known artifact in the same package was named or the digest conflicts. Preserve both observations and investigate file identity before changing anything.
- Exit 2 means malformed data, ambiguous identity or a missing catalog record.
- The register can pass with **unresolved** rows. A published mismatch raises a conflict even when another source matches. Preserve a conflicting observation in the issue for investigation. Do not replace a trusted catalog value to clear a failed check.

## Keep the review current

The [public workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml) tests the register offline. A separate maintainer-side monitor checks public sources every two weeks while active on its host. Cloning this repository does not schedule the monitor.

For new evidence, follow the [source review process](research.md#refresh-the-external-evidence). Check later corrections on the primary thread, whether two posts cite the same source and whether the digest covers stock software. Record the model, exact version, date, artifact layer, full member name, link to a specific revision and complete SHA-256. Preserve separate regional releases. Never paste binaries, instrument identifiers, contact details or private recordings into an issue. A new public post requires review before the register changes.
