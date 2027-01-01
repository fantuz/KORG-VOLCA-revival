# Studio 2.50 checks

[Playing guide](guide-2.50.md) · [Reproduce locally](../DEVELOPMENT.md#studio-250) · [Release evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)

## Controllers

The [browser rehearsal](test_rack250_ui.cjs) passed locally in Chromium, Edge and Firefox with muted audio and synthetic MIDI. Each recorded all nine strips, exported ten MIDI tracks including the conductor, rendered a non-silent WAV, opened a seven-strip setup, kept a partial take on disconnect and recovered the stored copy. It also exercised three independent pages at 375 px and compared an observation with an older report lacking Active Sensing and position. The output listed those two changes. The [routing rehearsal](test_controllers249_ui.cjs) uses two inputs with the same label.

**V2 Yellow** stayed active on reloading Solo, could be turned off in Live and did not stop an active Rack capture. The test checked the simulated Solo route and cutoff across the switch. Physical Roland ports and the modified instrument outputs still need [unit-specific observations](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).

## Sound and placement

| Fixture | Result |
| --- | --- |
| Shared clock | The first late entry remained 13,142 µs into the take. A point 3,142 µs after the first strike stayed separate. |
| Kick | Two hits in one cell, an edited pitch value of 99 and all nine tracks survived the project test. The native offline Kick mix produced measurable audio. |
| Scene A at arrangement bar 3 | 7/8 at 600,000 µs per quarter for one quarter, then 300,000 for 2½ quarters. Duration was 1.350 s in all three browsers. |
| Isolated frequency estimate | A synthetic 100 Hz tone measured 100 Hz twice. The silent final window was withheld. No actual Kick recording was provided. |
| Take limits | Core tests exercise empty capture, interruption, two minutes, 16,384 events, malformed input, MIDI round trips, engine release and automation chase. |

Tests verify software behaviour, not hardware fidelity. The Rack preserves separate voices in its own take. Only a placed Kick is automatically part of song playback. Render lead-in and source edits still affect the sound.

## Timing

Sixteen local Chromium startup cases completed across cold, prepared and polling runs. Two local 7.5 s checks each received 20 of 20 markers, with no late voices or restarts. Wall minus audio was +0.7 ms for Interactive and +0.9 ms for Playback in that single run. These are clock comparisons, not acoustic latency.

The [hosted workflow](../.github/workflows/studio.yml) adds 688-voice short Interactive then Playback rehearsals on Apple silicon to the 5,504-voice long Playback then Interactive comparison, in Chromium and Electron. Length and order both change. Keep the observations separate. See [Mac results](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) and [Intel starts](https://github.com/fantuz/KORG-VOLCA-revival/issues/57). No production buffer default was changed.

## Recovery

The [Drum inventory rehearsal](../recovery/research.md) evaluates each item boundary using synthetic states. It cannot validate hardware restoration. [Windows restart diagnostics](../desktop/install_check.md) now preserve unexpected delayed denials separately from the intentionally held reader. A later snapshot cannot attribute an earlier conflict. The [Windows history](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) distinguishes synthetic tests and hosted installation runs.
