# Studio 2.44 · From Solo to a Studio project

## Capture a take

1. Open [BEATS](https://fantuz.github.io/KORG-VOLCA-revival/beats.html) or [Keys](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html). The offline copies are `beats.html` and `keys-solo.html`. Try the [drum pads and Keys A/B controls](guide-2.43.md) or connect a MIDI input.
2. Set the tempo from 40 to 240 BPM. Choose 1, 2, 4 or 8 bars of 4/4. Press **Capture bar** or **Capture take**. The first note or unmuted drum starts the take. For a rest at the beginning, enable **Count in** first. Play after four clicks. Notes during the count are excluded.
3. Watch the bar and beat. Stay in the instrument while recording. Stop early to leave the remaining bars empty. Leaving the window stops recording. **Save take** downloads a JSON file. Save it before recording again or closing the instrument.
4. In Studio, save your current song first. **Open** the take as a new project. Each bar occupies one scene, starting with A. Keep a copy of the project or export **Project MIDI** to carry the source, sound and edits together. A DAW that rewrites the MIDI file may drop the Studio data.

## Compare a take

Stop the transport. Open **Compare take**. The top row counts source attacks including muted strikes. The lower row counts the notes in the editable parts. Try a fast double snare or a held chord across a bar line.

| Control | What you hear |
| --- | --- |
| **Original** | The opening Solo kit or patch played from the saved event times. A sustained Keys note crosses a scene boundary without a second attack. BEATS follows the original mute order, including the cutoff of sounding drums. |
| **Grid** | The same Solo sound and capture tempo playing the edited cells for those bars. Close hits can collapse to one. A hold can restart at a bar line. |
| **Use grid in Studio** | Switch Studio playback to the grid across the captured parts. Use Undo or **Restore detailed playback** to bring back detailed timing on unedited rows. Edited rows continue to play the grid. |

The two previews are local, with no MIDI output. They ignore other tracks, mixer effects, scene order and later tempo changes. They stop when you close the dialog, hide the page or interrupt audio. Up to 1.5 seconds of release follows the last bar. Studio transport and WAV rendering use Studio instruments and 96 ticks per quarter. MIDI notes use whole semitones. Previewing never overwrites a take.

| Instrument | What travels with the project | What changes in normal Studio playback |
| --- | --- | --- |
| BEATS | Opening kit, velocities, microsecond hit times and mute order, up to 2,048 events including masks | The first unmuted hit appears in each cell. Unedited rows retain detailed strikes at Studio resolution. Mute tails, kit stutter and knob changes are omitted. |
| Keys | Opening patch, attack pitches, key-up and pedal-adjusted ends. Up to 1,024 notes and 512 pedal events with count-in or multiple bars | Overlaps and chords can simplify on the grid. Long notes restart in a new scene. Single-bar first-note capture retains the 2.43 format and its 256-note limit. |

A trimmed take reached a limit or ended with keys held. Live control motion and continuous bends are outside these formats. These files store events and settings. Save a separate audio recording for exact sound. Keep the original file for older installations.

## Timing and recovery

Balanced mode can prepare one more dense local group when voice setup takes at least 75 ms on either clock. Recording, hardware note output and pending manual launches exclude that extra read. The Mac comparison plays the same passage with and without that read. A single pair cannot establish a latency improvement.

After a pause, resume audio and select a returning MIDI input yourself. Play a fresh note. The automated test swaps a simulated port while audio is suspended. It reports the resume promise, the wait for a moving audio clock, input timestamps and rendered sample positions separately.

In Set Lists, open matching preservation records. Under the optional Bass, Keys or Beats panel for a memory position, enter the observed firmware version and offsets in milliseconds from the start of the recording. Choose **quiet** only for an input you monitored throughout the interval. Use **active** for observed traffic and **unknown** if you lack evidence. Known input requires both offsets. Compare dated review files with matching aliases. A different window or unknown traffic can explain an apparent difference. These private records document observations only.

Before any upgrade, save projects, sets and original takes separately. If Windows reports a busy file, keep that evidence and wait for the file to be released. The installation rehearsal records later lock observations independently and rechecks the rollback result and saved Project MIDI before retry. A later clear sample cannot reverse a failed check.
