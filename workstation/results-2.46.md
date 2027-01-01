# Studio 2.46 · Test notes

[Try the two instruments](guide-2.46.md) · [Reproduce the tests](../DEVELOPMENT.md#studio-246) · [Previous results](results-2.45.md) · [Release and hosted observations](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.46.0)

## Playing

The local Windows test used two synthetic eight-bar takes, Keys at 137 BPM and BEATS at 120. It kept the first tempo and both original files. Chromium, Microsoft Edge and Firefox passed import, cancel, Undo, Redo, numeric entry, pointer drag, reset, four preview choices, replacement, two active worklets and Project MIDI round-trip checks. The page requested no MIDI access.

| Check | Local observation |
| --- | --- |
| Freeze one instrument in a two-bar WAV | The largest change in 16-bit sample values was 8,891 for Keys and 9,990 for BEATS. |
| Render the untouched group again | Firefox matched exactly. Chromium and Edge sometimes differed by one 16-bit unit. The test measures the maximum and the number of affected samples separately. |
| Eight-bar dry ZIP | All three browsers produced 15,901,475 bytes. Only Keys and BEATS had audio. Both had signal beyond the four-bar split. Size alone cannot establish equal audio. |
| Block continuity | The separate eight-bar render check compares each instrument to a continuous render with a tempo change. Firefox produced 640,915 frames per channel including the tail. No sample exceeded the 0.00001 difference limit. |
| Compatibility | The tests also open a legacy single source, reject malformed routes and controls, and save edited copies through set files. |

To reproduce the isolation check see [dual playback](test_solo246_ui.cjs). The [split render test](test_solo245_ui.cjs) carries the instrument through the block boundary. A user seek starts a new playback state. It cannot reproduce the full effect history of a continuous render.

## Timing

The Keys Solo wake probe sends 16 synthetic gestures. A replacement port requires manual selection in the test. Local Chromium and Firefox each observed 16 attack/release pairs and 32 audio-thread replies. A key released before the first audio block now gets one block to sound. Panic still clears it.

On both Mac architectures compare the instrument module load and the observer module load separately. Each resume measures the wait for a moving audio clock. Preserve the first signal count after the release wait of 155 ms as well as the final count after any extra observation. Check the two audio-thread replies per gesture. These are virtual ports and a signal detector. They cannot measure physical wake, speaker latency or MIDI cable timing.

The long dense receipts now retain steps 1, 6 and 7 alongside the slowest setup and stall samples. Compare elapsed time with audio-clock movement and per-voice time. Keep each trial, even if no extra scheduling read was needed. See [startup and stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and [clock observations](https://github.com/fantuz/KORG-VOLCA-revival/issues/170).

## Recovery

- [Dated observations](../recovery/research.md) now distinguish channel messages, clock and transport across up to sixteen observed cycles per slot. The synthetic comparison reads six file versions and two cycles without requesting MIDI. Tests reject partially covered claims, missing channels and contradictory activity.
- [Windows upgrade rehearsal](../desktop/install_check.md) exercises a controlled reader that returns between two file checks. It also times the gap between the final check and the first driver signal. Neither a clear check nor that signal guarantees exclusive access or full application readiness. [Windows results](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)

These checks do not establish the contents of hardware memory or demonstrate a physical restore.
