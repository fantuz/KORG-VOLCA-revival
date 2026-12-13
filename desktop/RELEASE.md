**[Play Studio online](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v0.8.0/workstation/README.md) · [Download and checksum guide](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v0.8.0/workstation/distribution.md)**

Start with **Play** for *Night Transit*, or open a project, library or MIDI file. All six instrument groups work offline. Instruments can stay disconnected.

- **Import MIDI** previews a source range of up to 256 bars. Repeats reuse scenes. The preview reports omissions and the next bar when eight distinct scenes fill the project. Studio uses one tempo and a 16-step grid.
- **Live MIDI** adds channel assignment, tone controls during Overdub, scene changes via Program Change 0–7, activity counters and Panic. Access is off by default. Physical interface timing is unverified.
- **Full library** preserves all 23 parts and eight scenes. Project MIDI and library snapshots include private notes. Use Sequence only for sharing playable events without an embedded project.
- **Recovery research** adds a read-only check for gaps in service HEX files. There is no device firmware or hardware flashing tool in these downloads.

### Choose a download

| System | Download |
| --- | --- |
| Any supported desktop browser | `0.8-portable.zip` · extract and open studio.html |
| Windows x64 | `windows-x64.zip` or per-user `windows-x64-setup.exe` |
| macOS | `macos-arm64.dmg` for Apple Silicon, `macos-x64.dmg` for Intel |
| Linux amd64 | `linux-amd64.tar.gz` or `_amd64.deb` |

Match the filename suffix above and compare the download with **SHA256SUMS.txt**. GitHub's automatic source archives contain developer files.

**Preview signing status** · Windows and Linux packages are unsigned. Mac builds use ad hoc signatures and have no Apple notarization. Keep system protections enabled. Use the browser ZIP if your system blocks an app. Clean installation, removal, and physical MIDI checks remain open in [#13](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) and [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).
