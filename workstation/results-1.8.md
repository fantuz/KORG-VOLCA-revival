# Studio 1.5 through 1.8 on the same computer

[Raw timing pairs](comparison-1.8.jsonl) · [Offline WAV and stem measurements](renders-1.8.json) · [Run the comparison](../DEVELOPMENT.md#studio-18-checks) · [Complete 1.7 study](results-1.7.md)

**Live preserved the improvement first seen with Studio 1.6.** Across four runs per version in Chromium 151.0.7922.34 on Windows x64, its largest timing deviation was 0.245 ms in 1.5 and 0.056 ms in each later version. The new [Stage mode](stage.md) helped when the test explicitly withheld timer callbacks. Its longer start lead makes it best suited to a prepared performance.

## Same six notes, same browser

The [comparison runner](compare_versions.cjs) reads each released HTML file directly from Git, checks it against its Pages copy, and records the SHA-256 for every trial. All versions ran sequentially in a single muted browser process. Each pair used a fresh page and new audio contexts. Release order and the first mode reversed on alternate passes. The 7/8 score, six Bass attacks and tempo changes were the same across all versions. Each row summarizes four Balanced and four Live recordings. Every recording contained all six attacks. No step deadline was missed in this group.

| Studio | Live start lead | Median Live offset | Worst Live deviation | Worst Balanced deviation |
| --- | ---: | ---: | ---: | ---: |
| [1.5](https://github.com/fantuz/KORG-VOLCA-revival/tree/3edeaa4) | 12 ms | 11.991 ms | 0.245 ms | 0.268 ms |
| [1.6](https://github.com/fantuz/KORG-VOLCA-revival/tree/49488c0) | 24 ms | 24.003 ms | 0.056 ms | 0.276 ms |
| [1.7](https://github.com/fantuz/KORG-VOLCA-revival/tree/70b3a08) | 24 ms | 24.003 ms | 0.056 ms | 0.268 ms |
| 1.8 | 24 ms | 24.003 ms | 0.056 ms | 0.268 ms |

The median offset is the median of each take’s median attack offset against its offline reference. Deviation is the largest absolute difference from that take’s median. A lower deviation means more consistent spacing. The first note in 1.6 and later is intentionally scheduled 12 ms further ahead on a new clock. Later Live starts on that clock still use 12 ms. These are software recordings. They exclude physical MIDI, device buffers and speaker latency.

## Dense passage and delayed callbacks

Only 1.7 and 1.8 have the dense workload. Each take runs 167 additional voices on a second mixer across all 23 parts. The six reference attacks stay isolated. In four pairs per version without injected delays, both versions recorded every note on time. Live’s largest deviation was 0.056 ms in 1.7 and 0.053 ms in 1.8. Balanced reached 0.276 ms in both. This small difference in Live needs more repetitions before drawing a conclusion.

For 1.8 we ran another eight dense pairs with Balanced and Stage. During the last four pairs the test driver withheld just the scheduler’s callbacks for at least 326.8 ms after roughly 190 ms of playback. The measured intervals between callbacks were 339.5–341.1 ms. This models a late callback at a specific point in the score. It does not suspend the audio engine or reproduce the unknown cause of [the original Chrome stall](https://github.com/fantuz/KORG-VOLCA-revival/issues/57).

| 1.8 dense test | Start lead | Late steps | Restarts | Markers | Worst deviation |
| --- | ---: | ---: | ---: | ---: | ---: |
| Balanced, ordinary | 35 ms | 0/56 | 0 | 24/24 | 0.276 ms |
| Stage, ordinary | 100 ms | 0/56 | 0 | 24/24 | 0.266 ms |
| Balanced, delayed | 35 ms | 4/56 | 4 | 24/24 | 243.425 ms |
| Stage, delayed | 100 ms | 0/56 | 0 | 24/24 | 0.266 ms |

Balanced recovered by shifting later notes in each delayed take. Counting attacks alone would have missed that shift. Stage had already queued those notes. The cost is that an edit or scene cue can miss a queued event. [Deterministic tests](stage.md#what-the-gap-test-shows) also cover 82 gap positions across two tempo maps. A 500 ms gap exceeded Stage’s protection. Test the actual set before relying on a profile.

## Render repeatability

Three passes per version produced 12 stereo reference WAVs and 276 individual stems in a separate offline test. All six attacks were detected at exactly the same frame positions in all 12 reference WAVs at 44.1 kHz. In the reference exports and all 23-stem comparisons, the largest difference was one count in 16-bit PCM. Stems 1, 4 and 5 sometimes differed. Their first nonzero frames stayed fixed. Keep the final WAV for exact reuse. [Read the render method](render_compare.md).

The raw timing series has 32 pairs and 384 detected markers. The [summary tool](timing_summary.cjs) separates versions, workloads, comparison modes and injected gaps. The comparison is a small local sample. Do not pool it with the separate hosted desktop tests or use it to rank operating systems.
