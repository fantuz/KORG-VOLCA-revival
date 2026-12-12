# Volca Bass Revival 0.1

**Offline firmware prototype. Do not install it.** The musical functions have run in CPU emulation. Physical key scanning, timing, analog output, MIDI OUT wiring and recovery are unverified. No instrument has been flashed.

## One gesture for playing a variation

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

## What to listen for

The preview plays five bars at 120 BPM. Every two seconds the same phrase changes.

| Time | Variation |
| --- | --- |
| 0–2 s | Original phrase |
| 2–4 s | Pad 13, up a fifth |
| 4–6 s | Pad 15, alternating octaves |
| 6–8 s | Pad 16, two low then two high |
| 8–10 s | Original phrase again |

[The preview renderer](preview.py) feeds MIDI events from the patched sequencer to a simple software voice. The tone, envelope and glide are illustrative. Only `musical-preview.wav` is intended for listening. **Never play a firmware update through speakers or headphones.** [KORG's warning and stock release notes](https://www.korg.com/us/support/download/software/0/140/4365/)

## MIDI OUT with a hardware modification

These changes are automatic on sequencer playback. They use the existing output channel and transmit settings. The mod must carry the Bass processor's outgoing MIDI data.

- **Velocity.** Recorded values 1–127 are sent on Note On. Missing or invalid values fall back to 127. A pattern with all values at 127 stays flat. Test with notes recorded from an external velocity-sensitive keyboard.
- **Slides.** If a different note follows a slide while the old note is still active, the new Note On precedes the old Note Off. A tied pitch keeps sounding. A detached repeat releases first. Audible glide depends on the receiving synth's legato settings.
- **Release.** The Bass remembers the outgoing pitch after transposition, so releasing a pad before the gate closes does not change the pending Note Off.

The original selected-track routing is retained. No separate MIDI channels per oscillator are added. KORG documents MIDI input only, so no factory MIDI OUT behavior is assumed. [MIDI chart](https://cdn.korg.com/us/support/download/files/5b722ac465bb10f1907528e571968f4e.pdf) · [Owner's manual](https://cdn.korg.com/us/support/download/files/2f40ef4723d56c66090c59ef38ea2a1b.pdf)

## Release status

The lab image uses **1.03** to distinguish it from KORG's 1.02. The normal updater rejected the return to 1.02 in emulation. An alternate startup path reached the end of the staging checks with the unmodified 1.02 file. [Read the recovery rehearsal](../recovery/README.md#bass-rollback-rehearsal) before considering any hardware test. Physical rollback remains unproven. The local file has a `.wav.disabled` suffix to discourage accidental playback.

Before any installation, verify a way to recover this exact hardware revision and preserve any irreplaceable patterns. For now, the useful hardware check is on the unchanged Bass. Record the installed version and MIDI OUT modification, then capture external notes at velocities 32 and 96, a slide, a repeat, a rest and Stop. Compare live MIDI with sequencer playback. Check MEMORY + 9–16 with a disposable pattern, looking for recall or unexpected notes. A logic analyzer or MIDI monitor can show the event order.

[Build and verification notes](docs/engineering.md)
