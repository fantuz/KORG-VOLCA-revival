# Studio 2.29 · Opening chords, Live starts and silent steps

## Choose the timing mode

Choose **Balanced** for a dense arrangement. Choose **Live** for a shorter delay when starting and editing parts. In a new audio session, wait for playback to begin before judging the result of an edit. Earlier scheduling can move a last-second change to the next pass.

| Situation | Response in 2.29 | What stays unchanged |
| --- | --- | --- |
| A cold local Balanced start with at least eight audible attacks | During steps two through five of that opening, an upcoming chord of eight or more attacks can use the 208 ms queue. The existing roll and longer stall protections take priority. | Sparse intervening steps keep their normal window. A scene change, launch, MIDI route, note entry or overdub ends the opening reserve. |
| A cold local Live start | A single silent sample can wake the transport at its audio clock threshold. At most three timer waits can shorten from 8 to 4 ms during the last 12 ms. | The clock still has to reach 40 ms for a dense opening or 60 ms for a sparse one. The corresponding 44 or 24 ms lead gives the same minimum 84 ms of audio time. Play does not start a recording. |
| Live has already raised its window to 75 ms after a warning | Studio can read a rest within 112 ms. It checks the current lanes again immediately before reading. | It never applies this extension to the next sounding note. A pending launch, bar boundary, active click, MIDI route, overdub or ongoing clock correction prevents it. |

These policies work in the same scheduler in the web and desktop editors. Stage keeps its existing settings. MIDI input and output still require separate measurement.

## Why measure backing voices?

In the [2.28 Apple silicon job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158716288832), all six markers arrived in a short Chromium Balanced trial. Eight backing voices on step four were still late. The [saved incident](timing-2.28.json) shows a 166.7 ms timer gap and a margin of −26.5 ms to the step. The worst voice margin was −37.167 ms.

The [offline replay](test_mac229.cjs) uses those numbers and the actual step offsets. It assumes audio and wall time advance together, a 54 ms earlier wake activates the 112 ms window, and the nine backing voices finish together 10.667 ms after entering step four. Those details were unavailable in 2.28. Across 20 polling phases, the model reproduces eight late voices with the old queue and zero with the new one. This result depends on the assumed delays.

In **Timing**, check late voice setups alongside the attack count. A short probe with misses saves `lateHistory` in the JSON. It groups late voices on the first eight affected steps, including the minimum margin and up to four preceding scheduler readings per step. A wake can prepare several steps. Its margin is to the next unread step at that wake. This history contains no notes, device identifiers or audio. Older reports lack these readings. The short probe also counts opening chords and early rests in `earlyChordSteps` and `restCoverSteps`. The minute report format is unchanged.

## Intel startup and playback

The [2.28 Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51367435780/job/158716288052) included ten Live trials per engine. Separate phase medians help locate the startup wait. They do not add up to an end-to-end median.

| Live startup phase, ms | Desktop median | Chromium median |
| --- | ---: | ---: |
| Create audio context | 34.25 | 5.80 |
| Build graph | 19.30 | 9.25 |
| Wait for audio clock | 156.25 | 126.10 |
| Arm probe recorder | 0.40 | 0.30 |

The new wake can reduce time spent waiting for a timer after the clock reaches its threshold. It cannot make a stopped audio clock advance or shorten context creation. The first frame in a software recording does not establish speaker latency.

The [earlier Intel Live restart](intel-2.28.md) occurred on rest 11. The offline test starts with a Live timing warning and feeds the four measured callbacks to the actual scheduler. It reproduces the 110.687 ms shift with ordinary rest handling. Reading through that rest leaves 26.313 ms before the next marker. The marker fits with 26 ms of setup time. The separate nine-voice desktop restart at step 103 is outside this change.

## Repeat the checks

From a source checkout with Node.js, run the deterministic checks first. The last two commands also require Playwright and Chromium.

```console
node --test workstation/test_mac228.cjs workstation/test_mac229.cjs
node workstation/check_intel228.cjs workstation/intel-2.28.json
node workstation/test_benchmark.cjs studio.html --browser=chromium --matched-mac --observe
node workstation/test_first_audio_ui.cjs studio.html --live
```

Use the same score, run number, mode order and sample rate for comparisons. Keep [backing deadlines](https://github.com/fantuz/KORG-VOLCA-revival/issues/274), [Intel stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and [wall clock drift](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) separate.
