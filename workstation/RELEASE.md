# Map your controller, split outputs and compare timing

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](../workstation/README.md) · [Desktop previews](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v1.5.0-beta.1)**

Open [Evening set](https://fantuz.github.io/KORG-VOLCA-revival/#evening) and try a [three-instrument setup](../workstation/preflight.md). **MIDI → Check set** shows what each song would send before you connect a device.

### Stable web edition

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.5.0/Volca-Revival-Studio-1.5-portable.zip) | Extract and open **studio.html** |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.5.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.5.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### New in 1.5

- [Controller maps](../workstation/maps.md) let you learn three tone controls, use pickup or relative encoders and reuse named maps on this device.
- [Multiple outputs](../workstation/preflight.md) let you send different parts to different instruments and check for clock or channel conflicts. Routing stays out of shared songs.
- [Compare timing](../workstation/benchmark.md) runs a silent phrase in Balanced and Live modes and saves the measurements as JSON. Try it on the same computer as the desktop preview. See the [comparison results](https://github.com/fantuz/KORG-VOLCA-revival/issues/54).
- [Live timing](../workstation/latency.md) prepares more music ahead after a slow timer wake. Balanced remains the default. Firefox recordings now keep the gaps between notes.

Use current desktop Chrome or Edge over HTTPS for Web MIDI. The timing check measures scheduling and software recording. [Physical MIDI and audible latency](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) still need hardware measurements.

[Upgrading and rollback](../workstation/distribution.md#browser-support-and-upgrades)
