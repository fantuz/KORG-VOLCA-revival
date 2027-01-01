# Studio 2.47 · Playback and recovery checks

[Guide](guide-2.47.md) · [Previous comparison](results-2.46.md) · [Release measurements](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.47.0)

## Playing

The [browser test](test_solo247_ui.cjs) uses an isolated MIDI port and muted audio. Chromium, Firefox and Edge played a three-note FM chord, stole the oldest sustained note, released the pedal, rejected stale input and required explicit reconnection. The direct FM link also opened at a 375-pixel viewport. The test put bars 2–3 of Keys into C–F twice, copied and snapped two controls, exercised Undo and Redo, placed another bar in H and repeated a BEATS take. Project MIDI restored the combined project. Three rendered groups had signal.

### Dry stems

The same test repeats scenes in `CCDCDEFG` and changes tempo 37 ticks into bar 5. It compares both stereo channels against one uninterrupted render for **each start position**, using 44.1 and 48 kHz. Local maximum absolute floating-point differences across Keys and BEATS were as follows.

| Browser | Eight bars split after four | Starting at bar 5 and splitting after two |
| --- | ---: | ---: |
| Chromium | 1.50 × 10⁻⁸ or less | 1.50 × 10⁻⁸ or less |
| Firefox | 2.24 × 10⁻⁸ or less | 1.50 × 10⁻⁸ or less |

A different comparison cuts the continuous render at bar 5 and compares its left channel with a fresh seek there. Peak differences reached 0.259 on a unit amplitude scale. The seek reconstructs held notes, mutes and controls, while oscillator phase, drum tails and filter state depend on the earlier performance. Frame rounding can differ by a sample. Render from bar 1 for a matching edit.

## Timing

The [Live replay](test_solo247.cjs) reconstructs a late 2.46 Intel callback approaching steps 52–54. A narrow local-only window lets the current callback queue the next two dense steps. The test checks that input recording, external routes and scene boundaries still constrain lookahead. [Intel results](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) retain real misses separately from this replay.

Solo preparation overlaps audio resume. Keys can prepare its worklet text while idle. A resumed instrument needs a moving audio clock. The [muted wake probe](../desktop/solo_wake.cjs) replaces a synthetic port on trial 9 of 16. On trials 1, 9 and 16 it keeps sustain down for another 24 ms after key release. Compare the initial and extended observation windows separately. [Mac observations](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) include the audio thread and wall clock. These tests cannot measure a keyboard, DAC or acoustic path.

## Recovery

The [Windows Setup test](../desktop/install_check.md) measures UI, saved project verification and muted audio clock progress after the retry driver's first signal. [Current results](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) also cover file access refusals. The [preservation review](../recovery/research.md) distinguishes a transport event from the measured interval between adjacent clocks. Simulated records and package tests provide no evidence of a complete physical flash backup or restoration.
