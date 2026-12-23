# Rehearse linked Monotribes in a browser

Run the short check after changes to playback, timing, MIDI routing or recording. The long run repeats the same musical checks across 40 complete loops and adds small competing tasks on the browser’s main thread.

```console
node monotribe/test_rehearsal_ui.cjs
node monotribe/test_rehearsal_ui.cjs --long
```

Use the repository’s Playwright setup with Chromium installed. Both commands use `docs/monotribe.html` offline by default. Append a page URL to check a specific build. Each run prints JSON to standard output and exits unsuccessfully on a failed check. The browser is muted. A temporary browser profile and simulated MIDI ports keep the rehearsal separate from the player’s projects and devices.

## What plays

The test uses a 32-position Link pattern with eight positions per turn. A plays a sustained 220 Hz tone and B plays 880 Hz. This leaves a measurable change in both pitch and amplitude at each handoff. The recording tap takes the mixed backing after the gain ramps, excluding live monitoring.

| Stage | Short | Long | Checks |
| --- | ---: | ---: | --- |
| Internal clock | 2 loops | 16 loops | Send 24 pulses per quarter at 192 BPM. Record a timed note into Flux A. Keep MIDI running through the render. |
| External clock | 3 loops | 16 loops | Follow 192, 156 and 216 BPM. Long mode adds 180 BPM and repeats this four-tempo sequence four times. Record CC11 on B. |
| Clock loss | One partial turn | One partial turn | Stop pulses halfway through another A take. Wait for the watchdog to stop playback. Check that the partial take was discarded and the previous take survived. |
| Continue | 2 loops | 8 loops | Locate at position nine with a song position pointer and Continue. Start on B, return to 192 BPM and keep clock output disabled. |

Long mode adds about 6 ms of main-thread work every 350 ms during playback. For a separate check of slower backing preparation and worker cancellation, see the [overdub stress test](overdub.md).

## Local rehearsal results

One long run on Windows x64 used Node 24.24.0, Playwright 1.62.1 and muted headless Chromium at 48 kHz. The test identified all 160 turns correctly, captured 4,906,624 samples without a missed block, and observed no clock echoes. The simulator produced one MIDI Start and one Stop during the internal run. The external sequence covered 15 tempo changes before clock loss. All timing values below are in milliseconds.

| Stage | Turns | PCM handoff error, p95 / peak | MIDI attack error, p95 / peak | First PCM | First MIDI | Longest near-silence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Internal clock | 64 | 0.417 / 0.792 | 5.131 / 5.437 | 0.021 | 0.900 | 0.021 |
| External tempo changes | 64 | 12.521 / 16.313 | 9.552 / 13.409 | 21.188 | 16.167 | 0.042 |
| Continue on B | 32 | 6.500 / 8.146 | 8.213 / 8.312 | 9.729 | 4.600 | 0.042 |

The internal clock requested 3,075 pulses. Absolute interval error was 0.360 ms at the 95th percentile and 0.652 ms at peak. The Flux note started at tick 50 and lasted 46 ticks. CC11 landed at ticks 48 and 96. The final interrupted A take left both recordings intact.

A second long run passed all 160 turns and explicitly checked that Continue reused the 180 BPM backing before switching to 192 BPM. Its external PCM handoff error was 9.813 ms at the 95th percentile and 10.313 ms at peak. Internal clock interval error was 0.373 ms at the 95th percentile and 0.979 ms at peak. The longest near-silence again measured 0.042 ms.

**A restart finding.** An early short run exposed synchronous rendering when Continue arrived at a different tempo. The first MIDI attack took 23.767 ms. The player now reuses the previous backing at a corrected rate and prepares the new tempo in a worker. A repeat of the short run started with the cached 216 BPM buffer, switched to 192 BPM and delivered its opening MIDI attack in 5.000 ms. These are individual observations. For further timing work, isolate incoming pulse delivery from the player’s response. In the long run, the synthetic source itself delivered some pulses up to 12.779 ms late.

## Reading a result

- **PCM phase** measures the minimum 1 ms energy window within 105 ms of each expected handoff. Each turn also needs the expected pitch range in its middle. The internal reference follows the scheduled audio start time, so the opening measurement excludes loading and the Play button delay. External timing follows the simulated pulse timestamps mapped onto the audio clock. The first sound is measured separately using an amplitude threshold of 0.0001.
- **MIDI attack phase** compares the closest scheduled Note On for the expected unit with each reference. The report separates the opening attack from later handoffs. **Clock interval** compares consecutive requested F8 timestamps with the nominal pulse interval. An output call can schedule a future message, so the total includes any lookahead queued at Stop.
- **Maximum silence** counts consecutive samples below an absolute amplitude of 0.000001, from the first audible sample until shortly before the end. Missing analyser samples fail the check. The test expects sustained tones throughout. A musical rest in a different project would make this rule inappropriate.
- **Recording** checks a Flux onset and gate of 48 ticks each within eight ticks. The two CC11 values on B must land at ticks 48 and 96 within five ticks. The saved A take must remain identical after the interrupted pass.

| Project acceptance check | Internal | External |
| --- | ---: | ---: |
| PCM handoff error, 95th percentile / maximum | <5 / <10 ms | <35 / <75 ms |
| MIDI attack error, 95th percentile / maximum | <10 / <80 ms | <30 / <80 ms |
| Opening audio and MIDI error | <75 ms | <75 ms |
| Longest near-silence after onset | <1 ms | <1 ms |
| F8 interval error, 95th percentile | <3 ms | No clock echo |
| F8 phase error at turn starts, maximum | <14 ms | No clock echo |

These are regression limits for this sustained probe. External tests allow more time for pulse delivery and tempo estimation. Check `inputDelivery` if external timing degrades. If only the opening is late, check whether the player rebuilt a backing synchronously at Continue. If the clock stays steady but the PCM handoff moves, inspect buffer scheduling and the tempo transition.

The measurements describe a browser audio graph and requested MIDI timestamps. They cannot establish physical MIDI latency, audio interface performance, a calibrated offset or hardware recovery.
