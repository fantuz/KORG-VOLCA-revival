# Check the audio buffer in Studio 2.13

If a minute of music takes much longer than a minute on your watch, compare the output clock before changing tempo. A clock can run slowly even when Studio schedules every note on time.

1. Choose the output you will perform with in your system settings. Stop playback and recording, turn off Overdub and disconnect MIDI in Studio.
2. Open **MIDI → Timing → Audio buffer**. Choose **Compare buffers** and keep the window visible for about 15 seconds. Six silent checks use your current system output. No microphone, MIDI device or output identifier is requested.
3. Read both percentages for each row. A result of 70% means the audio clock advanced about 1.4 seconds during two elapsed seconds. Prefer a request close to 100% on both passes. If none are close, check your system output and try again. **Save comparison** downloads the rates, elapsed time and latency estimates.
4. Select the request and choose **Apply buffer**. Applying the current request leaves audio open. If you choose a different request while audio is open, the dialog closes. Choose **Restore audio** before playing again. The selection lasts until the window closes or reloads. No project or MIDI data changes.
5. In [One-minute rehearsal](long-rehearsal.md) choose **Mode → Live**, **Load → 23 parts**, then **Run 60 s**. The test uses its own synthetic score. Repeat using **Probes only**. Compare the elapsed and audio times as well as late voices and restarts. Try another connected output in the OS, reset the old audio context and repeat with the same sample rate. Reconnect MIDI only when ready.

**Audio buffer** is separate from the transport’s **Response** setting. Interactive requests a short buffer. Playback can trade extra response time for more time between callbacks. The browser can ignore the [latency request](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/AudioContext#latencyhint). The [reported base latency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/baseLatency) is a rendering estimate. The tests do not measure the physical time from a key press to the speaker.

## Why check a full minute?

Start with **Interactive**. In the [matched Mac trials](results-2.13.md#same-host-mac-apps), the second half of a muted minute advanced at 98.1–99.9% of elapsed time with Interactive on 2.13. Playback reached only 42.2–60.6%. Two separate macOS 15 Chromium runs with the default buffer timed out. Check the whole minute on the interface you plan to use.

In Studio 2.12 the first four clock blocks often ran close to real time while the last four slowed substantially on hosted Macs. Chromium's [audio device implementation](https://github.com/chromium/chromium/blob/main/content/renderer/media/renderer_webaudiodevice_impl.cc) sets a 30-second silence threshold. Its [Web Audio handler](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/modules/webaudio/realtime_audio_destination_handler.cc) treats Playback differently from Interactive and Balanced when the graph contains a processor that must consume its input independently.

Studio 2.13 makes the timing recorder an input-only [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletNode/AudioWorkletNode). The score and its mixer remain silent, with no keep-alive tone sent to speakers. This targets the clock used during **silent measurement**. It leaves the normal song recorder and audible output graph unchanged. Compare both halves of the minute and the Playback control before drawing conclusions about performance.

The comparison uses a new context per pass. After 350 ms of warmup it measures two seconds of elapsed time against the change in audio time. The order is Interactive, Balanced, Playback and then the reverse. Studio suggests the first request that stays within three percentage points of real time on both passes. This is a screening threshold. Short checks can miss a later slowdown. Studio never scales the song tempo to match these observations.

Switching away from the page or closing MIDI cancels the check. A device change clears saved results from the dialog. Keep the comparison alongside any long rehearsal because the existing rehearsal format does not store the buffer selection. [Mac clock follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) tracks the outstanding physical checks.
