# The first stable web release

**[Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Try Evening set](https://fantuz.github.io/KORG-VOLCA-revival/#evening) · [Handbook](../workstation/README.md)**

Choose **Load** beside *Cloud Atlas* and press **Play**. Follow the changes from 3/4 to 7/8 to 4/4, slow a passage down with **A/B loop**, then save your own version with **Ctrl+S** or **Cmd+S**.

### Take Studio offline

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.3.0/Volca-Revival-Studio-1.3-portable.zip) | Extract and open **studio.html** |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v1.3.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.3.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

The ZIP includes the same player and editor as the 1.3 Pages build, the illustrated guides and the built-in three-song set. It runs locally in a desktop browser without an installer or instrument.

### What changed since 1.2

- Studio pauses autosave if it cannot read a draft, detects a change from another tab or loses storage access. Save your edits, download the stored draft if offered and choose which copy to use.
- Studio requests a close warning when a project cannot autosave, a set has changed or a take still needs saving. Check your downloads before closing the tab.
- The editor explains missing Web Audio capabilities. Project and MIDI files remain usable without audio. See the [browser checks and upgrade instructions](../workstation/distribution.md).

### Release scope

Stable covers web editing, rehearsal, set lists, playback, recording and file exchange in supported desktop browsers. Keep original WAVs when exact samples matter. Live hardware MIDI and physical recovery remain unverified. [Desktop builds](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v1.3.0-beta.1) remain separate previews.

The [Bass and Keys study](../recovery/evidence.md#corroborate-repeated-regions) compares repeated regions against a third synthetic capture. Studio contains no firmware or updater.
