# First audio after an idle period or interruption

In Studio 2.11, a stopped transport can reuse a running audio clock.
After an interruption, choose **Restore audio**, then start playback or
recording when ready. Recovery builds a new clock and leaves the transport
stopped. Reconnect MIDI separately. Save a partial recording before
starting another take.

[All measurements](resume-2.11.json) · [Browser test](test_resume_ui.cjs) ·
[First-start rules](startup.md) · [Interruption checks](test_audio_health_ui.cjs)

## How soon did the first note arrive?

After five seconds idle, the first note took **41.5–42.3 ms** across
12 starts. Fresh starts in a new editor ranged from **244.3 to 598.6 ms**.
After an interruption, measure the time spent restoring audio as well as
the next click. The median elapsed time from Restore audio to the first
signal was **432.3 ms**, including the test’s delay before the second click.

These timings use the [first Studio 2.11 development build](https://github.com/fantuz/KORG-VOLCA-revival/commit/5de99ea),
before the metronome and stale MIDI fixes. The [seven-editor
comparison](continuity-2.11.json) used the revised build. Each table entry
is the median of three observations in milliseconds on Windows with
headless Chromium 151.0.7922.34 at 48 kHz on 20 December 2026. The test
completed all 12 cases and 36 starts.

| Balanced opening | Button | Cold | After idle | After restore | Restore click to first audio |
| --- | --- | ---: | ---: | ---: | ---: |
| Sparse | Play | 266.2 | 41.8 | 104.5 | 419.4 |
| Sparse | Record | 436.2 | 42.2 | 104.8 | 339.4 |
| Dense | Play | 453.0 | 41.5 | 197.9 | 496.3 |
| Dense | Record | 395.8 | 42.0 | 196.7 | 445.1 |

The first three measurements start at the **Play** or **Record set**
click. The last column starts at **Restore audio**. It includes opening
the audio device, waiting for the clock to progress, the browser test’s
delay before its next trusted click, and the subsequent start. In a real
set, the player decides how long to wait before clicking.

Across all cases, the recovery banner closed a median 191.7 ms after the
Restore audio click. The delay until the next automated click ranged
from 61.8 to 229.6 ms. The restored clock had already begun advancing
during that gap. This accounts for part of the shorter wait from the
next click. The full recovery time ranged from 306.2 to 720.7 ms.

After idle, all 12 starts reused the same clock, skipped the startup
wait and reserved 35 ms to schedule the first note. Actual time between
Stop and the next click ranged from 5.06 to 5.24 seconds. All 12 cold and
12 restored starts met the steady-clock test, with 35 ms of scheduling
lead for the sparse fixture or 128 ms for the dense one. Studio and the
independent observer agreed on the first signal frame for all 18 Record
starts. The estimated click-to-audio times differed by up to 1.4 ms
because the two estimates take their timestamps at different points.

## What the script does

Run from the repository root with Node, Playwright and Chromium installed.

```sh
node workstation/test_resume_ui.cjs studio.html --runs=3 --idle-ms=5000
```

The script rotates the order of four cases between repetitions. Each
case uses a fresh browser context with no persistent profile. It blocks
network requests, fails on MIDI access and mutes the speakers. Chromium
stays open throughout. The sparse fixture starts with one short Bass
note. The dense fixture uses layered synths, percussion and a generated
sample. Both come from [Studio’s timing tests](benchmark.js).

1. Start a newly opened editor with a trusted click. Detect the first
   master signal on a separate, silent AudioWorklet branch and stop.
2. Leave the same audio clock running with transport stopped. After the
   idle wait, start with the same button. During recording, collect at
   least three complete chunks before interrupting the context.
3. Call `AudioContext.suspend()` during the second start. Wait for Studio
   to discard the interrupted context, stop playback and expose recovery.
   For Record, check that a partial take is offered. Click **Restore audio**
   and verify that the transport stays stopped until the next trusted
   click. Record trials confirm replacement of the temporary partial take.

The test checks the score after each start, requires an initial silent
quantum and compares the first frame of each recording with the independent
observer. A failed trial produces an error row and a failing exit code.
Each printed line describes one case. The JSON download combines those
lines in run order. Additional runs can use `--runs=1` through `--runs=10`
and `--idle-ms=1000` through `--idle-ms=60000`.

## Read the timings

- **armMs** measures elapsed time from the trusted click to the start of
  scheduling. **clock** reports the [startup checks](startup.md) and
  **leadMs** is the scheduling time reserved for the opening.
- **audioMs** adds the audio-clock time from transport arming to the first
  stereo sample reaching 66 on a 16-bit scale in either channel. **noticeMs**
  tracks elapsed time until the main thread receives that sample’s notice.
  **recordEstimateMs** is Studio’s own estimate when recording.
- **idleMs** measures the Stop click to the second start. **restoreMs**
  measures Restore audio to the recovery banner closing. **nextClickMs**
  measures the gap from there to the next Play or Record click. The last
  column above takes the median of the per-case sums of these last two
  durations and restored **audioMs**.

This is a short foreground idle and a deliberate Web Audio suspension on
one host. Physical sleep, device removal, browser background policies,
speaker and MIDI latency, desktop applications and other platforms need
separate tests. Cold means a new Studio page in an existing browser.
Instrumentation, browser automation and other work on the host all affect
the numbers. The same button always runs cold, idle and restored in
that order, so caches may also influence later starts.

The standalone editor at commit `5de99ea` used for the timings had SHA-256
`b1cc85a8383ecce647b8bfadc70d1754878a521f155406b2b72f657b722a55c5`.
