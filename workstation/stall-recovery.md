# Replaying a long scheduler gap

During a [Studio 1.9 desktop test on a hosted Apple silicon Mac](https://github.com/fantuz/KORG-VOLCA-revival/issues/57#issuecomment-7718537618), the Live scheduler recorded a 176.2 ms wake interval and an 85.333 ms missed deadline. Its six recorded attacks fell in two groups. The last three shifted by about 97 ms relative to the first three. A slower initial start would leave that later gap unaddressed.

## What changes during a roll

Studio 2.0 counts voice setups on each internal step, including retriggers. When Live or Balanced reaches the sixteenth setup, it prepares upcoming steps up to **208 ms ahead** for three on-time steps. This allows 176 ms for a delay, 20 ms for a Balanced timer interval and 12 ms of margin. A second dense step renews protection. The scheduler still queues at most four steps per callback.

This can make an edit miss an already prepared step. Sustained dense playback can keep the wider window active. Watch **MIDI → Timing** for the temporary window and edit early. The usual [start leads](latency.md), pad and MIDI input monitoring, external clock following and [Stage](stage.md) stay unchanged. Stop still clears queued output and releases voices when the application can process it.

## Reproduce the comparison

Run `node --test workstation/test_latency.cjs workstation/test_benchmark_units.cjs` from the repository root. The [simulation](test_latency.cjs) uses the [dense fixture](benchmark.md) of 167 background voices and six markers. It models 2 ms of setup per step and injects a single 176.2 ms gap after each of 41 possible callbacks between 0 and 1,600 ms, spaced 40 ms apart. Each position starts a fresh take. The comparison disables only the new extension.

| Profile | Late steps before | Late steps now | Re-timings before | Re-timings now |
| --- | ---: | ---: | ---: | ---: |
| Live | 40 | 28 | 24 | 16 |
| Balanced | 32 | 21 | 13 | 8 |
| Stage | 0 | 0 | 0 | 0 |

A separate Live trace inserts the delay at 933.133 ms. This placement reproduces the 85.333 ms miss at step eight and the ensuing 97.333 ms shift. With the extension, step eight is already prepared and 39.667 ms remain before step nine. The final attack stays on the original schedule. Studio 1.9 lacked the exact callback timestamps, so this is one plausible placement. Gaps outside the protected passage still cause misses.

## Check your system

Disconnect MIDI, stop transport and choose **MIDI → Timing → Dense**. Compare Balanced with Live, then with Stage. Save the results and repeat on the same output in the browser and desktop preview. In the JSON, `longestWake.marginMs` shows whether the next deadline had already passed at the longest gap. Compare `denseGuards`, late steps, re-timings and recorded attack times. A large wake interval can fall between deadlines or after all steps have been submitted.

These checks measure scheduler behavior and internal audio. Physical MIDI delivery, speaker latency and the frequency of host stalls need independent observations.
