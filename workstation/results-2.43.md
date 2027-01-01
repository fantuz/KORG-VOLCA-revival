# Studio 2.43 checks

[Playing guide](guide-2.43.md) · [Reproduce the checks](../DEVELOPMENT.md#studio-243) · [Combined workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml) · [Hosted results and downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.43.0)

These are local Windows checks of the release candidate. The single release PR also starts a combined build on merge. See [timing issue #170](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) and [Windows issue #171](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) for subsequent runner observations.

## Playing

The Node suite passed 696 tests. The local Python selection passed 153 tests. After extending installed-file checks to include the drum page and shared wake observer, 84 installation, handoff and lock tests passed again. Synthetic receipts exercise validation logic. They cannot establish that a specific installer ran successfully.

| Test | Observation |
| --- | --- |
| BEATS engine | All ten pads rendered nonzero, bounded samples in all four kits. The two hats interrupted each other and panic stopped repeats. All twenty mapped CCs reached their intended fields. |
| BEATS interface | Chromium and Firefox exercised ten pads, wrong-channel rejection, mute, kit round trip, pause, reconnect and widths from 320 to 1210 pixels. |
| Keys interface | In both browsers, a take with three distinct endings and two pedal events opened in Studio. The take, patch and project were exported and compared with the source. |
| Project MIDI | Repeated same-pitch attacks retained a second onset 10 ticks later, with 27 and 38 tick gates. Changing a grid note switched playback to the grid. Undo restored both attacks. |
| Patch comparison | A fixed reference and a quieter live patch received the same held pitch. The reference gain followed the level change within its bounds. No owner dry recordings were available for calibration. |

## MIDI wake

In each run the browser suspended its own AudioContext 16 times. A synthetic input sent a note during each pause, then a burst of 48 volume messages, one fresh note and damper changes after resume. A silent worklet observed the signal. All nine runs had 16 attacks and 16 releases in order. Values below are median and maximum milliseconds per run.

| Instrument | Browser | Resume to ready | Attack after input | End after release |
| --- | --- | ---: | ---: | ---: |
| Keys | Chromium 151 | 40.5 / 123 | 0.08 / 10.75 | 86.49 / 88.00 |
| Keys | Edge 159 | 48.5 / 68 | 0.08 / 0.12 | 86.49 / 88.00 |
| Keys | Firefox 153 | 81 / 112 | 0.08 / 10.75 | 86.86 / 96.02 |
| Bass | Chromium 151 | 33 / 201 | 0.02 / 0.08 | 27.92 / 33.46 |
| Bass | Edge 159 | 63 / 296 | 0.03 / 10.69 | 27.66 / 36.08 |
| Bass | Firefox 153 | 92 / 139 | 0.04 / 10.81 | 27.92 / 37.81 |
| MONOTRIBE | Chromium 151 | 32 / 53 | 0.02 / 8.02 | 60.60 / 72.40 |
| MONOTRIBE | Edge 159 | 41.5 / 57 | 0.02 / 8.02 | 60.97 / 61.92 |
| MONOTRIBE | Firefox 153 | 92 / 116 | 0.02 / 10.69 | 61.18 / 71.96 |

Resume uses the wall clock and includes readiness polling. Attack and release use the audio clock sampled at dispatch. End includes the envelope tail and 15 ms of quiet. The Keys probe shortens the envelope and removes feedback. These data exclude physical input, operating-system sleep, output buffering and speaker latency. They cannot rank audio interfaces or establish hardware performance. Desktop builds log a separate Keys observation using the same processor.

## Dense passages

A local one-minute Chromium Balanced run recorded all 160 attacks across 448 steps and 5,504 voices, with zero late voices and zero restarts. The slowest measured setup group took 8.9 ms on the wall clock at step 308. The last voice there was observed 5.333 ms into the group on the audio clock. The extra read did not activate. A separate controlled test exercised its eligibility, one-use limit and cancellation conditions. A quiet run alone cannot show an Intel improvement.

## Recovery

A changed disposable source stopped promotion of the staged copy. Two fresh destinations matched the original verified snapshot. Three clear file checks cannot guarantee continued access. The acceptance deadline is unchanged. The Windows workflow checks the published 2.42 packages and records sharing violations independently of content changes.

The private review exercised three dated formats and rejected a mismatched alias. BEATS observations separate recall, startup, controllers, stutter and PCM speed. The [research notes](../recovery/research.md) explain why a failed motion recording can be inconclusive. All restore trials here concern local files or virtual data. Physical instrument backup and recovery remain unverified.
