**[Play Studio online](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.2/workstation/README.md) · [Download and checksum guide](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.2/workstation/distribution.md)**

Try **Arrange → Start on a step** in *Night Transit*. Select a column in the six instrument rows and choose **Apply & play**. To enter a tempo by ear, tap **Tap BPM** on at least three quarter notes, then **Set change** and apply. See the [illustrated guide](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.2/workstation/timing.md).

- **[What returned from earlier Pages builds](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.2/workstation/history.md)** · Compare source timing with Studio's fitted MIDI preview and check offline file channels, drum notes and controllers. The audit covers ten deployments.
- **[Beatgrid Studio](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.2/workstation/beatgrid.md)** · Save **Beatgrid JSON · 4/4** alongside a matching WAV. For mixed meters, use MIDI.
- **MIDI** imports and exports changes inside a bar at 96 PPQ. Export Type 0 or 1 at 96, 480 or 960 PPQ. Choose **Sequence only** for DAWs. Keep the editable project or Project MIDI separately. MuseScore 3.2.3 timed out opening a full Project MIDI example.
- **Mix & WAV → DAW ZIP** includes six groups or 23 aligned dry stereo tracks, a matching MIDI sequence, REAPER session, scene cues and a manifest. LMMS uses a fixed 4/4 ruler with the timing in the rendered audio. Its session is omitted over 300 MiB per WAV.
- **[DAW results](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.2/workstation/hosts.md)** · REAPER 7.86 on Linux opened all 23 stereo sources without relinking. All four timing points and three markers matched. Its render reproduced all 251,370 stereo frames exactly. [LMMS at 1× and Ardour's audio reader](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49166484731) also passed.
- **[Bass and Keys research](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v1.0.0-rc.2/recovery/evidence.md#check-where-the-bytes-came-from)** · Synthetic checks detected cached ranges and reused sessions despite matching files. Physical recovery is unverified. No firmware or updater is included.

### Choose a download

| System | Download |
| --- | --- |
| Any supported desktop browser | `1.0-rc.2-portable.zip` · extract and open studio.html |
| Windows x64 | `windows-x64.zip` or per-user `windows-x64-setup.exe` |
| macOS | `macos-arm64.dmg` for Apple Silicon, `macos-x64.dmg` for Intel |
| Linux amd64 | `linux-amd64.tar.gz` or `_amd64.deb` |

Match the filename suffix above and compare the download with **SHA256SUMS.txt**. GitHub's automatic source archives contain developer files.

**Preview signing status** · Windows and Linux packages are unsigned. Mac builds use ad hoc signatures and have no Apple notarization. Keep system protections enabled. Use the browser ZIP if your system blocks an app. Clean installation, removal, and physical MIDI checks remain open in [#13](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) and [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).
