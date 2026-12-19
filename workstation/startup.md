# From Play to the first sound

Choose **MIDI → Timing → Balanced**. With Studio using its own sounds, press **Play** or start **Record set** while stopped. For a cold start, begin in a newly opened editor before auditioning anything. For a warm start, stop and press Play again in that same window. Save the project before reloading. Keep the window visible.

## When Studio starts early

On the first local Balanced start, Studio checks whether the audio clock has already settled. It can leave the wait after at least 100 ms of audio and three consecutive steady checks. The clock must be running. Allow 10–40 ms between checks and a difference of at most 6 ms or 35% of elapsed time, whichever is larger. A jump or pause resets the streak. Three checks are evidence about recent clock progress only.

| Opening step | Usual clock target if still waiting | Time reserved after the wait |
| --- | ---: | ---: |
| Fewer than eight audible attacks | 400 ms | 35 ms |
| Eight or more, including retriggers | 307 ms | 128 ms |

Studio keeps the full scheduling lead in both cases. Opening the audio device, constructing the mixer, resuming a context, timer delays and arming recording can all add time. A context already at the target needs no further settling. Once Studio has started its own transport on that clock, repeating a local Balanced start skips the remaining initial wait. Live, Stage, overdubbing and connected MIDI keep their previous rules. A stopped clock still times out.

## Read a measurement

In **MIDI → Timing**, run a timing comparison or load a saved comparison. Expand **First attack & timer gaps**. Choose **Longest wait to first audio** and inspect a take. The starts CSV adds the same fields to the right of the older columns.

- **Steady** means the first wait ended early. **Fallback** means Studio reached the normal clock target first. **Fixed** indicates the previous rule applied. **Warm** indicates no further wait was needed.
- **Create audio context**, **Build mixer**, **Resume audio**, **Prepare and wait** and **Arm recorder** split the elapsed preparation time. Clock wait is part of preparation. Do not add it twice.
- **Clock age** uses audio time. **First observed progress** uses elapsed time from the start of the wait. It reads zero when that clock already showed progress.
- Older reports keep their measured starts. Missing or inconsistent preparation fields stay blank. A [first audio estimate](first-audio.md) needs the recorder frame positions. A notification can arrive later.

Use the [one-minute rehearsal](long-rehearsal.md) to check later stalls separately. The recorder measures software output. Physical MIDI, speakers, Bluetooth, driver latency and time spent opening the application are outside these measurements.
