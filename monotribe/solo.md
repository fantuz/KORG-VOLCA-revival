# MONOTRIBE Solo

[Play V2 Yellow](https://fantuz.github.io/KORG-VOLCA-revival/solo.html?finish=yellow) · [Play graphite](https://fantuz.github.io/KORG-VOLCA-revival/solo.html?finish=graphite)

Use **V2 Yellow** in the toolbar to switch and remember a local finish. It also works in [Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html?finish=yellow) and both [Rack](https://fantuz.github.io/KORG-VOLCA-revival/?midi-rack) panels. The finish leaves sound and MIDI alone. See the [2.50 guide](../workstation/guide-2.50.md#switch-the-monotribe-finish).

[Connect a modified instrument to Solo](../workstation/guide-2.48.md#connect-your-hardware) · Check the channel, the last CC and its destination before recording.

[Play Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Keyboard and MIDI guide](../workstation/guide-2.41.md) · [Sequence with MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Timing and tone tests](https://github.com/fantuz/KORG-VOLCA-revival/issues/310)

[![Amber bass playing A2, with the voice waveform at the right](../workstation/solo-2.40.png)](https://fantuz.github.io/KORG-VOLCA-revival/solo.html)

Open the instrument on its own. Try **Amber bass** on the ribbon, then hold a note and turn **Cutoff** downward. Raise **Peak** slowly to hear which harmonics remain. **Glass pluck** uses a single burst of modulation at each attack. **Sample & hold** changes the tone while the note is held.

## Warmth and two-unit comparisons

Studio 2.41 adds a continuous **Warmth** control. Zero retains the 2.40 path. Higher settings mix in asymmetric saturation, up to 1.8 cents of slow pitch variation and additional damping at high filter levels. The output stage removes DC before the envelope. Older files load at zero and the six factory patches now have independent settings.

Try the [private recording comparison](../workstation/guide-2.41.md#compare-two-recordings) to measure envelope rise, an octave slide or the strongest band of a noisy resonant signal. No audio is sent to the server. See [measure241.cjs](measure241.cjs) for the software reference. The earlier filter and expression tables below characterize the dry setting.

## Where the MS-20 connection matters

KORG identifies the [MS-10/MS-20 filter circuit](https://www.korg.com/uk/products/dj/monotribe/page_2.php) as the common element. The [MONOTRIBE manual, pages 11–12](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=11) specifies a 12 dB/octave low-pass response, three VCA envelopes, two continuous LFO ranges and a half-cycle mode. Those are the starting points for Solo. The [MS-20 Kit specification](https://www.korg.com/us/products/dj/ms_20kit/page_2.php) describes a wider instrument that would need a different signal path.

| Section | Solo in Studio 2.40 | What a wider MS-20 model would add |
| --- | --- | --- |
| Source | One oscillator with saw, square and triangle waves plus white noise | Two independently tuned oscillators, pulse width and ring modulation |
| Tone | Nonlinear drive into a resonant two-pole low-pass model | A distinct high-pass stage, additional control inputs and measured saturation behavior |
| Articulation | Decay, gate and attack with last-note priority and glide | Two independent adjustable envelopes |
| Movement | Slow, Fast or 1-shot to pitch, cutoff or both, with sample and hold as an extra shape | Patchable modulation routes and external signal processing |
| Playing | Ribbon, computer keys, MIDI input, channel 10 drum triggers | Separate keyboard control, external trigger routing and patch cables |

Solo runs the [oscillator, noise, modulation, filter and envelope](voice.js) together on the browser audio rendering thread. The sound generator keeps its phase during a slide. The panel sends parameter changes to the running voice. The three drums reuse the [analog drum model](audio.js). A patch stores sound controls, excluding the input port, channel and notes being held. The independent window needs neither the sequencer nor the Studio editor. It does not host plug-ins or accept external audio.

## How close is the filter?

The [measurement](measure_voice240.cjs) uses the same engine class as the worklet. It holds isolated triangle waves for half a second to settle, then measures the fundamental for one second at each pitch. Every reading compares cutoff **37** (approximately 310 Hz on the software scale) with cutoff **100** at the same pitch. Peak, drive, depth and noise are zero. The pitch measurement counts positive zero crossings at the reference setting.

| Engine sample rate | 440 Hz | 880 Hz | 1,760 Hz | Change over the upper octave |
| --- | ---: | ---: | ---: | ---: |
| 44.1 kHz | −7.78 dB | −17.38 dB | −28.81 dB | −11.43 dB |
| 48 kHz | −7.78 dB | −17.38 dB | −28.79 dB | −11.41 dB |
| 96 kHz | −7.77 dB | −17.36 dB | −28.71 dB | −11.35 dB |

At 440 Hz with cutoff **43**, increasing peak from 0 to 80 raised the fundamental by 8.5 dB at all three rates. These measurements characterize this software, including its saturation. They establish neither a component model nor an audible match to a particular unit.

To compare two original instruments later, use isolated sustained notes recorded at matched pitch, waveform and levels. Preserve the dry recordings privately, note the knob positions and compare each unit individually. Useful measurements include the peak frequency at several cutoff positions, overtone balance, envelope rise and decay, and the change in level at high resonance. Keep uncertainty in the knob positions visible. No instrument connection or firmware operation is part of the software test.

## What the controls do over time

Start with **Amber bass** and turn Depth to zero. Hold A, press S, then release S first. A returns without a new envelope attack. Repeat with Glide at 36 to hear the pitch slide. **Rubber lead** starts at that setting. For the filter, try **Glass pluck** with LFO rate at 50. One shot moves the filter through half a cycle. A fresh attack starts another sweep.

The [expression test](measure_expression240.cjs) reads the same engine at each sample. The clock starts at the note command inside the engine. These are software settings we can compare with recordings later.

| Test at 48 kHz | Time | Measurement |
| --- | ---: | --- |
| Gate | 4.15 ms | Note On to 90% envelope level |
| Attack | 385.60 ms | Note On to 90% |
| Decay | 550.06 ms | Note On to 10% on the falling side |
| Release | 13.83 ms | Note Off on a held gate to 10% of the previous level |
| Glide 0 / 36 / 100 | 0.94 / 96.42 / 737.75 ms | Time to travel 90% of an octave in semitones while a key stays down |
| One shot at rate 50 | 527.06 ms | Half a cycle, then modulation stops |
| Slow sample and hold at rate 50 | 1,054.10 ms | One cycle between changes. A new key leaves the phase and held value intact. |

At 44.1 and 96 kHz, the same measurements were within 0.02 ms of those shown. The small slide with Glide at zero comes from pitch smoothing. To compare hardware, first capture the level change with the filter open and modulation off. Measure pitch movement separately with two overlapping notes. A velocity change or a new attack would otherwise affect the comparison.

## Reproduce

From the checkout with Node.js and Playwright installed, run the filter and MIDI checks separately.

```sh
node monotribe/measure241.cjs
node monotribe/measure_voice240.cjs
node monotribe/measure_expression240.cjs
node monotribe/test_solo_ui.cjs docs/solo.html
node monotribe/test_solo_timing_ui.cjs docs/solo.html chromium
```

The last command replaces the input with a synthetic keyboard, waits for audio readiness and measures 16 isolated notes through a silent output. The clock is the browser’s rendering clock. It excludes controller scanning, interface transport, device buffers and acoustic delay. Follow [#310](https://github.com/fantuz/KORG-VOLCA-revival/issues/310) for measurements on real equipment.
