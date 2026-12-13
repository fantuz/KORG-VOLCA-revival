**[Play Studio online](https://fantuz.github.io/KORG-VOLCA-revival/) · [Handbook](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v0.9.0/workstation/README.md) · [Download and checksum guide](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v0.9.0/workstation/distribution.md)**

Start with **Play** for *Night Transit*, or open a project, library or MIDI file. All six instrument groups work offline. Instruments can stay disconnected.

- **Mix & WAV → DAW ZIP** exports six instruments or 23 parts as dry stereo WAVs with matching MIDI, scene cues and LMMS and REAPER sessions. Extract everything together. For LMMS launch from the extracted folder. REAPER session references were checked, but REAPER itself was not run.
- **MIDI → DAW export settings** offers separate or merged MIDI tracks, 96, 480 or 960 PPQ and inclusive bar ranges. Keep Project MIDI for Studio. Use Sequence only for other editors. [Measured results](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v0.9.0/workstation/midi.md#measured-interchange-results) include missing markers, a discarded snapshot and a MuseScore 3.2.3 timeout.
- **Test MIDI loopback** reports missing notes, timing and gate errors. Try the local software path first. The optional virtual cable test sends real notes. Keep instruments disconnected.
- **Rhythm** spreads and rotates drum hits with a preview and single-step undo.
- **Recovery research** compares independent partial exports without creating a combined image. No device firmware or updater is included.

The [hardware-free test run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49159434522) used JACK, LMMS, Midish and MuseScore. Studio plays one tempo in 4/4. Keep private project files and recordings separate from the session ZIP.

### Choose a download

| System | Download |
| --- | --- |
| Any supported desktop browser | `0.9-portable.zip` · extract and open studio.html |
| Windows x64 | `windows-x64.zip` or per-user `windows-x64-setup.exe` |
| macOS | `macos-arm64.dmg` for Apple Silicon, `macos-x64.dmg` for Intel |
| Linux amd64 | `linux-amd64.tar.gz` or `_amd64.deb` |

Match the filename suffix above and compare the download with **SHA256SUMS.txt**. GitHub's automatic source archives contain developer files.

**Preview signing status** · Windows and Linux packages are unsigned. Mac builds use ad hoc signatures and have no Apple notarization. Keep system protections enabled. Use the browser ZIP if your system blocks an app. Clean installation, removal, and physical MIDI checks remain open in [#13](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) and [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).
