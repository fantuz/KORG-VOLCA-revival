# Play more instruments with live MIDI

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Live setup](../workstation/live.md) · [Handbook](../workstation/README.md)**

Open *Night Transit*, choose **MIDI → Output → Send to → Volca FM2**, and look at the first 16 steps. You can see which notes would leave Studio before connecting a device. **Files** opens the usual MIDI export tools.

### Stable web edition

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.4.0/Volca-Revival-Studio-1.4-portable.zip) | Extract and open **studio.html** |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.4.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.4.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

### New in 1.4

- [Seven output profiles](../workstation/devices.md) cover an external instrument, FM, FM2, Sample, two Sample2 modes and Drum split mode. Use one input and one output at a time.
- [Keyboard and Bridge input](../workstation/live.md) adds touch curves, transpose, sustain, pitch bend and one learnable knob. OpenTheremin Bridge can play a continuous Studio voice using channel 2 CC18 and CC7.
- [Live timing](../workstation/latency.md) shortens the scheduling lead from 35 to 12 ms. Balanced stays the default. Timing shows late steps and MIDI event delivery. Shorter scheduling lead alone cannot establish physical latency.
- The editor batches fast knob sweeps, checks selected ports before switching and disarms on a lost device. Routes stay out of exported music.

Use current desktop Chrome or Edge over HTTPS for live MIDI. Physical timing and receiver behavior remain [unverified](https://github.com/fantuz/KORG-VOLCA-revival/issues/11). Hardware profiles route notes to external instruments. The ZIP contains no hardware sounds or firmware.

[Desktop previews](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v1.4.0-beta.1) · [Eight open-source comparisons](../workstation/comparison.md) · [Upgrading and rollback](../workstation/distribution.md#browser-support-and-upgrades)
