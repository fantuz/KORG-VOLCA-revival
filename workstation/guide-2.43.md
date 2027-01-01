# Play BEATS and record a Keys part

[BEATS Solo](https://fantuz.github.io/KORG-VOLCA-revival/beats.html) · [Keys Solo](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) · [Studio](https://fantuz.github.io/KORG-VOLCA-revival/)

## Play a kit

Press A for the kick. Try the other nine lettered pads with your keyboard, pointer or multiple fingers. Pick **Deep room** for a longer kick or **Echo chamber** to hear the stutter. Closed and open hats cut each other off. The **M** button silences one part and Esc stops all sounds including repeats. Drag a dial vertically or sideways, hold Shift for fine control and double click to reset. Save a kit before changing presets. Your sound and levels travel with the kit. Port selection and mutes stay local.

| Part | Kick | Snare | Low tom | High tom | Closed hat | Open hat | Clap | Claves | Agogo | Crash |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MIDI note | 36 | 38 | 43 | 50 | 42 | 46 | 39 | 75 | 67 | 49 |
| Level CC | 40 | 41 | 42 | 43 | 44 | 45 | 46 | 47 | 48 | 49 |

Choose **Enable MIDI**, select one input and match its channel. BEATS starts on 10. The [KORG chart](https://cdn.korg.com/us/support/download/files/456d19dc4cc9e6e73f7ed9ac34e38aec.pdf) assigns CC50–53 to the last four speeds in order, 54 and 55 to stutter time and depth, 56 to tom decay, 57 and 58 to hat decays and 59 to hat grain. Try light and heavy taps. Six synthesized drums and four original generated samples respond to velocity. This is a software interpretation with its own curves and sounds. It sends no MIDI. Its kit files open in BEATS Solo. The Studio drum sequencer still uses its own sounds.

## Compare patches

In Keys Solo, choose a preset and press **Store A**. Change the live patch B or select another preset. Hold a chord and switch between **Hear A** and **Hear B**. The change count includes all changed fields. The controls and patch download always describe B. Store A again to replace the reference. Reloading clears it.

Both engines receive the same played pitches, including the live octave choice. A tracks the recent RMS level of B, with gain limited to 0.5–2 and a 15 ms crossfade. Let the sound settle before judging it. Loudness can still differ, especially for silence, delay tails and different envelopes.

## Capture a bar

1. Save any open Studio project. Set 40–240 BPM in Keys Solo, choose **Capture bar** and play. Recording uses B. The first note starts one bar of 4/4 with no count-in. Play from the keyboard, ribbon or MIDI. The pedal extends MIDI notes.
2. Stop early or wait four beats. Held notes end at the cut. Save the take before another recording or closing the page. A take can hold up to 256 attacks and 512 pedal events.
3. In Studio choose **Open** and confirm opening the saved take as a new project. Play scene A on the Keys row. **Take** plays all recorded attacks, even within one step. Changing the projected notes, length, offsets, velocities or gates switches to **Grid**. Undo those changes to hear the take again. The simple grid preview can omit repeated notes, overlapping voices or unusual chords.
4. Save the project or export Project MIDI to retain the source. **Original** downloads the take and the patch button downloads its opening sound for Keys Solo. Keep both for older readers.

The take stores the opening patch, attack pitches in cents, velocity, key-up, pedal and sounding end times in microseconds relative to the first attack. These are software input times. Studio uses its own Keys sound and schedules whole semitones at 96 ticks per quarter, with a one-tick minimum gate. Continuous ribbon movement, bends and patch edits during notes are omitted. Ordinary MIDI tracks alone cannot reproduce the Solo patch or the raw take.

## Resume after sleep

In current desktop Chrome or Edge over HTTPS, or in Studio desktop, choose the input explicitly. When audio pauses, release keys and the pedal. Use **Resume audio** and play a fresh note. Incoming notes while paused are discarded. If the input disappeared, select it again. No route is restored automatically after a disconnect. Save a take before putting the computer to sleep.

## Read the timing report

In Balanced mode, after 16 steps, preparing eight or more voices over at least 75 ms can permit one subsequent busy local group to be read up to 640 ms ahead when the reserve is already at least 400 ms. A manual cue, a new bar, recording or MIDI output prevents that extra read. An edit to prepared audio may land on the next pass. Compare elapsed wall time and audio clock progress for the same setup group. A browser callback delay alone cannot establish an audible gap.

## Preserve a BEATS setting

In the private review, record stutter, PCM speed, incoming controllers, recall and startup slot independently. Leave anything unseen unknown. New BEATS observations use review version 3. Older reviews remain readable. Compare dates and keep original recordings. This evidence describes observed settings only. Device backup and physical restoration remain unverified.

Before a Windows upgrade save your work and quit Studio. When a file is locked, close its owner and retry with a fresh destination. Keep the original backup untouched. Use the [distribution guide](distribution.md) to verify the package.
