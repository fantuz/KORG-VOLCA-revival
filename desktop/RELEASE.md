**[Play Studio online](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.1/workstation/README.md) · [Download and checksum guide](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.1/workstation/distribution.md)**

Open **Arrange** in *Night Transit*, select bar 2, enter 7/8 and press **Set change**. At tick 48 enter 100 BPM, press **Set change** again, then **Apply & play from bar 2**. This [illustrated guide](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.1/workstation/timing.md) covers the timing controls, loop phases and backward compatibility.

- **Tempo and meter** follow the arrangement through live playback, MIDI clock output, overdub, WAV and multitrack rendering. Follow MIDI clock lets the incoming clock set the pace.
- **MIDI** imports and exports changes inside a bar at 96 PPQ. Export Type 0 or 1 at 96, 480 or 960 PPQ. Choose **Sequence only** for DAWs. Keep the editable project or Project MIDI separately. MuseScore 3.2.3 timed out opening a full Project MIDI example.
- **Mix & WAV → DAW ZIP** includes six groups or 23 aligned dry stereo tracks, a matching MIDI sequence, REAPER session, scene cues and a manifest. LMMS uses a fixed 4/4 ruler with the timing in the rendered audio. Its session is omitted over 300 MiB per WAV.
- **[DAW tests](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.1/workstation/hosts.md)** compared 251 attacks, three time signatures and four timing points. [LMMS and Ardour checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49162888552) passed with 1× LMMS oversampling. REAPER has file checks and a test script. In-app verification is pending.
- **[Bass and Keys research](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.1/recovery/evidence.md#when-service-supplies-both-hex-and-binary)** checks missing data in matching HEX and binary exports. The tests used synthetic data only. Physical recovery is unverified. No firmware or updater is included.

### Choose a download

| System | Download |
| --- | --- |
| Any supported desktop browser | `1.0-rc.1-portable.zip` · extract and open studio.html |
| Windows x64 | `windows-x64.zip` or per-user `windows-x64-setup.exe` |
| macOS | `macos-arm64.dmg` for Apple Silicon, `macos-x64.dmg` for Intel |
| Linux amd64 | `linux-amd64.tar.gz` or `_amd64.deb` |

Match the filename suffix above and compare the download with **SHA256SUMS.txt**. GitHub's automatic source archives contain developer files.

**Preview signing status** · Windows and Linux packages are unsigned. Mac builds use ad hoc signatures and have no Apple notarization. Keep system protections enabled. Use the browser ZIP if your system blocks an app. Clean installation, removal, and physical MIDI checks remain open in [#13](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) and [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).
