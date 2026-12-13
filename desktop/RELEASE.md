**[Play Studio online](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.1.0-beta.1/workstation/README.md) · [Download and checksum guide](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.1.0-beta.1/workstation/distribution.md)**

Try **A/B loop → Pin reference** in *Night Transit*. Close the window, mute a part and return to **Alternate → Play loop**. Each pass keeps the same timing.

- [A/B loop and metronome](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.1.0-beta.1/workstation/rehearsal.md) · Repeat 1–64 steps across tempo and meter changes. The optional accented click has a separate monitor level and stays out of recordings and exports.
- [Set lists](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.1.0-beta.1/workstation/setlist.md) · Arrange up to 32 songs, filter by title or BPM, print bar cues and load the next song when ready. Save a separate set file before closing Studio. Artist and notes are excluded by default.
- [XY pad](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.1.0-beta.1/workstation/pad.md) · Play Bass, Keys and Monotribe with four scales or continuous glide. Start **Record set** first and enable **Include in mix & live take** to record the pad as audio.
- [Bass and Keys recovery](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.1.0-beta.1/recovery/evidence.md#check-blocks-before-file-assembly) · Synthetic tests detected reordered blocks even in matching backups. Physical recovery is unverified. No firmware or updater is included.

Existing project and MIDI files still work. Use **Sequence only** with external MIDI editors. Keep the exported WAVs if exact sample identity matters across performances.

**Practice material** · Save the [Evening set](https://fantuz.github.io/KORG-VOLCA-revival/Evening.set.json) and choose **Set lists → Open set**. Use the metronome with the changing time signatures in *Cloud Atlas*. Stop and load *Velvet Drive* to hear the two linked Monotribes.

### Choose a download

| System | Download |
| --- | --- |
| Any supported desktop browser | `1.1-beta.1-portable.zip` · extract and open studio.html |
| Windows x64 | `windows-x64.zip` or per-user `windows-x64-setup.exe` |
| macOS | `macos-arm64.dmg` for Apple Silicon, `macos-x64.dmg` for Intel |
| Linux amd64 | `linux-amd64.tar.gz` or `_amd64.deb` |

Match the filename suffix above and compare the download with **SHA256SUMS.txt**. GitHub's automatic source archives contain developer files.

**Preview signing status** · Windows and Linux packages are unsigned. Mac builds use ad hoc signatures and have no Apple notarization. Keep system protections enabled. Use the browser ZIP if your system blocks an app. Clean installation, removal, and physical MIDI checks remain open in [#13](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) and [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).
