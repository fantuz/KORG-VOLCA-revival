# Prepare the first chord

On **MIDI → Timing**, select Live with internal clock. Disconnect routes and disarm Overdub, then play a local passage that opens with at least eight audible attacks. The report now shows how many voice setups ran late on the first scheduled step and the smallest remaining time on that step. A negative margin means setup missed its requested time. A silent step has no reading. Pause and Play starts a new opening measurement. A voice setup is a software event, so check your loudspeakers and external instruments separately.

## Preparation before Play

When opening audio on a dense local score, Studio can build up to 40 gain nodes, 12 filters and 25 oscillators before it schedules the chord. These nodes have no connections, note events or scheduled starts. They belong to one audio context. A preview can use some of them. Each is consumed once. If the pattern changes, the next scheduling pass still reads its current notes, gates, patch and mixer. The app falls back to ordinary creation when a type runs out. No background task refills this stock during play.

The [warm start policy](warm-start.md) still gives a running preview clock 24 ms of preparation time on the first Play. A cold Live dense opening has 44 ms after a nominal 40 ms clock warmup. Subsequent starts use 12 ms. This moves some construction work earlier. Check the time to the first sample as well as voice margins, especially on a cold start.

Starting in 2.18, cold Play starts the first clock check timer before building those spare nodes. This puts their construction inside the existing wait. If the clock is already ready, Play skips that extra preparation. Record and previews still prepare their nodes during audio setup. The timer can still run late if construction takes longer than the polling interval.

## Busy passages

While playing in Studio 2.19, check **Next launch** below the scene buttons. If it already shows bar 3 while bar 1 plays, Studio has scheduled bar 2. Choose the replacement while its target still says **Queued**. [See how a slow last chord changes that deadline](edit-feedback.md#replacing-a-scene-near-the-downbeat).

A single timer gap of 208 ms can trigger longer preparation. In 2.17 two local gaps of at least 96 ms with the second ending within 500 ms of the first can trigger it too. For the next second, busy Live steps can be scheduled up to 400 ms ahead. A [deferred edit](edit-feedback.md) may therefore wait for its next visit. The extension skips armed Overdub and MIDI routes. Studio can read a new scene early once the playhead has advanced into it. It cannot repair a missed deadline or compensate for a stopped output clock.

Live and Balanced now also check how far the audio clock advanced while scheduling a chord. If a step with at least eight voices took 24 ms or more, Studio allows up to 400 ms of lead for the next step with at least eight audible attacks. At 75 ms it can also protect a lighter step. Each decision covers the immediately following step only. The timing report counts steps scheduled under this rule. The tempo and first step stay the same. Studio skips this extension with MIDI routes or armed Overdub. When changing a launch, choose the new scene before Studio reads the downbeat. See the [three replacement times](edit-feedback.md#replacing-a-scene-near-the-downbeat).

## Rehearse before a show

1. Check a fresh start, then preview a note. Wait until the tail has faded and press Play on the same passage.
2. Read the first step separately from the rest of the song. A good first voice can hide a later voice that missed its deadline.
3. Run a [one-minute rehearsal](long-rehearsal.md). Check clock progress, late voices and re-timings. Compare quiet and busy tests. See [probe spacing](probe-spacing.md) when an onset goes missing.
4. Before sleep or a device change stop the transport and save the project. After returning, check the output, restore audio if prompted and review MIDI ports before starting again.

These comparisons are for your current output device. Run them again after switching interfaces. A browser test cannot infer physical key-to-speaker delay.

## Repeat the controlled comparison

Use a local Studio 2.17 editor as `previous.html` alongside 2.18 and install the project's Playwright Chromium dependency. The first three commands each collect 40 observations, evenly divided between builds in five blocks of ABBA BAAB. Check the time to the first signal, the first voice margin and the minimum across all twelve opening voices separately.

```sh
node workstation/test_first_audio_ui.cjs --live --cold-series previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --warm-series previous.html studio.html
node workstation/test_first_audio_ui.cjs --live --warm-series --sounding previous.html studio.html
node workstation/test_intel_stalls_ui.cjs previous.html studio.html
```

The final command runs the editor scheduler with an offline audio graph and a synthetic clock. It uses the recorded wake intervals and elapsed times of late voices in the 2.17 Intel Mac rehearsals. It applies the shared gap at steps 14 and 15 once. The previous chord's lead and cost are hypothetical because the recordings omit timely voices. Each case also runs without extra setup cost and without the injected gap.

| Steps | Injected gap | Previous lead / setup | Late voices in 2.17 | Late voices in 2.18 |
| --- | ---: | ---: | ---: | ---: |
| 7 · Live | 18.1 ms | 200 / 24 ms | 1 | 0 |
| 14–15 · Live | 684.5 ms | 200 / 24 ms | 3 | 0 |
| 107 · Balanced | 358.9 ms | 200 / 80 ms | 4 | 0 |
| 110 · Live | 90.3 ms | 35 / 24 ms | 3 | 3 |

With zero prior setup cost, both versions had the same late counts. At steps 14–15 the earlier preparation moved a restart to a later step, leaving one restart overall instead of two. At step 110 the new 136 ms lead still fell 0.417 ms short. These are conditional results for the modeled deadlines. They cannot establish the cause of a Mac stall or predict how often the warning will be available on a device. The repository contains all 32 observations in `workstation/intel-stalls-2.18.json`.
