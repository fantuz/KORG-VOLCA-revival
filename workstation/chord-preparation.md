# Prepare the first chord

On **MIDI → Timing**, select Live with internal clock. Disconnect routes and disarm Overdub, then play a local passage that opens with at least eight audible attacks. The report now shows how many voice setups ran late on the first scheduled step and the smallest remaining time on that step. A negative margin means setup missed its requested time. A silent step has no reading. Pause and Play starts a new opening measurement. A voice setup is a software event, so check your loudspeakers and external instruments separately.

## Preparation before Play

When opening audio on a dense local score, Studio can build up to 40 gain nodes, 12 filters and 25 oscillators before it schedules the chord. These nodes have no connections, note events or scheduled starts. They belong to one audio context. A preview can use some of them. Each is consumed once. If the pattern changes, the next scheduling pass still reads its current notes, gates, patch and mixer. The app falls back to ordinary creation when a type runs out. No background task refills this stock during play.

The [warm start policy](warm-start.md) still gives a running preview clock 24 ms of preparation time on the first Play. A cold Live dense opening has 44 ms after a nominal 40 ms clock warmup. Subsequent starts use 12 ms. This moves some construction work earlier. Check the time to the first sample as well as voice margins, especially on a cold start.

## Busy passages

A single timer gap of 208 ms can trigger longer preparation. In 2.17 two local gaps of at least 96 ms with the second ending within 500 ms of the first can trigger it too. For the next second, busy Live steps can be scheduled up to 400 ms ahead. A [deferred edit](edit-feedback.md) may therefore wait for its next visit. The extension skips armed Overdub, MIDI routes and queued scene boundaries. It cannot repair a missed deadline or compensate for a stopped output clock.

## Rehearse before a show

1. Check a fresh start, then preview a note. Wait until the tail has faded and press Play on the same passage.
2. Read the first step separately from the rest of the song. A good first voice can hide a later voice that missed its deadline.
3. Run a [one-minute rehearsal](long-rehearsal.md). Check clock progress, late voices and re-timings. Compare quiet and busy tests. See [probe spacing](probe-spacing.md) when an onset goes missing.
4. Before sleep or a device change stop the transport and save the project. After returning, check the output, restore audio if prompted and review MIDI ports before starting again.

These comparisons are for your current output device. Run them again after switching interfaces. A browser test cannot infer physical key-to-speaker delay.
