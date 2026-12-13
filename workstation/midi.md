# MIDI exchange · Studio 0.9

Keep the original MIDI file and a separate Studio project. A MIDI file can carry more parts, voices, timing changes and automation than one Studio project can play.

## Choose an export

**Project MIDI** keeps the 0.8 layout. A Type 1 [Standard MIDI File](https://midi.org/standard-midi-files) carries a conductor track, 23 part tracks and 96 pulses per quarter note (PPQ). The playable sequence covers the chain or the selected scene. The embedded copy restores the whole project, including unused and muted material, settings, artist and private notes.

**Sequence only** exports the playable arrangement and its title without a project snapshot. Choose Type 1 for separate tracks or Type 0 for a single track with all the channel assignments. In a merged track, releases precede controller changes and attacks at the same tick. Choose 96, 480 or 960 PPQ to match your DAW. Higher resolutions multiply every tick by five or ten and preserve timing.

Select the same first and last bar as the WAV render for matching start points. Bar numbers start at one and include both endpoints. Repeated scenes keep the phase of short loops. The selection starts at tick zero with current controller values, skips notes held across the start and cuts gates at the end. MIDI carries neither effect tails nor the browser's sounds.

## Choose an import range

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

## Check a DAW round trip

From the repository root, generate four synthetic files with Python and Node.js. The [Python reader](daw.py) uses only the standard library. The [fixture generator](daw_fixtures.py) builds the changing-meter pair independently and calls Studio for the Night Transit pair.

```console
python -m workstation.daw fixtures build/daw
python -m workstation.daw compare build/daw/meter-type1.mid build/daw/meter-type0.mid
```

1. Start an empty DAW session. Import `meter-type1.mid` with its tempo and meter maps. Disable quantization. Export all twelve measures, including trailing rests, to a new `build/daw/returned.mid`.
2. Compare the files. Replace the application and version labels below. Repeat with `night-project.mid` to check snapshot retention or `night-sequence.mid` for a sequence without private data.

```console
python -m workstation.daw compare build/daw/meter-type1.mid build/daw/returned.mid --daw "Application" --version "Version"
```

The JSON report uses a common integer PPQ. It compares channel and pitch counts, note timing, gates, velocities, controller values, tempo, meter, markers, other channel messages and total length. Events on the same channel and pitch or CC are paired in time order when the counts agree. If counts differ, matching events cancel first and unmatched entries appear as removed or added. Missing or moved markers, tempo and meter events also appear as removals and additions. Marker and snapshot contents stay out of the report.

Exit 0 means the checked events and snapshot agree, 1 indicates differences or unresolved releases, and 2 indicates an input or processing error. `events_match` can stay true when a DAW strips the snapshot. The raw CRC check is stricter than Studio's normalization. Track layout, names, release velocity, playback sound and a DAW's internal settings are outside this comparison.

**Software checks.** The two meter fixtures matched at 480 and 960 PPQ across 96 attacks, 12 overlapping same-pitch pairs, 24 controls and 12 markers. They include 4/4, 3/4, 5/8, a within-bar tempo change and off-grid notes. Studio's conversion retained 64 attacks in bars 1–8 and the remaining 32 in a second selection. The independent reader matched Night Transit across both formats at all three resolutions.

## Measured interchange results

**Use Sequence only for external editors.** Keep a native project or Project MIDI alongside it. The [Ubuntu 24.04 run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49159434522) used generated music in [Midish](https://midish.org/manual.html), a MIDI sequencer, and [MuseScore](https://handbook.musescore.org/appendix/command-line-usage), a notation editor. The table reports the number of attacks after import and re-export. Counts alone do not establish equivalent playback.

| Synthetic input | Source | Midish 1.0.4 | MuseScore 3.2.3 |
| --- | ---: | --- | --- |
| Night Transit · Type 1, 96 PPQ | 390 | 390, timing and gates preserved | 390, 36 moved attacks and 390 changed gates |
| Night Transit · merged Type 0, 480 PPQ | 390 | 390, timing and gates preserved | 390, 36 moved attacks and 390 changed gates |
| Bars 2–4 · Type 1, 960 PPQ | 297 | 297, timing and gates preserved | 297, 27 moved attacks and 297 changed gates |
| Project MIDI · Type 1, 96 PPQ | 390 | 390, snapshot stripped | Timed out at 25 seconds, no usable return |
| Varying meter · Type 1, 480 PPQ | 96 | 84, same-pitch overlaps lost | 96, 72 moved attacks |
| Varying meter · Type 0, 960 PPQ | 96 | 84 | 96, channel/pitch counts changed |

None of the eleven completed rewrites kept the original markers. In the ordinary Type 1 Night Transit sequence both programs returned 175 controller events for 139 original events. Preserve `cues.csv` from the [DAW ZIP](rendering.md) for scene positions. A live MIDI cable has no effect on file conversion.

The [repeatable workflow](../.github/workflows/interchange.yml) reports the MuseScore 3.2.3 Project MIDI timeout as a compatibility warning and saves it as a failed comparison. Every plain sequence must return playable data. Its separate LMMS test covers the audio arrangement. No physical playback or REAPER application test was performed.

## Compatibility and tests

The 0.7 project text event and whole-file CRC32 remain supported. Reversible running-status compression and note-on with zero velocity in place of a zero-velocity release can also match after normalization. Other rewrites fall back to visible MIDI events. A checksum establishes no authorship. Running status starts afresh after meta and SysEx events.

The reader accepts formats 0 and 1 with quarter-note timing. Limits are 16 MiB, 256 tracks, one million events, 65,536 timing entries, 524,288 selected attacks plus CC events and 1 MiB of project text. Choose a smaller range for very dense passages.

Run `node workstation/test_midi.cjs` and `python -m unittest workstation.test_daw` from the repository root. The [file tests](test_midi.cjs) and [comparison tests](test_daw.py) include a 300-bar piece, controller changes before a seek, altered metadata and malformed input. A future tempo and meter playback model should drive both the WAV renderer and MIDI exporter from the same time map. Compare their event times at every tempo and meter boundary before changing the project format. See [issue 20](https://github.com/fantuz/KORG-VOLCA-revival/issues/20).
