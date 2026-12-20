# Why a second probe can go uncounted

**Delaying the first note alone reproduced both missed detections in Studio 2.16’s offline renderer.** The second note still produced signal. The detector needs 100 ms between qualifying samples to count a fresh attack. The first note’s tail took up enough of that interval to prevent a second count.

## What the two Intel runs recorded

| Archived take | First note shifted | Attacks | Probe 2 WAV peak | Probe 2 WAV separation | Worklet clock jumps |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Studio 2.15 Chromium](../docs/studio-2.15/Hosted-2.14-vs-2.15.json) · Sustained, Live first, run 4 | 153.370 ms | 19/20 | 0.039307 | Unknown | 57 |
| [Studio 2.16 desktop](../docs/studio-2.16/Hosted-2.15-vs-2.16.json) · Dense, Balanced first against Stage, run 1 | 141.932 ms | 5/6 | 0.046509 | 91.950 ms | 12 |

Both captures had matching recorder and WAV lengths. Only probe 2 lacked a matched attack. The next detection belonged to probe 3. The 2.16 upstream meter also saw signal without a distinct onset. Studio 2.15 saved neither the separation nor the meter reading. Its gap remains unknown.

## Controlled replay

The [offline test](test_probe_spacing_ui.cjs) renders the marker score with [StudioMix](mix.js) in muted Chromium. Each score gets a zero-shift control and a second render that moves only the first source by its archived shift. The second source stays at 287.5 ms. Gates, velocities, mixer, later deadlines and the [attack detector](benchmark.js) stay unchanged. The renderer produces a continuous stereo WAV at 44.1 kHz without a real-time scheduler, recording worklet, background band or injected frame jumps.

| Synthetic render | Source spacing | Threshold sample distance | WAV separation | Attacks |
| --- | ---: | ---: | ---: | ---: |
| Sustained control | 287.500 ms | 10,375 frames | 235.261 ms | 20/20 |
| Sustained with 153.370 ms shift | 134.130 ms | 3,559 frames | 80.703 ms | 19/20 |
| Dense control | 287.500 ms | 10,375 frames | 235.261 ms | 6/6 |
| Dense with 141.932 ms shift | 145.568 ms | 4,041 frames | 91.633 ms | 5/6 |

These results used Studio 2.16 and Chromium 151.0.7922.34 on Windows. The test measures the distance from the last sample at or above 0.002 full scale before the second source to the first such sample in its 60 ms window, on either channel. The short JSON field `wavQuietMs` caps that look-back at 100 ms. The test reads PCM separately to show the full distance in the controls.

At 44.1 kHz, a fresh attack requires **4,410 frames**. Both shifted renders fell short. Both retained a peak of 0.046326 in the second window. Studio kept each result incomplete and left probe 2 unmatched.

## Repeat the check

With Playwright and Chromium available, run from the project root against the 2.16 build.

```console
node workstation/test_probe_spacing_ui.cjs studio.html
```

The command reads the two linked archives and prints one JSON line per score with separate `archived`, `control` and `shifted` observations. Keep this synthetic output separate from timing measurements. Exact sample positions may vary across renderer versions.

The experiment shows that the recorded first-note shifts are sufficient to reproduce the count shortfalls under these conditions. It cannot reconstruct the original audio, explain why the first notes ran late, establish which clock changes mattered, or measure what came out of the speakers. [Issue #203](https://github.com/fantuz/KORG-VOLCA-revival/issues/203) tracks the remaining investigation. See [the timing guide](benchmark.md#investigate-a-missing-opening-attack) for reading a new take.
