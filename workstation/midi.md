# MIDI exchange · Studio 0.8

Keep the original MIDI file and a separate Studio project. A MIDI file can carry more parts, voices, timing changes and automation than one Studio project can play.

## Choose a range

**Project MIDI** includes all scenes, unused and muted material, settings, artist and private notes. Opening a valid embedded copy restores the full project. **Sequence only** exports the audible arrangement and its title without that copy. Both are [Standard MIDI Files](https://midi.org/standard-midi-files) with a conductor track, 23 part tracks and 96 ticks per quarter note.

For a conventional file, count from source bar 1 and choose up to 256 bars. Each distinct converted bar uses one scene. Repeated bars reuse the same letter, including silent bars. For example, twelve bars alternating two patterns fit as `ABABABABABAB`. Conversion stops **before** a ninth distinct bar. Save the sketch and start the next selection at the reported continuation bar.

Read the report before replacing a draft. **Source notes** counts attacks in the requested range. **Imported notes** counts attacks placed in the accepted bars. The difference includes collisions, unsupported pitches and the unconverted tail. **Quantized notes** counts retained attacks whose timing or modeled gate changed. **Ignored controls** counts selected CC events skipped or combined. These counts cannot measure changes in timbre or the effects of a different meter.

## What changes

| Source | Conversion |
| --- | --- |
| Meter and tempo | Source meter changes start new bars, including after a partial measure. Each bar scales to 16 steps in 4/4. Studio plays the initial tempo of the selection, rounded to 40–240 BPM. Project notes retain a bounded source map with absolute MIDI ticks. Duration can change. |
| Notes | A held note from before the range has no new attack. Gates use the matching release on the same track, channel and pitch, in attack order. Missing releases default to one step. |
| Conventional melody | Mono channels 1–3 use Bass. Other melodic channels and simultaneous chords use Keys. The largest supported chord shape wins, preferring the lowest root. Additional pitches use otherwise free Bass lanes with different gates and timbre. |
| Drums and short loops | Channel 10 uses Beats pitches and common GM alternatives. Even pairs and triplets can become Kick rolls or Beats stutters. Studio Monotribe parts fold into eight positions. Dense collisions can lose attacks. |
| Automation | The last earlier values initialize the mixer. Tone controls are sampled per step, including at delayed Keys attacks. Mixer changes after the start, sustain pedal, pitch bend, program changes and SysEx have no playback equivalent here. |

Studio tracks use [the channel map](README.md#midi-files-and-live-midi). CC 7, 10 and 94 represent level, pan and send. CC 74, 71 and 75 represent cutoff, color and decay. Shared Beats channel 10 instead uses separate automation per part in row order. Cutoff uses CC 20–29, color 102–111 and decay 112–119 followed by 85 and 86. These are project choices based on the [MIDI controller list](https://midi.org/midi-1-0-control-change-messages). Check the receiving device before enabling live CC output.

## Reproducibility

The 0.7 project text event and whole-file CRC32 remain supported. Reversible running-status compression and note-on with zero velocity in place of a zero-velocity release can also match after normalization. Other rewrites fall back to visible MIDI events. A checksum establishes no authorship. Running status starts afresh after meta and SysEx events.

The reader accepts formats 0 and 1 with quarter-note timing. Limits are 16 MiB, 256 tracks, one million events, 65,536 timing entries, 524,288 selected attacks plus CC events and 1 MiB of project text. Choose a smaller range for very dense passages.

Run `node workstation/test_midi.cjs` from the repository root. The [tests](test_midi.cjs) include independent hand-built files, a 300-bar piece, changing meter, controller changes before a seek, altered metadata and malformed input. Physical devices and third-party DAWs remain unverified.
