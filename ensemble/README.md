# Four passes · audition the variations

[Listen to the 16-second musical comparison](four-passes.wav). This file contains synthesized music. No KORG update data, instrument samples or recordings were used.

The same four-bar score plays twice at 120 BPM. The first eight seconds play the written notes with every fill enabled. The second eight seconds turn on all four proposed features. The chord progression is C minor, A-flat major, F minor and G minor.

| Time | What to listen for |
| --- | --- |
| 0–8 s | All chord voices restart at each change. The snare fill and Kick Roll repeat every bar. |
| 8–10 s | The Bass MIDI accents group the pulse into 3 + 3 + 2. Beats plays an open hat without the clap or fill. |
| 10–12 s | Bass pad 15 lifts six notes by a fifth. Keys holds the C and E-flat while G moves up one semitone. The clap comes in on step 13. |
| 12–14 s | The fifths continue. Keys keeps the C and A-flat into F minor. The hat returns. |
| 14–16 s | Bass pad 16 lifts the last four positions an octave. The clap, three snare hits and final Kick Roll end the phrase. |

The [renderer](preview.py) uses the [Bass reference](../bass/groove.py), [Keys phrase player](../keys/phrase.py), [Beats conditions](../beats/conditions.py) and [Kick Roll model](../kick/rolls.py). The comparison reduces Keys attacks from 12 to 8, Beats snare hits from 12 to 3 and Kick Rolls from 4 to 1. All 44 Bass notes still play. The sound is illustrative. The Bass voice represents a velocity-sensitive receiver and the three pulses per Roll are a musical approximation.

Regenerate the WAV from the project root with `python -m ensemble.preview`. This rewrites only the musical example. Use `python -m unittest -v ensemble.test_preview` to check the score without rendering a file.
