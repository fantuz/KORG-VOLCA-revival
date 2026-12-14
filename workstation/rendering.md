# Multitrack export · Studio 1.0

Use **Mix & WAV** for two kinds of export. A quick mix renders through Studio's effects and master. A **DAW ZIP** gives you separate stereo files to mix elsewhere. The ZIP has two layouts, one file per instrument (six) or one per part (23). All files begin at the same point, including silent tracks.

## Export a set

1. Save your editable project. Stop playback, finish any recording and disconnect external clock following.
2. Enable Chain for an arrangement, or leave it off for the selected scene. Open **Mix & WAV**. Choose a DAW ZIP layout and the first and last bars, both inclusive.
3. Check the estimated audio size. **Save ZIP directly to disk** writes each block to the chosen file where supported. Allow extra space for the archive, session files and the extracted folder. A normal browser download keeps the ZIP until you save it.
4. Choose **Create DAW ZIP**. Progress advances by at most 64 steps of one file at a time. **Cancel export** stops after the current operation, discards a pending download and requests cancellation of a direct write. If a direct write fails, check the destination before retrying.
5. Extract the complete ZIP to one folder. Open `session.rpp` in REAPER or `session.mmp` in LMMS. In other software, import all WAVs on separate tracks at time zero with stretching disabled. Use the tempo and meter events in `sequence.mid` or `manifest.json` for the DAW ruler. Leave the DAW faders at unity and pans centered to hear the rendered balance.

The ZIP includes `sequence.mid`, a performance sequence with tempo and meter events, and `cues.csv` with source bar numbers, scene letters, seconds and sample positions. Playing MIDI instruments alongside the WAVs can double the music. The files use standard part names and relative paths. They omit the Studio title, artist, notes, device settings and editable project. The music itself remains personal.

## What you hear

- **Dry audio** retains part levels, panning, mutes, solos, timbre, tone locks and sequencing. It bypasses delay, drive, master gain and the master compressor. Summed files can therefore differ from the quick mix. Check the level in your DAW before listening.
- Stereo WAVs use 44,100 Hz, 16-bit PCM. Every file includes one second for the last release. The manifest gives each filename, zero-based source track indices, pre-conversion peak and count of clipped channel samples. If `clipped` is positive, lower the part levels or choose 23 separate files and render again.
- The range follows the arrangement from its beginning to calculate loop phases, conditions and linked Monotribe turns. Only attacks in the selection are rendered. Include an earlier bar if a held note or decay needs to carry into the first downbeat. Changing scenes cuts prior voices. Repeating the same scene keeps them playing.

Selected ranges start with the tempo and meter already in effect. The manifest's `timing` array lists changes at 96 PPQ in addition to seconds and sample positions. Its top-level `bpm` rounds the starting tempo for the fixed LMMS grid. A tempo change can occur between two clocks and inside a held note. Studio integrates the time on each side of the change before setting the note release.

The REAPER file uses [relative WAVE sources](https://fileformats.org/audio/music-project/rpp/items/) at position zero. The browser test checks that the REAPER and LMMS sessions name precisely the files inside the ZIP. It also writes square tempo points and time signatures using [this RPP format example](https://gist.github.com/X-Raym/58b566a4c57f72a44dfbfa06f01b1ac2). [REAPER 7.86 on Linux](hosts.md) loaded the 23-part example without relinking and reproduced the reference sum exactly. For 4/4 ranges you can also save [beat markers](beatgrid.md) beside the WAVs. For LMMS 1.2.2, [start it from the extracted directory](lmms.md). The [external render check](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49159434522) verified left and right bursts and a third burst in the final release tail.

## Compare a live take with the quick mix

On the first internal Play or Record, Studio lets the audio clock reach 400 ms in Balanced or 60 ms in [Live](latency.md) before scheduling the first beat. This happens once per new audio context and stays out of the take. An active transport and external MIDI clock are exempt. The quick mix also runs its compressor briefly in silence and discards those samples before writing the WAV. The selected audio duration stays unchanged.

The [timing probe](test_timing.cjs) records a six-note Bass phrase at 117 BPM, then measures its offline mix. Run `node workstation/test_timing.cjs studio.html --cold` to start directly on the first note or omit `--cold` for a silent lead-in bar. Compare the median startup offset separately from individual onset deviations. Check that both files have six attacks and no unmatched notes. A muted Edge test on Windows observed a median live offset around 35 ms and maximum residual under 0.3 ms after the startup change. These numbers describe that run only. A busy or suspended tab can still interrupt live playback.

## Length and memory

Quick renders retain the 120-second and 16,000-attack limits. The [multitrack renderer](stems.js) takes up to 256 bars. In 4/4 at 120 BPM, 64 bars plus the release tail take about 130 MiB for six instruments or 499 MiB for 23 parts. Each second adds 176,400 bytes per file.

The browser download path requires less than 496 MiB of estimated WAV data and caps the final archive at 512 MiB. Larger exports need direct saving. If it is unavailable, choose six groups or a shorter range. Keep a single export for uninterrupted tails across the entire set. Large ZIPs can exceed 4 GiB and need a ZIP64 reader and a filesystem that supports the file size.

The [audio graph](mix.js) schedules attacks in blocks of 64 positions. Each block renders through its releases. The next block adds the outstanding samples before quantization. The render origin follows the browser's 128-frame audio grid, and each attack is rounded from its absolute position in the selection to avoid cumulative drift. Direct saving streams PCM and checksums in order and retains only the current audio block, outstanding tails and ZIP directory data. A dense set can take time to render. The tool makes no real-time playback guarantee.

Run `node workstation/test_stems.cjs` from the repository root with Python 3.10+ available. The [tests](test_stems.cjs) use deterministic sample impulses and Python's ZIP and WAV readers to check timing, tails, clipping, private fields, cancellation and file integrity. Real audio and DAW compatibility require separate listening checks.
