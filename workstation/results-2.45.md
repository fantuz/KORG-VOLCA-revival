# Studio 2.45 checks

[Playing guide](guide-2.45.md) · [2.44 baseline](results-2.44.md) · [Combined runs](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml) · [Release and hosted results](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.45.0)

## Playing

The local Windows suite passed 711 Node tests, 158 Python tests and all seven Chromium version comparisons. The Python installation cases use temporary files and simulated failures. Hosted package installation, Mac timing and public file verification are reported separately on the release and issue threads.

The [sample comparison](test_solo245.cjs) split two-bar Keys and BEATS performances into sequencer packets. At 44.1 and 48 kHz the peak absolute difference between the sum of the strips before the mixer and the Solo preview was below 0.00001. The cases cover a note held across a scene, two simultaneous drums, a mute cut, a sample, changing controls and a tempo change. Seek tests start with the preceding patch, drum mask or held keys. A discontinuous restart does not reconstruct earlier effects.

The [browser check](test_solo245_ui.cjs) used synthetic MIDI and fixed gesture times on the capture page. Playback used real Web Audio with the destination muted. Original take data survived the round trip. Each four-bar performance had 16 mapped changes and one panel edit.

| Browser on Windows | Keys mix peak | BEATS mix peak | Checks on both takes |
| --- | ---: | ---: | --- |
| Chromium | 5,263 | 8,406 | Live meter, 75% loop, stereo and group WAV, dry stems |
| Firefox | 5,099 | 7,928 | Live meter, 75% loop, stereo and group WAV, dry stems |
| Edge | 5,263 | 8,406 | Live meter, 75% loop, stereo and group WAV, dry stems |

Peak values are absolute 16-bit PCM samples. Within each browser, group and mix peak and rolling checksum agreed for a single isolated instrument. Freezing controls or reverting to Studio sound changed the checksum. The test opened each group WAV in the ZIP and found audio only in the expected group. Different browsers can render different samples.

### Long stems

An additional eight-bar check exposed a packet left in the queue after exactly 64 steps. Starting a fresh offline context could then silence the second block. Studio retires the packet at its final sample and retains the instrument state. In Chromium and Firefox, an eight-bar pass at 137 BPM with a subsequent tempo change matched two consecutive 64-step blocks to better than 0.000001 across 640,915 stereo frames for each instrument. This test now runs with the browser checks.

## Timing

The [controlled Chromium test](test_reserve245_ui.cjs) simulates two 12-voice groups with 45 ms of main-thread work each. A marker is due 550 ms ahead, then the main thread stalls for 675 ms. The disabled case clears only the extra scheduling allowance. Each row also timestamps a synthetic event immediately before blocking and dispatches it on return.

| Order | Extra scheduling | Marker offset | Audio time during stall |
| --- | --- | ---: | ---: |
| 1 | Off | +130 ms | 677.3 ms |
| 2 | On | 0 ms | 680.0 ms |
| 3 | On | 0 ms | 669.3 ms |
| 4 | Off | +130 ms | 680.0 ms |

These observations are from one Windows host. Earlier scheduling protects audio already known to Studio. A live input handler still waited about 675 ms. See [Intel and dense runs](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and [Mac clocks](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) for paired continuous rehearsals. Keep all misses, restarts and zero-use trials. A run with no extra read cannot measure its effect.

## Recovery

Chromium and Firefox read reviews v1–5 and detected 500 ms outside a monitored interval. Unit tests reject invalid divisions, reversed bounds and channels outside 1–16. The [manual review](../recovery/research.md) separates observed settings from firmware claims.

In the [first validation run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53089319166/job/164396926139), the previously installed 2.44 executable remained busy through 20 probes after the controlled reader closed. This was a fresh refusal at the final reopen. The owner remains unknown. Subsequent builds retain a separate set of late observations and the saved project status without relaxing that deadline. The run was stopped after this failure and the long-stem finding. It produced no release.

The Windows driver separately records an installation error, failed pre-launch check or launch failure, and the saved project digest status. Tests cover changed, preserved and unreadable files. A controlled reader exercises the pre-launch guard on disposable Windows hosts. Follow [Windows results](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) and [physical evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/15). No device or programmer was involved.
