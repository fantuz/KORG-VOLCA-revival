# Open a Studio stem session in LMMS

1. Extract the entire ZIP into a new folder. Keep `session.mmp` beside its numbered WAVs.
2. Start LMMS **from that folder**. For example, open a terminal there and run `lmms session.mmp` if LMMS is on your path. In Windows PowerShell, you can also use `& "C:\Program Files\LMMS\lmms.exe" session.mmp` if installed there.
3. In the Song Editor, solo Bass and Keys in turn. Check their attacks against the bar grid and listen through the last release. For a long arrangement, try a short range or groups first. LMMS loads the samples into memory.

**Missing or wrong audio?** LMMS 1.2.2 [searches its user and factory sample folders first](https://github.com/LMMS/lmms/blob/v1.2.2/src/core/SampleBuffer.cpp#L1469-L1487). It then passes the relative name to the [file loader](https://github.com/LMMS/lmms/blob/v1.2.2/src/core/SampleBuffer.cpp#L194-L224), so the process working directory matters. Double-clicking the project can start LMMS elsewhere. If another library contains an identically named WAV, select the extracted WAV explicitly for that clip. As a fallback, import the WAVs as separate sample tracks at time zero at the BPM in `manifest.json`.

## What travels with the song

Each part or group gets one dry, stereo sample track starting at zero, including the one-second release tail. In a range export the first selected bar starts the song. Use `cues.csv` for the original bar numbers. The master effects and editable Studio patterns stay in Studio. Keep the original Studio project for edits. Playing `sequence.mid` alongside the samples can double the notes.

The [generator](lmms.js) writes uncompressed XML using the [LMMS 1.2.2 song structure](https://github.com/LMMS/lmms/blob/v1.2.2/src/core/DataFile.cpp#L70-L88). The version field targets that reader. Track titles come from Studio's fixed WAV filenames. The project omits absolute paths, artist, notes, project title and embedded audio. Saving a new copy in LMMS may change its paths.

The generator applies LMMS 1.2.2's [300 MiB limit per sample](https://github.com/LMMS/lmms/blob/v1.2.2/src/core/SampleBuffer.cpp#L175-L219). At 40 BPM, 256 bars of 4/4 fit, but wider bars can cross the limit. Studio warns before export and omits `session.mmp` in that case. Shorten the range to keep LMMS support. Loading every part together can still exhaust memory.

LMMS receives the rendered timing in the audio. The project uses a fixed 4/4 ruler with the rounded initial BPM. Use the [comparison session](hosts.md) to check the actual audio and choose `sequence.mid` for a separate MIDI tempo map.

LMMS uses [192 ticks per 4/4 bar](https://github.com/LMMS/lmms/blob/v1.2.2/include/MidiTime.h#L36). Each [sample clip](https://github.com/LMMS/lmms/blob/v1.2.2/src/tracks/SampleTrack.cpp#L245-L287) spans `ceil(frames × bpm × 48 / (60 × rate))` ticks. Rounding up preserves the tail because [playback ends at the shorter of clip and file](https://github.com/LMMS/lmms/blob/v1.2.2/src/tracks/SampleTrack.cpp#L630-L649). A normal LMMS export can include [an extra bar of silence](https://github.com/LMMS/lmms/blob/v1.2.2/src/core/Song.cpp#L487-L504).

## Check a real LMMS render

Run from the repository root on Linux with Node, LMMS 1.2.2 and `xvfb-run`. Use a fresh fixture directory. With a graphical desktop you can omit `xvfb-run -a`.

```sh
node --test workstation/test_lmms.cjs
node workstation/test_lmms.cjs --fixture build/lmms
(cd build/lmms && xvfb-run -a lmms --render session.mmp -o rendered.wav -f wav -s 44100)
node workstation/test_lmms.cjs --verify build/lmms/rendered.wav
```

The fixture uses two synthetic WAVs, one bar at 120 BPM and a one-second tail. The verifier checks for three distinct 200 ms bursts at 0.25 s (left), 1.25 s (right) and 2.65 s (left, in the tail). It accepts up to 80 ms of onset error, 20 ms of duration error and 20% peak deviation from 0.25, 0.25 and 0.125 respectively. This catches missing media, swapped channels, gross timing errors and truncation. Only the render command exercises LMMS. The Node tests alone check the generator and verifier.
