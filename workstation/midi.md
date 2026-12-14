# MIDI exchange · Studio 1.7

Keep the original MIDI file and a separate Studio project. A MIDI file can carry more parts, voices, timing changes and automation than one Studio project can play.

A **Project MIDI** file can contain actual audio. For a song with [sample clips](samples.md), choose **Include audio** to keep them or **Save without audio** to revert the sampled lanes to their built-in sounds in the copy. [Applied synth patches](synth.md) remain in the project. **Sequence only** omits the Studio snapshot. A DAW playing the notes will use its own sounds. Render WAVs or stems to share the sound.

## Choose an export

Open **MIDI → MIDI file channels & notes** to check the channel, drum pitch and tone controllers for each of the 23 parts. Both file layouts use this map. You can read it without granting Web MIDI access. Changing live channels leaves the file assignments intact.

**Project MIDI** keeps the 0.8 layout. A Type 1 [Standard MIDI File](https://midi.org/standard-midi-files) carries a conductor track, 23 part tracks and 96 pulses per quarter note (PPQ). The playable sequence covers the chain or the selected scene. The embedded copy restores the whole project, including unused and muted material, settings, artist and private notes.

**Sequence only** exports the playable arrangement and its title without a project snapshot. Choose Type 1 for separate tracks or Type 0 for a single track with all the channel assignments. In a merged track, releases precede controller changes and attacks at the same tick. Choose 96, 480 or 960 PPQ to match your DAW. Higher resolutions multiply every tick by five or ten and preserve timing.

Select the same first and last bar as the WAV render for matching start points. Bar numbers start at one and include both endpoints. Repeated scenes keep the phase of short loops. The selection starts at tick zero with the active tempo, meter and controller values. It skips notes held across the start and cuts gates at the end. MIDI carries neither effect tails nor the browser's sounds.

## Tempo changes and time signatures

In the receiving DAW, import the MIDI file **with tempo and time signatures enabled**. Keep automatic quantization off. Both MIDI layouts use the same bar boundaries and tempo changes as Studio playback and WAV rendering. A scene marker starts every exported bar. When a change falls between attacks, the MIDI conductor still places the event at that tick. A sustained note can cross a tempo change without a new attack.

For example, a 7/8 bar takes 14 sixteenths or 336 Studio ticks. A following 3/4 bar takes 12 sixteenths or 288 ticks. At 480 PPQ the second bar begins at tick 1680. A tempo change 12 Studio ticks into that bar appears at tick 1740. Export only the second bar and the same change lands at tick 60, with the preceding tempo at tick zero.

**Keep Project MIDI for editable recall.** It preserves the full timing map, including changes outside the current chain. Plain MIDI contains the effective changes over the selected range. A DAW can drop an embedded project, merge identical events or alter timing. MIDI represents tempo in whole microseconds per quarter, so a base BPM that needs a fraction of a microsecond can cause a small duration difference over many bars.

## Choose an import range

For a conventional file, count from source bar 1 and choose up to 256 bars. Each distinct converted bar uses one scene. Repeated bars reuse the same letter, including silent bars. For example, twelve bars alternating two patterns fit as `ABABABABABAB`. Conversion stops **before** a ninth distinct bar. Save the sketch and start the next selection at the reported continuation bar.

Press **Preview** to compare two views of the same selection.

- **Source** shows the file's starting tempo and meter for this selection, including any values inherited from earlier bars. Expand it to page through subsequent tempo and meter changes, eight at a time. Ticks count from the start of the original file at its own PPQ. **Outside fit** marks changes in requested bars beyond the available scenes. **Next section** starts a new preview at the first bar that did not fit.
- **Studio** summarizes the timing you would hear after import. It keeps the source bar numbers and counts ticks from the start of each bar at 96 PPQ. For example, a 300 BPM, 9/4 source can become 240 BPM, 8/4. Close the preview to leave your draft unchanged.

Read the report before replacing a draft. **Source notes** counts attacks in the requested range. **Imported notes** counts attacks placed in the accepted bars. The difference includes collisions, unsupported pitches and the unconverted tail. **Quantized notes** counts retained attacks whose timing or modeled gate changed. **Ignored controls** counts selected CC events skipped or combined. These counts cannot measure changes in timbre or the effects of a different meter.

## What changes

| Source | Conversion |
| --- | --- |
| Meter | A meter change begins a new bar. Supported signatures use denominators 2, 4, 8 or 16 and last 1–32 sixteenths. A partial or unsupported measure gets a signature matching its actual length where possible. Fractional or oversized measures scale to the nearest playable length with a warning. |
| Tempo | Studio keeps changes within beats and steps at 96 PPQ, including fractional BPM. It limits values to 40–240 BPM. Changes between ticks round within the measure, and the last change at a shared tick wins. The timing map can hold 4096 changes. Project notes also retain a bounded summary with absolute source ticks. |
| Notes | A held note from before the range has no new attack. Gates use the matching release on the same track, channel and pitch, in attack order. Missing releases default to one step. |
| Conventional melody | Mono channels 1–3 use Bass. Other melodic channels and simultaneous chords use Keys. The largest supported chord shape wins, preferring the lowest root. Additional pitches use otherwise free Bass lanes with different gates and timbre. |
| Drums and short loops | Channel 10 uses Beats pitches and common GM alternatives. Even pairs and triplets can become Kick rolls or Beats stutters. Short measures shorten imported loops. Longer measures fold into eight Monotribe positions or 16 positions on other instruments. This can repeat, shift or drop attacks. |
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

The [repeatable workflow](../.github/workflows/interchange.yml) reports the MuseScore 3.2.3 Project MIDI timeout as a compatibility warning and saves it as a failed comparison. Every plain sequence must return playable data. Its separate LMMS test covers the audio arrangement. The table above describes software-only MIDI results from the 0.9 run.

## Compatibility and tests

With Playwright and Edge installed, run `node workstation/test_source.cjs` to [check the preview and file channel guide](test_source.cjs) in a narrow browser window. The test covers changes within the first bar, a ninth distinct bar, inherited timing, draft preservation and access without live MIDI permission.

The 0.7 project text event and whole-file CRC32 remain supported. Reversible running-status compression and note-on with zero velocity in place of a zero-velocity release can also match after normalization. Other rewrites fall back to visible MIDI events. A checksum establishes no authorship. Running status starts afresh after meta and SysEx events.

The reader accepts formats 0 and 1 with quarter-note timing. Limits are 16 MiB, 256 tracks, 1,500,000 events, 65,536 source timing entries, 524,288 selected attacks plus CC events and 1 MiB of project text. Choose a smaller range for very dense passages. If an import would require more than 4096 timing entries in Studio, choose fewer bars.

Run `node workstation/test_midi.cjs` and `python -m unittest workstation.test_daw` from the repository root. The [file tests](test_midi.cjs) check the 0.8 default file hashes and the 1.0 conductor data in both layouts at every export resolution. They cover mid-step changes, pickups, variable-length bars, partial exports, CC boundaries, tempo rounding, dense maps and malformed input. The [independent comparisons](test_daw.py) use a separate MIDI parser. See [issue 25](https://github.com/fantuz/KORG-VOLCA-revival/issues/25).
