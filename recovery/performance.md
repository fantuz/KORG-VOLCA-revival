# Did the music survive?

This is a plan for a future comparison of the same Bass or Keys before and after service. No physical tests have been made. Keep recordings and notes private. A performance reference helps reconstruct a phrase if only the audio survives. It cannot establish a [complete backup](independent.md).

## Preserve the current performance first

Document the current sound, panel and unsaved edits **before** recalling another memory or turning off the instrument. If changing slots could discard work, stop there and mark the others unchecked. Avoid recording on the instrument, saving, clearing, factory reset and global changes. Use an external recorder. Never use firmware audio for this check.

For each of the eight existing memories that can be recalled without losing work, capture two loops plus the release after Stop. Keep a separate record for the unsaved performance. Note the slot, knob positions, lit steps, actual step order, tempo, clock source, MIDI channel, interface and monitor filters. A silent active step still takes time. A skipped step shortens the loop.

| Model | Preserve alongside the audio | Why the MIDI recording can mislead |
| --- | --- | --- |
| [Bass, KORG manual](https://cdn.korg.com/us/support/download/files/2f40ef4723d56c66090c59ef38ea2a1b.pdf#page=1) | Mark which of VCO 1–3 share a sequence, their pitch settings, mutes, slide transitions and rests. Listen across the loop boundary. | [mpasserini's observations on Bass 1.02](https://github.com/mpasserini/volca-bass-custom-firmware) describe fixed outgoing velocity and inconsistent slide articulation. Preserve the audible glide independently of note order. |
| [Keys, KORG manual](https://cdn.korg.com/us/support/download/files/3cd22056ae227511e90ddca28530f6de.pdf#page=1) | Note voice mode, chord pitches, Flux timing, motion and smoothing, tempo division and delay repeats. Preserve unquantized audio. | [Marcus Hamblett's modified Keys](https://www.marcushamblett.co.uk/volca-keys-midi-out-mod-step-by-step/2015/04/04/) sent clock, Start, Stop and many knob messages. PEAK, TEMPO and VOLUME had no corresponding knob CC in his test. Live knob messages cannot establish which automation plays back. |

## Compare transport without changing a pattern

1. Capture local playback first. Monitor the modified MIDI OUT on a separate input with software echo off. Log notes, controller changes, clock and transport separately. Record unavailable evidence as unknown.
2. Where the existing setup permits external MIDI clock, log what the DAW actually sends separately from what comes back. Keep analog SYNC IN out of this comparison. Record the global sync unit for any separate analog test. [Bass 1.02](https://www.korg.com/us/support/download/software/0/140/4365/) and [Keys 1.03](https://www.korg.com/us/support/download/software/0/138/4366/) both document a Song Position Pointer fix.
3. Compare a fresh Start with Stop followed by a [Song Position Pointer](https://midi.org/summary-of-midi-1-0-messages) and Continue. For a straight 16-step loop at one sixteenth per step with Keys at 1/1, positions 15 and 16 predict printed steps 16 and 1. Log the first clock, first step and first audible note independently. A rest can delay the note. Use an existing suitable pattern or mark this case untested. Record shortened loops, divided tempo and Flux separately.

## Judge the result after service

Where comparable incoming clocks and outgoing notes are available, [compare the two timing records](timing.md). This can isolate a moved release from a change in the reference clock. Preserve the unfiltered capture separately, especially when checking Start, Continue and Stop.

After the [service readback](evidence.md), compare the same slots and clock conditions on two cold starts. For each slot record **match**, **changed** or **unknown** separately for recall, step order, phrasing, sound and modified MIDI OUT. Compare timing against the variation between the original passes. A delay tail can sound after Stop without a new attack. Investigate any changed or missing parts before writing anything. Keep these findings separate from the [hardware recovery verdict](bench.md).
