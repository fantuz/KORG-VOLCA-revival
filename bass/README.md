# Volca Bass Revival · Groove 0.2 and Classic 0.1

[Connect a modified instrument to Solo](../workstation/guide-2.48.md#connect-your-hardware) · Check the channel, the last CC and its destination before recording.

**[Play VOLCA Bass Solo](https://fantuz.github.io/KORG-VOLCA-revival/bass.html)** · [Playing and MIDI guide](../workstation/guide-2.41.md#volca-bass-solo)

Try three independently tuned oscillators on one keyboard. The [software voice](voice.js) runs without the sequencer or an instrument connection. It saves its own patch files. The firmware preservation experiments below remain separate.


**Offline firmware prototype. Do not install it.** The musical functions have run in CPU emulation. Physical key scanning, timing, analog output, MIDI OUT wiring and recovery are unverified. No instrument has been flashed.

**[Pattern library · 0.5](../librarian/README.md)** keeps grouping, gates, Groove choices, VCO mutes and notes on inactive pads. Open *Night line* in the [studio](../librarian/studio.html). Its third oscillator has a stored note on pad 12 outside the active loop. The editing exercise brings that note back without re-entering it. Preserve incoming gate, slide and expression [separately](../recovery/recall.md).

**[Test firmware 03 · three VCOs](../firmware/performance.md)** follows three independent lengths or shares a sequence between grouped oscillators. Each VCO keeps its own gate and mute state. Hear three, four and five active positions together in the [new listening demo](../firmware/session.html). The independent VCO traces represent proposed playback behavior. The earlier stock-derived profiles below remain separate.

**[MIDI transport experiment](../firmware/midi.md)** follows an incoming DAW clock on one virtual Bass sequence. The [viewer](../firmware/transport.html) shows the step 16 to 1 slide and the effect of Stop on held notes. Active Step retains printed pad accents. Classic and Groove builds below are unchanged.

## Groove 0.2

[Hear it with Keys, Beats and Kick](../ensemble/README.md) · [View the Groove control card](docs/groove.svg) · [Technical notes](docs/engineering.md)

Groove reuses the single MEMORY gesture. The last two pads now play a fifth rhythm and an octave ending. Choose the profile on the computer for offline development. There is no instrument menu, switch or saved preference. Classic 0.1 remains the builder's default so previous experiments are reproducible.

![Groove panel guide with the fifth and octave variations](docs/groove.svg)

During normal playback with recording off, hold MEMORY first, then one upper pad. Release that pad before MEMORY. The next sequenced attack uses the new setting. Keep FUNC released. **M1–M8 recall patterns.** The Groove recall guard ignores a report containing an upper pad and the first changed report immediately following it. This prevents an overlapping 8/9 touch from recalling slot 8 in emulation. A lower pad touched first can still recall a pattern before the second finger lands. The guard does not alter save mode.

| Hold | Groove effect | Example on a repeated C |
| --- | --- | --- |
| MEMORY + 9–14 | Same six shifts as Classic, in order −12, −7, −5, +5, +7, +12 | Pad 13 plays G |
| MEMORY + 15 | Raise positions 1, 4, 7, 9, 12 and 15 by seven semitones | G C C G C C G C, twice |
| MEMORY + 16 | Raise positions 13–16 by an octave | Finish the bar one octave up |

Both rhythms use the printed positions. Skipping a step does not move the accents. If a shift crosses MIDI 0 or 127, Groove moves it back by one octave to keep the intended pitch class. Rests stay silent. The physical tuning range remains unverified.

**Automatic MIDI dynamics.** A sequence of full-strength notes now pulses in two groups of 3 + 3 + 2, even without holding a pad. On MIDI OUT, a stored velocity of 127 plays at 127 on the six pulse positions and 88 elsewhere. Missing or invalid velocities follow the same rule. Values 1–126 stay exactly as played. Recording bypasses this pulse and the pitch layer. Internal analog loudness is unchanged by the MIDI velocity calculation. The slide and release behavior described below remains in place.

Run `python -m bass.groove` for a text preview without KORG files. The emulated build uses `--profile groove` and stays in memory. Both profiles use the same experimental version number. Use the [hashes](docs/engineering.md) to distinguish them.

## Classic 0.1 · Original two octave rhythms

With a pattern playing in normal mode and recording off, **hold MEMORY first**. Wait for `LoAd`, then hold **one** pad from 9 to 16. Let go of the pad first, then MEMORY. The next sequenced note returns to its original pitch. A sounding note finishes at the pitch it started on.

![Annotated lower panel and two octave rhythms](docs/panel.png)

[Scalable panel diagram](docs/panel.svg) · [10-second musical preview](docs/musical-preview.wav)

| Pad | Result while held | Example with a C pattern |
| --- | --- | --- |
| 9 | Down 12 semitones | C one octave below |
| 10 | Down 7 | F below |
| 11 | Down 5 | G below |
| 12 | Up 5 | F above |
| 13 | Up 7 | G above |
| 14 | Up 12 | C one octave above |
| 15 | Raise even steps one octave | C, high C, C, high C |
| 16 | Raise steps 3 and 4 of each four one octave | C, C, high C, high C |

The octave rhythms use printed step numbers. If Active Step skips step 2, pad 15 leaves steps 1 and 3 at their written pitches. Each VCO sequence uses its own current position. Transposition is limited to MIDI notes 0–127. The analog tuning range needs a hardware check.

**M1–M8 still recall patterns.** Touching one while holding MEMORY can replace the current phrase. Keep FUNC released. FUNC + MEMORY still leads to writing. No new menus, latches, knob assignments, saved settings or pattern fields were added. The new gestures are inactive during recording, in edit modes and with multiple pads detected.

### What to listen for in the Classic demo

The preview plays five bars at 120 BPM. Every two seconds the same phrase changes.

| Time | Variation |
| --- | --- |
| 0–2 s | Original phrase |
| 2–4 s | Pad 13, up a fifth |
| 4–6 s | Pad 15, alternating octaves |
| 6–8 s | Pad 16, two low then two high |
| 8–10 s | Original phrase again |

[The preview renderer](preview.py) feeds MIDI events from the patched sequencer to a simple software voice. The tone, envelope and glide are illustrative. **Never play a firmware update through speakers or headphones.** [KORG's warning and stock release notes](https://www.korg.com/us/support/download/software/0/140/4365/)

## MIDI OUT with a hardware modification

These changes are automatic on sequencer playback. They use the existing output channel and transmit settings. The mod must carry the Bass processor's outgoing MIDI data.

- **Velocity.** Classic sends recorded values 1–127 on Note On. Missing or invalid values fall back to 127. A pattern with all values at 127 stays flat. Groove applies the pulse described above.
- **Slides.** If a different note follows a slide while the old note is still active, the new Note On precedes the old Note Off. A tied pitch keeps sounding. A detached repeat releases first. Audible glide depends on the receiving synth's legato settings.
- **Release.** The Bass remembers the outgoing pitch after transposition, so releasing a pad before the gate closes does not change the pending Note Off.

The original selected-track routing is retained. No separate MIDI channels per oscillator are added. KORG documents MIDI input only, so no factory MIDI OUT behavior is assumed. [MIDI chart](https://cdn.korg.com/us/support/download/files/5b722ac465bb10f1907528e571968f4e.pdf) · [Owner's manual](https://cdn.korg.com/us/support/download/files/2f40ef4723d56c66090c59ef38ea2a1b.pdf)

## Release status

Both lab profiles use **1.03** to distinguish them from KORG's 1.02. The normal updater rejected the return to 1.02 in emulation. An alternate startup path reached the end of the staging checks with the unmodified 1.02 file. [Read the recovery rehearsal](../recovery/README.md#bass-rollback-rehearsal) before considering any hardware test. Physical rollback remains unproven. Only Classic supports an optional local comparison file with a `.wav.disabled` suffix.

Before any installation, verify a way to recover this exact hardware revision and preserve any irreplaceable patterns. For now, the useful hardware check is on the unchanged Bass. Record the installed version and MIDI OUT modification, then capture external notes at velocities 32 and 96, a slide, a repeat, a rest and Stop. Compare live MIDI with sequencer playback. Check MEMORY + 9–16 with a disposable pattern, looking for recall or unexpected notes. A logic analyzer or MIDI monitor can show the event order.

[Build and verification notes](docs/engineering.md)
