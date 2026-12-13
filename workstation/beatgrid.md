# Check a Studio WAV in Beatgrid Studio

Use **Beatgrid JSON · 4/4** to check a rendered set against a click. The file contains beat positions and tempo labels. It omits project titles, artist, notes, device settings, MIDI and audio. The timing itself is part of your arrangement.

1. Open **Mix & WAV**. Choose the audio source and the first and last bars. Both endpoints count.
2. Save the WAV or DAW ZIP. Choose **Beatgrid JSON · 4/4** with the same settings before changing the project. For a ZIP, extract one of the dry stereo WAVs. The JSON downloads separately.
3. In [Beatgrid Studio](https://fantuz.github.io/rekordbox-beatgrid-reconstruction/) choose **＋ Audio** and open the WAV first. Then choose **Import JSON** and select the companion file.
4. Choose **Detected beats** to hear Studio's markers, or **Fitted grid** to see the accompanying tempo labels. These names come from the reader. Studio calculated both sets from the score. Listen for the accented first beat, especially where tempo changes.

**Which bars work?** The [published reader](https://github.com/fantuz/rekordbox-beatgrid-reconstruction/blob/550a9bcb10f8db4311d695fbf316f69022550d5f/index.html#L610-L639) uses four beat positions per measure. Select an uninterrupted group of 4/4 bars. A different meter elsewhere in the chain is fine. If the selection includes another meter, Studio identifies the first affected bar. Use [Sequence only](midi.md) for the complete meter and tempo map.

## Timing details

- Beat one of the first selected bar is at zero. Each timestamp integrates all preceding tempo changes within the selection, including changes between beats. The tempo already in effect at the start is carried in.
- The `beats` list contains seconds and one-based positions within each bar. The `grid.beats` list contains absolute microseconds in `us`, beat position in `bar` and tempo at the beat in hundredths of a BPM in `bpm`. A change between two beats affects the next timestamp. Its exact location is available in MIDI.
- File duration includes two seconds of release for quick WAVs or one for dry stems. No extra beats appear in the tail. The grid describes the rendered score. Live takes can have different timing and a startup offset.

## Verified exchange

On 13 December 2026, a muted Edge 159 session loaded the public Beatgrid Studio reader and went offline before opening a generated 5.7-second WAV and JSON. Studio exported bars 2–3 between 3/4 and 7/8 sections. The 4/4 selection inherited 100 BPM, changed to 150 halfway through its first quarter, then changed to 120 at the next downbeat. Beatgrid Studio showed eight beats and two downbeats. Its fitted-grid export preserved all eight timestamps, beat positions and tempo values.

Run `node --test workstation/test_beatgrid.cjs` for the offline tests. Set `STUDIO_BEATGRID_LIVE=1` to add the public reader check with Playwright and Edge installed. The optional check uses only generated audio. It does not request MIDI access.
