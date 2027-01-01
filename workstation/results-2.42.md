# Studio 2.42 · What we measured

[Play Keys](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) · [Guide](guide-2.42.md) · [Local measurements](observations-2.42.json) · [Native results and downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.42.0) · [Release tracker](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)

These tests ran on Windows with muted output and simulated input. The local suites passed 690 JavaScript and 151 Python tests. The release report records hosted results separately. Use the [development instructions](../DEVELOPMENT.md#studio-242) to repeat the checks.

## Playing

Chromium and Firefox exercised three instruments across five window sizes each. Each run covered two input replacements, including a changed ID, a channel change with the pedal down, a suspended audio context, a fresh note after resume and a patch round trip. The [Keys tests](test_keys242.cjs) also cover a fourth held key, shared releases, ring modes, detune, echo decay and Panic.

The [timing probe](../monotribe/test_solo_timing_ui.cjs) logged 16 attacks and 16 releases in each of nine runs. Each cell shows the largest difference in frames between the input handler's audio clock and the first signal over the threshold.

| Instrument | Chromium | Firefox | Edge |
| --- | ---: | ---: | ---: |
| Keys | 512 | 512 | 512 |
| Bass | 3 | 3 | 512 |
| MONOTRIBE | 512 | 512 | 2 |

All 144 attacks and releases were distinguishable. At 48 kHz, 512 frames span 10.67 ms. A release includes the envelope tail and the detector’s 15 ms quiet period. Keys used a short dry gate so echoes would not join successive pulses. The page clock can advance in blocks. This does not establish end-to-end MIDI latency, device sleep behaviour or speaker timing.

## Sound

At 48 kHz, the [level comparison](../keys/measure242.cjs) measured 0.207313 RMS with Warmth 47 and 0.207316 for the matched dry triangle. At 100 the pair measured 0.213417 and 0.213412. The six absolute differences at 44.1, 48 and 96 kHz stayed under 0.001 dB for this steady tone. Transients and other timbres can sound louder or quieter.

With Bass Slide at 46, a connected change of +12, +7, −12 or +2 semitones reached 90% of the interval in 127.5 ms at 48 kHz. Each detached attack started on the new pitch. This measures an internal pitch control. Both analog comparisons remain uncalibrated against physical instruments.

## Show timing

Two deliberate interruptions of 300 and 293 ms target bars 23 and 139 in a nine-song, 172.5-second rehearsal. The [paired test](test_shifts242_ui.cjs) starts each interruption approximately 270 ms before the bar. A preliminary pair targeted 330 ms before the bar. Each row includes 7,404 voices, 99 boundary edits and 144 bars.

| Firefox 153 · target lead | Prepare opening | Longest poll gap | Total shift | Late voices | Wall time |
| --- | --- | ---: | ---: | ---: | ---: |
| 330 ms | Off | 311 ms | 0 ms | 0 | 172.869 s |
| 330 ms | On | 306 ms | 0 ms | 0 | 172.859 s |
| 270 ms | Off | 308 ms | 244.667 ms | 0 | 173.277 s |
| 270 ms | On | 300 ms | 0 ms | 0 | 172.861 s |

Every bar rendered at its scheduled frame. The unprepared run shifted its target by 130.667 ms at bar 23 and another 114 ms at bar 139. The prepared run held the original targets. The preparation option changes both the opening and the rolling lookahead for a fixed show. The live sequencer and external MIDI scheduling remain separate. A single pair cannot predict how often a browser will stall.

## Recovery

- [Keys evidence](../recovery/research.md) separates panel observations, incoming controls and recorded motion across eight slots. Earlier reviews retain unknown fields. No physical recovery or flash write was attempted.
- [Windows recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) checks a reader at the final copy block and during source verification. Keep original snapshots when retrying. The historical Setup lock owner remains unknown.
- Both Mac jobs are enabled for the combined release. The [run history](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml) includes the installation logs. Desktop packages lack publisher signatures and Apple notarization.
