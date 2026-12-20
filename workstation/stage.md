# Stage timing for prepared sets

Choose **Stage** when the sequence is ready and you want more protection against long gaps between browser timer callbacks. Keep **Balanced** for general use or choose **Live** when you want to change a pattern close to the beat.

## Rehearse a set

1. Stop playback and recording. Open **MIDI → Timing** and set **Response** to **Stage**. No MIDI permission is needed to play Studio’s own sounds.
2. Play a prepared scene chain. Allow a moment for a new audio clock to warm up. Listen through a scene change, then pause and resume. Check the timing display for late steps, late voice setups and re-timings.
3. To compare profiles, stop and disconnect MIDI. Choose **Dense** and **Balanced vs Stage**, then **Compare timing**. Repeat on the same machine with the same audio output. The [silent comparison](benchmark.md) leaves the transport selection alone.

The setting applies to the current session. It leaves saved songs, tempos, MIDI files and offline WAV renders unchanged.

## How far ahead does Stage play?

The first beat is scheduled **100 ms** after the internal transport is ready, including on subsequent starts. A new audio clock gets up to 400 ms of warm-up before that lead. Studio asks for a timer callback every 20 ms and prepares steps up to **400 ms** ahead. Each callback can schedule up to four steps. At 240 BPM, the fifth step is due 350 ms after the first callback starts.

At 120 BPM, Studio can have the next three or four sixteenth notes ready. [Turning on a step](late-additions.md) can still add a local note to that queue. [Turning a cell off](live-edits.md) can remove a pending attack when MIDI note output is off. For other pattern changes, edit before the scheduling window or expect the old pattern to play once more. A scene cue goes to the first bar whose downbeat is still available. Cue early, especially with short bars. During a browser stall the sound can keep going while the playhead and Stop button wait for the browser to respond.

With MIDI output enabled, Studio can also submit timestamped notes and outgoing clock pulses early. Stop asks the browser to clear pending output and release notes. Check your receiver during rehearsal. Following an incoming MIDI clock uses the external pulses and bypasses the internal scheduling window. Pad monitoring and live MIDI input use their own paths.

## What the gap test shows

The [Studio 1.7 measurements](results-1.7.md) included a 326.8 ms gap in Chrome. A [deterministic test](test_latency.cjs) places a gap of that length after a scheduler call at each of 41 positions, from 0 to 1,600 ms in 40 ms increments. Every position starts a fresh 32-step run. Each step takes a modeled 2 ms of setup for one voice. The simulation refreshes the clock after every step, limits each callback to four steps and re-times after a miss greater than 60 ms.

| Profile | Late steps across 41 runs with tempo changes | Late steps across 41 runs at 240 BPM |
| --- | ---: | ---: |
| Live | 41 | 41 |
| Balanced | 41 | 41 |
| Stage | 0 | 0 |

The changing-tempo runs loop the reference phrase from 120 to 100 BPM and back. Each Live or Balanced miss caused one re-timing. Stage had no re-timings or late setups in these traces. **A 500 ms gap did cause misses in Stage** on both tempo maps. A heavier setup cost, repeated stalls or a suspended audio clock can also interrupt playback.

Run `node --test workstation/test_latency.cjs` from the repository root to reproduce the simulated gaps. They measure the [scheduling policy](latency.md). Actual browser load, MIDI delivery and audible response need separate measurements.
