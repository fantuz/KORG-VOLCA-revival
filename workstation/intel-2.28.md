# Studio 2.28 · Intel Mac browser comparison

[Run the test](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio-intel-228.yml) · [Four passes](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51359980178/job/158677401220) · [Timing data](intel-2.28.json) · [Release job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51356483841/job/158665312476) · [Mac scheduling changes](mac-timing-2.28.md)

## Does the newer browser editor consistently improve timing?

**The same Intel Mac gave a mixed result.** Both versions played every expected marker with no restart in this comparison. In the short trials the worst residual fell from 36.576 to 16.939 ms, but the late voice count rose from two to seven. All seven came from one sustained Live passage in the first 2.28 pass. Both second passes had zero late voices.

The [workflow](../.github/workflows/studio-intel-228.yml) pins both released editor files and checks their SHA-256 hashes. It runs [2.27](https://github.com/fantuz/KORG-VOLCA-revival/commit/9e6ebb08e193a97c93cffad81d5beab70aee2ae8), [2.28](https://github.com/fantuz/KORG-VOLCA-revival/commit/9958e07495bb3dee3e0921750188e31163471c8f), 2.28 and 2.27 on the same hosted Intel Mac with Chromium 151.0.7922.34. The letters identify the first and second passes. Each pass uses the same 2.28 test driver, a fresh browser for 24 short trials in one renderer, then another fresh browser for a dense Balanced minute. Original score, audio code and scheduler come from the editor under test.

### Short trials

| Pass | Attacks / expected | Late voices | Restarts | Peak residual, ms | Median Live time to audio, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 227a | 256 / 256 | 2 | 0 | 36.576 | 223.94 |
| 228a | 256 / 256 | 7 | 0 | 16.939 | 223.93 |
| 228b | 256 / 256 | 0 | 0 | 0.295 | 203.53 |
| 227b | 256 / 256 | 0 | 0 | 0.295 | 223.19 |

Each pass has ten Live trials. Matching by workload, run number and mode order, 2.28 reached the first audio frame sooner in five of ten pairs in the first comparison and six of ten in the reversed comparison. The median paired differences were −12.85 and −23.00 ms. These are differences within pairs, so they can differ from subtracting the two medians above.

### Dense minutes

| Pass | Markers / expected | Late voices | Restarts | Peak residual, ms | Wall minus audio, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 227a | 160 / 160 | 0 | 0 | 0.295 | 394.5 |
| 228a | 160 / 160 | 0 | 0 | 0.295 | 1392.1 |
| 228b | 160 / 160 | 0 | 0 | 0.295 | 166.5 |
| 227b | 160 / 160 | 0 | 0 | 0.295 | 1844.7 |

A positive final column means the audio clock advanced less than the wall clock. The direction of the difference between versions reversed with order. Do not attribute these variations to the scheduler on this evidence. The measurements concern a hosted software audio path. Speaker and MIDI cable latency require separate measurements.

## Different results on the release machine

The [release job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51356483841/job/158665312476) used a different Intel host. It recorded all 512 expected attacks in the short trials and 480 markers in three minutes. It also caught two restarts. Both count even though the repeat comparison was clean.

### Why the Intel restarts differed

The first restart arrived on a **rest** in the short Live reference score. The desktop restart affected a **nine-voice step** in the dense Balanced minute. The new four-callback history lets us replay those exact readings with the [offline check](check_intel228.cjs). Run `node workstation/check_intel228.cjs workstation/intel-2.28.json` from a source checkout.

| Intel release observation | Chromium Live | Desktop Balanced |
| --- | ---: | ---: |
| Step that triggered restart | 11 | 103 |
| Remaining time at preceding callback, ms | 81.268 | 494.831 |
| Scheduling window, ms | 75 | 448 |
| Wall gap / audio advance, ms | 182.4 / 179.955 | 876 / 595.011 |
| Shift applied, ms | 110.687 | 135.180 |
| Minimum whole-ms window in replay | 82 | 495 |
| Time left for the following step on return, ms | 26.313 | 49.820 |

In the Live replay, preparing the rest one callback earlier leaves time for the next marker. At a common setup cost of 26 ms it fits. At 27 ms it misses. In the dense example the next step has 21 voices including the marker. At 49 ms all fit. At 50 ms the 11 voices that should start on the grid are late. This replay holds the recorded callback times fixed. Moving nine voices earlier could itself alter those times. The two larger windows are sensitivity tests. Studio 2.28 does not use them.

In a separate Intel Chromium dense minute, four voices at step 387 were late after a 580.8 ms callback gap. The reference minute had one late marker at step 409. Neither triggered a restart. In short Live tests, the desktop also had three late voices in a sustained pass. Its probe timings stayed within 0.295 ms. Probe timing alone can miss a late backing part.


Follow [Intel scheduling](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and [clock recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/170). A useful next test is to prepare silent steps earlier without committing new audible notes and measure which last-moment edits still play on time.
