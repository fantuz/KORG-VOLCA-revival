# Studio 2.30 · What happens inside a dense step?

For a layered passage, try **Balanced**. For immediate editing, try **Live**. To inspect a timing spike, open **Timing → One-minute rehearsal**, choose **23 parts** and **Run 60 s**. Keep the editor in the foreground. Save the rehearsal JSON to reopen the measurements, or export the rehearsal CSV and filter `row` to `setup`. This silent check uses a fixed test score and no MIDI ports.

## What playback prepares earlier

After 16 steps of local Balanced playback, a group of eight or more voices can prepare an upcoming fill of at least 16 audible attacks with a 400 ms window. During the first three steps after two consecutive groups of at least 16 voices, a callback gap of 50 ms to under a second can raise the window to 512 ms. That warning lasts 150 ms and expires earlier when the run after the pair ends. A new qualifying delay can renew it.

These temporary windows share the existing four-step limit per callback. They preserve track order, note offsets and the queue's recovery policy. A late edit can take effect on the next pass when Studio has already read its step. The new windows exclude Live, Stage, MIDI routes, overdubs and pending manual launches. Empty local lanes skip the construction of mix parameters. MIDI pitch changes on sustained notes still read the part settings.

## Which part of the step was slow?

Studio shows the slowest measured setup, its number of backing voices and the meter interval. A completed dense minute saves the following readings for steps 94, 95 and 146, the slowest step, and the first missed voice's step when present. Duplicates share one row. The **Probes only** recording is an independent clock control.

| JSON field inside `setup.rows` | Interpretation |
| --- | --- |
| `entryMs` | Original remaining time when the scheduler entered this step, before any restart. Negative means already late. |
| `voiceMs` | Cumulative audio milliseconds from entry to each backing voice's ready reading, in score order. |
| `meterInMs`, `meterOutMs` | Before and after reading and scanning the backing analyser. |
| `probeInMs`, `probeOutMs` | Immediately before and after preparing the marker, or both null when there is no marker. The interval from meter exit to probe entry includes scheduler bookkeeping. |

The CSV gives elapsed time since entry and the difference from the preceding reading. For an on-grid voice on an unshifted step, subtract its elapsed time from the entry headroom to get its remaining margin. For a roll, include the note's own offset. For a restart, use the new deadline in the restart log. `fillSteps` and `tailSteps` count steps read under the corresponding windows. The scheduler may actually have less time left when it reads them.

These intervals use the audio clock. Equal readings can mean work fell inside one audio quantum. A large interval can include a paused browser thread, and the time between voices includes part and event preparation. No individual interval proves CPU usage or a hardware delay. Studio 2.30 also opens earlier rehearsal reports. Previous readers may reject the extra fields.

## Replay of the two 2.29 incidents

The [offline tests](test_mac230.cjs) use the [original release records](timing-2.29.json), [Intel order comparison](intel-2.29.json) and the same 5,504-voice score. These are conditional estimates under specified delays.

| Incident | Recorded in 2.29 | Result under the replay assumptions |
| --- | --- | --- |
| Apple silicon Chromium, step 146 | After 20 backing events, note 43 was ready 29.833 ms late. | Starting the fill at the preceding wake gave the marker 72.267 ms left. |
| Intel Chromium, steps 94–95 | Five late voices, worst 386.785 ms late, then a 296.785 ms restart shift. | The five voices still missed, worst 79.120 ms late. Step 95 avoided the restart. |

The Apple replay starts just before the final 102.1 ms callback gap. It assumes steady audio progress, immediate backing setup and 152 ms from entry to marker readiness in either order. The Intel replay uses the four observed wake margins, including the 64.6 ms warning. It keeps 23.220 ms between steps 93 and 94 and 557.279 ms inside step 94. It assigns zero extra cost to unmeasured voices and moves the measured work with its step. Earlier scheduling may change the actual browser stalls. [Track the Apple silicon marker](https://github.com/fantuz/KORG-VOLCA-revival/issues/276) and [Intel playback delays](https://github.com/fantuz/KORG-VOLCA-revival/issues/57).

## Cost and repeatability

The full dense rehearsal adds two audio-clock reads per step around the analyser, 896 per minute. The collector uses preallocated typed arrays and builds report rows after recording. Regular song playback and the short tests do not create the collector.

In one local Chromium 151.0.7922.34 run at 48 kHz, 20 alternating pairs of 64 score traversals each measured **0.343 ms** median additional time per traversal. The baseline median was 0.684 ms and the traced median was 1.034 ms. The [collector measurement](measure_dense230.cjs) runs only clock reads and tracing with no sound sources. It excludes mixing, audio rendering and any change in when steps are read.

A separate muted Chromium rehearsal captured all 160 markers, no late voices and no restarts. The peak residual was 0.285 ms. The longest measured setup took 21.333 ms at step 256. This was one software run on Windows. Use the published release study for other machines.

From the repository root with Node installed, run the tests below. The final two commands require Playwright and Chromium.

```console
node --test workstation/test_mac230.cjs workstation/test_stalls.cjs
node workstation/measure_dense230.cjs
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --observe
```

[How startup changed](mac-timing-2.29.md) · [Rehearsal guide](long-rehearsal.md) · [2.29 study](results-2.29.md)
