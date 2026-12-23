# Studio 2.28 · What happened before a restart?

Choose **MIDI → Timing → One-minute rehearsal**. Select **Balanced** and run the test with Studio in the foreground. If playback restarts, open the restart list. The new readings describe the moment the scheduler woke up, before it adjusted the queue.

| Reading | Meaning |
| --- | --- |
| Future steps | Steps already scheduled to begin later on the audio clock. Silent steps count. A sustained note can continue even when this count is zero. |
| Lookahead | How far Studio could read ahead just before this callback. Actual preparation can be shorter. |
| Time to step | Time left until the next unread step. A negative value means the deadline passed. |
| Wake gap | Wall time since the previous callback. The audio clock may have advanced by a different amount. |

Save the rehearsal JSON or export the CSV. For the first eight restarts, Studio keeps up to four readings apiece, ending with the affected callback. CSV rows marked `wake` run from earliest to latest within each restart. `step` identifies the restart. `nextStep` names the first unread step on that callback. A callback can prepare up to four steps, so a stall during setup can affect a later step. Older reports still open without these fields.

## When Studio reads ahead

These changes apply to internal playback. A MIDI route, armed note entry or manual scene launch cancels the extra protection. Start leads and polling intervals stay the same. Earlier preparation can defer a last-second edit to the next pass.

| Mode | Local warning | Temporary response |
| --- | --- | --- |
| Balanced | After 16 steps, two gaps of at least 75 ms within 16 seconds and recent loss of at least 125 ms of audio time in a clock sample | Cover the next 400 ms, including rests, for up to 10 seconds after the qualifying gap. Another qualifying gap can renew this window. |
| Balanced | Two qualifying losses of at least 125 ms within 2.5 seconds | Allow 448 ms for two seconds. Stopped or discontinuous clocks and sustained drift have separate handling. |
| Live | Two local rolls of at least 16 voices each take at least 50 ms to prepare, within eight steps and 1.6 seconds | Allow 432 ms for a following protected roll of at least 16 audible voices while the latest warning is active. Sparse steps keep their usual treatment. |

## What the replay establishes

The [2.27 measurements](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/timing-2.27.json) include clock intervals, the largest callback gap in each block and the callback that restarted playback. They omit exact wake times and queue depth before the restart. The [replay](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/test_mac228.cjs) uses the measured minute score and clock samples, then supplies possible earlier callback placements. It checks the affected deadlines without synthesizing a new recording.

| Chromium observation | Replay assumption | Conditional result |
| --- | --- | --- |
| Apple silicon reference, step 183. A 355.6 ms gap left playback 214 ms late. | Place the 115.8 and 91.4 ms delays inside their measured blocks. The earlier callback has 141.6 ms left. The probe still takes 96 ms to prepare. | The old queue restarts and the probe is late. The new queue schedules it before the gap across 20 poll phases. |
| Intel dense, step 416. A 409.9 ms gap left playback 61.966 ms late. | Give the earlier callback 401–420 ms of headroom. This assumes the audio clock advances faster than wall time during the gap and slower in the preceding part of the measured interval. | The old queue restarts. The new queue avoids the restart in all 20 modeled cases. A 459 ms prior margin still produces a restart. |

Intel’s 576.3 ms maximum gap belonged to another callback. The Intel replay models step timing only. It does not establish that all voices would finish setup on a live machine. The [earlier Intel roll replay](mac-timing-2.27.md) also runs with the new reserve. Its modeled 414.025 ms setup now fits at all eight Live poll phases, reducing two late voices to zero. A 700 ms setup still restarts.

## Repeat the comparison

From a source checkout with Node.js, Playwright and Chromium installed, run the following commands.

```console
node --test workstation/test_mac227.cjs workstation/test_mac228.cjs
node workstation/test_benchmark.cjs studio.html --browser=chromium --matched-mac --observe
```

The packaged app and Chromium now use the same score and mode order in one renderer per engine. Each mode opens a fresh audio context. There are four reference pairs, two dense Live pairs, two dense Stage pairs and four sustained pairs on Intel Macs or one on other hosts. Compare the same workload, run number, order, mode and sample rate. The older browser probe opened a fresh page for every pair. Treat changes in startup time across that protocol change cautiously.

Time to first audio estimates the interval from a software action to a detected audio frame. Browser versions, the state of the host and audio drivers can affect it. These tests do not measure a physical output, MIDI cable or instrument.
