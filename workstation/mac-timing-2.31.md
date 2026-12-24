# Studio 2.31 · Warm up Play and check clock drift

## Before a performance

1. Open **MIDI → Timing** before using Play or a sound preview. Choose **Live** for a short lead. Leave Overdub off, MIDI disconnected and the transport stopped.
2. Expand **Warm up Play** and press **Warm up Play** once. This is optional. Studio opens the local output in silence, prepares the mixer and checks that the audio clock moves. For a dense opening it also reserves voice nodes. The song, MIDI permissions and WAV writer stay untouched.
3. Wait for **Ready**. Read the total preparation time, context and mixer times, and the first positive clock observation. Some work overlaps. The first reading is an upper bound on when the clock began to move.
4. Close the dialog and press **Play**. To return to a cold start before using the output, choose **Cancel** while waiting or **Release audio** once ready. Stop also releases an unused warm-up.

The next operation that needs the output takes ownership of the running context. A preview, recording, MIDI route or playback can use it. Once this happens, the warm-up controls cannot close it. A device change during an unused warm-up releases the output. If Studio reports an interruption, check the output and choose **Restore audio**. A warm-up is never saved in your song.

For recording, use **Prepare recording**. This also loads the WAV writer. Both preparations depend on the local browser or desktop audio device. Neither measures hardware latency.

## Timing and tradeoffs

| First local Live start | Minimum clock age | Scheduled lead |
| --- | ---: | ---: |
| Cold, sparse opening | 60 ms | 24 ms |
| Cold, dense opening | 40 ms | 44 ms |
| Already open and ready | 60 ms | 24 ms |

The earliest deadline remains 84 ms on the audio clock. A click after warm-up can reach audio sooner because the clock has already advanced. The device can take much longer to open than those 84 ms. Studio checks the clock again on Play. No clock or note starts automatically on page load.

**Timing & activity** now keeps a running difference between elapsed wall time and the audio clock beside the latest speed reading. The estimate updates at roughly one-second intervals during local scheduling. It uses the existing readings. For example, after a brief interruption the last interval can return to 100% while the audio clock remains 150 ms behind. A difference of 125 ms or more suggests checking **Audio buffer** while stopped. The comparison resets on a new transport start, loss of the local clock, a backwards reading, an observation gap over three seconds, MIDI routing or overdub. These readings do not change the song tempo.

## Compare the two start orders

The [Mac study](../.github/workflows/studio-mac-231.yml) uses both app images from a single Studio 2.31 release run. It compares the installed editor with the build revision before running the [muted driver](../desktop/mac231.cjs). The desktop app and Chromium use the same editor on one Intel Mac.

* **Intel cold and warm starts.** Four passes run cold, warm, warm and cold. Each pass uses two sparse and two dense launches in both engines. Each launch uses a fresh process and profile. Runtime order alternates. Match pass 0 to 1 and pass 3 to 2 within each runtime, keeping the same ordinal. Retain the median and worst start, preparation cost and any missing observations.
* **Apple silicon clock order.** Six uninterrupted Balanced minutes run on one macOS 26 host in Chromium. The order is reference, shorter window, ordinary reserve, ordinary reserve, shorter window and reference. Only the shorter-window trials disable the extra 400 ms fill and 512 ms post-roll windows introduced in 2.30. All other scheduling policies stay active. The display continues to use the ordinary reserve during regular playback.
* **Editing near a deadline.** The [offline test](test_mac231.cjs) checks the scheduling decision at the original step 146. With 300 ms left, the reserve can read the fill. The shorter window waits. Once queued, both paths defer additions at 5 or 6 ms remaining and accept a single safe addition at 7 ms. This uses a deterministic clock. A person clicking 7 ms before a note has no guarantee that the browser will deliver the event in time.

### Read the measurements

Each Intel row records launch to editor readiness including automation, context creation, mixer construction, the first positive clock observation from the context request, and preparation time when used. The timing probe reads the existing test project with a silent observer. **Play to audio** uses the interval from the click to arming the transport plus the distance from that audio frame to the first signal frame divided by sample rate. The observation is uncertain if the tap did not witness a full silent quantum before that signal. Message delivery is timed separately. A faster click can still cost more overall after preparation.

For the Apple silicon runs, subtract audio-clock milliseconds from elapsed playback milliseconds. Compare the two symmetric pairs and the adjacent dense runs. Check marker count, late voices, restarts, peak setup time and fitted residual independently. [Dense setup measurements](mac-timing-2.30.md) explain what the selected steps can show. A host pause can affect both versions. One run on a virtual machine cannot establish physical device behavior.

### Reproduce locally

Run the following commands with Node and Playwright Chromium from a checkout. The UI checks use muted audio and no MIDI ports. The last two commands write JSON lines in the build directory, replacing previous measurements for that study. Local mode uses Chromium only and eight starts. The clock test takes at least six minutes.

```console
node --test workstation/test_mac231.cjs workstation/test_mac230.cjs
node workstation/test_warm231_ui.cjs studio.html
node desktop/mac231.cjs starts studio.html
node desktop/mac231.cjs clocks studio.html
```

[Previous measurements](results-2.30.md) · [Rehearsal guide](long-rehearsal.md) · [First signal](first-audio.md)
