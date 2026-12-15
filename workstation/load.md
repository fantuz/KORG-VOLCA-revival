# Timing under sustained load

**Studio 2.1 · [Launch Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Timing controls](latency.md) · [Mac investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/57)**

## Compare the browser and desktop app

1. Stop transport and recording, disconnect MIDI and open **MIDI → Timing**. Choose **Sustained · 4 bars**. The score is generated locally and monitored silently.
2. Run one pair, then try three alternating pairs. Keep the window visible. Allow about 17 seconds for one pair or 51 seconds for three. **Cancel** discards the unfinished run.
3. **Save results** preserves the measurements without the audio. Repeat on the same machine, output device and power setting. Keep idle and busy results separate.
4. Compare the number of captured notes first, then late voices, missed steps and restarts. Check the worst deviation from the median offset across the whole take. A restart can shift several notes even when every attack is present.

Each mode plays 56 steps in 7.5 seconds on one audio clock. A metered mixer plays the [dense arrangement](benchmark.md) four times for 668 voice setups across 23 parts. A separate recorder captures five Bass markers per bar. The last marker of the short test is omitted in each repeated bar to leave enough quiet time before the next downbeat. Studio matches all 20 attacks to one offline render. A single median across the take keeps drift between bars visible. Reference and Dense retain their original six markers for comparisons with earlier releases.

## What changes while playing

Two scheduler wake gaps of at least 50 ms ending within one second, with at least one gap of 96 ms or more, can exhaust the previous 112 ms window. Studio temporarily prepares Live or Balanced steps up to 208 ms ahead. Protection covers one more interval between those wakes plus one ordinary timer period, capped at one second. Further qualifying delays can renew it. At the next timely wake after expiry the usual [scheduling rules](latency.md) apply. Stage retains its 400 ms window.

**Edit early during repeated stalls.** A change to a step that Studio has already prepared can take effect on the next pass. The first-note lead, four-step budget per wake, live input and external MIDI clock behavior stay unchanged. The status line and saved `burstGuards` count entries into this temporary mode. The count excludes renewals. A long gap can still cause a miss before protection starts or after it ends.

## Reproduce the comparison

From a checkout with Node, Playwright and Chromium installed, run the commands below. Choose a fresh JSON filename each time. The browser probe observes the machine as it is. Only the Node test introduces simulated timer delays.

```sh
node --test workstation/test_latency.cjs workstation/test_benchmark_units.cjs
node workstation/test_benchmark.cjs studio.html --browser=chromium --sustained --runs=3 --require-audio --json=load.json
node workstation/timing_summary.cjs load.json sustained
```

The [deterministic test](test_latency.cjs) alternates the [123.5 and 176.2 ms gaps](https://github.com/fantuz/KORG-VOLCA-revival/issues/57#issuecomment-7725195032) on an invented schedule. Each take has eleven gaps beginning 600 ms apart. The first gap moves from 0 to 560 ms in 40 ms increments. Each profile covers 15 takes and 840 steps. The model allows 2 ms per step for setup. Both passes use the same tempo map, dense-step protection and transport restart rules. The first disables the repeated-gap extension alone.

| Profile | Late steps before → after | Restarts before → after | Steps queued more than 112 ms early before → after |
| --- | ---: | ---: | ---: |
| Live | 27 → 12 | 4 → 3 | 395 → 667 |
| Balanced | 22 → 7 | 0 → 0 | 396 → 667 |
| Stage | 0 → 0 | 0 → 0 | 825 → 825 |

The last column shows the cost in edit responsiveness. These simulations describe one pattern of repeated gaps. They cannot predict a host’s actual load, external MIDI timing, speaker latency or the reliability of a live set.
