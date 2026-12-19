# How long until the first sound?

Studio 2.10 can shorten the initial wait for local Balanced playback. See [cold starts and timing fields](startup.md) to read the preparation times. Test longer passages separately with [one-minute rehearsal](long-rehearsal.md).

**In your song**, stop playback, use the internal clock, then press **Record set**. Stop after the opening notes. The label beside the recorded take estimates the wait from starting Record to the first signal at the stereo master. It includes opening rests, quiet attacks and any effect tails already present. A silent take, recording during playback or waiting for an external clock has no estimate. The measurement starts after confirming any replacement. Save the WAV before closing Studio.

**For a repeatable comparison**, disconnect MIDI, open **MIDI → Timing**, choose a workload and run **Compare timing**. Save results and open the file in **Compare saved timing**. Expand **First attack & timer gaps** and choose **Longest wait to first audio**. Each timed action starts a fresh test context. The second take in a pair has its own starting time. The benchmark times a recorded probe. On a dense run, other voices play on a separate muted bus.

| Reading | Meaning |
| --- | --- |
| To first audio ≈ | Time from the action to arming plus elapsed audio frames between the anchor and the first signal. It includes setup. |
| To notification | Elapsed time until the main thread received that signal’s message. Busy callbacks can delay delivery. The system can also render ahead, so this value can be smaller than the estimate. |
| Arm / start lead | Wait before scheduling and the opening lead chosen by the transport. Both are already represented in the first-signal measurement. |
| First detection in WAV | Position within the recording, measured from its first stored frame. This can start after the action. |

The recorder loads its audio worklet during the player's existing warm-up. It waits until recording starts to connect the capture branch. At arm time it pairs the audio frame at the recording request with the elapsed monotonic time. The worklet sends one message on crossing 66 counts in either channel of the signed 16-bit WAV, matching the detector's 0.002 threshold. It reports both the recorded sample and the audio frame, so dropped or repeated audio clock blocks need no inferred correction. The synthetic test checks the sample against the completed WAV. Missing frames and incomplete takes leave the estimate blank. An unconfirmed marker trace can still contain a real first sound. It cannot reliably identify which scheduled note that sound represents.

The estimate has audio block and timer uncertainty. Do not add the lead or a driver estimate to it. The recorder cannot measure interface, speaker or hardware MIDI delay. Compare equivalent workloads, sample rates, playback order and context state. A shorter opening wait can still hide late voices later in the song.

## Measure Play separately

[Run the Playwright check](test_first_audio_ui.cjs) with two locally extracted editors and Playwright Chromium. It clicks the actual Play and Record controls on fresh muted pages. A parallel silent worklet observes the master independently of Studio’s recorder. It anchors at the transport start, which also works for older versions. Both warm and cold tests exercise the first transport start. Warm trials start the audio clock at least 550 ms beforehand. This checks internal audio arrival with the probe attached. It excludes time before the click handler and the physical output path.

```console
node workstation/test_first_audio_ui.cjs build/previous/studio.html studio.html studio.html build/previous/studio.html
```

See [timing reports](timing_compare.md), [scheduling under pressure](stalls-2.9.md) and [playback settings](latency.md).
