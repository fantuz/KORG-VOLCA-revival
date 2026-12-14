# Compare the web editor and desktop app

The [browser driver](test_benchmark.cjs) and each packaged app’s [smoke test](../desktop/main.cjs) run the same [silent timing check](benchmark.js). Each run creates a private score, a fresh Web Audio context for each mode, a Studio mixer and a recorder. The monitor stays at zero gain. No MIDI port, microphone, project or recording from the editor enters this check.

## Run a comparison

Use the same 1.5 build, computer and output device for both editions. Close other audio applications, keep the window in the foreground and leave the system power setting unchanged. Record the application and OS versions. Test once after launch, then repeat at least three times. Try both a quiet system and your typical performance workload as **separate groups**. Keep the original measurements, including incomplete runs.

- **Web and desktop UI.** Open **MIDI → Timing** while stopped. Choose **Compare timing**, then **Save results** to keep the JSON. The page must remain active. Review both modes before switching the transport setting.
- **Browser automation.** In a checkout with Playwright and the requested browser installed, run the following from the project root. The browser uses a fresh, muted page for each pair. Replace `msedge` with `chrome`, `chromium`, `firefox` or `webkit` as needed. Use the published HTTPS URL in place of `studio.html` to test Pages. JSON output uses a new filename to protect previous measurements.

```console
node --test workstation/test_benchmark_units.cjs
node workstation/test_benchmark.cjs studio.html --browser=msedge --runs=4 --require-audio --json=edge-timing.json
```

- **Packaged automation.** The desktop packager launches each app with `--studio-smoke` in an isolated profile. Its launch receipt includes four `trials` using the same `studio-timing/1` schema. Compare its JSON lines with the Chromium lines in the **same runner job**. A hosted runner can have a different virtual audio device, CPU load, sample rate or clock resolution. Do not rank browsers and platforms by comparing different machines.

The CLI alternates Balanced-first and Live-first across pairs to expose initialization effects. A fresh context can still share an already running OS audio service. For strict comparisons, match the order in the `first` field and separate the first launch from later runs.

Use `--observe` instead of `--require-audio` to keep incomplete and unsupported trials in a diagnostic report. This still checks the result schema, page errors, project isolation and absence of MIDI requests. Inspect each status and reason before comparing measurements. The default allows unavailable audio APIs but fails on an incomplete recording.

## Interpret a result

Each take uses a **new audio clock**. Studio 1.6 should report a 35 ms Balanced lead and a 24 ms Live lead. Earlier 1.5 Live measurements used 12 ms. Compare attack spacing and missing notes before comparing offsets across versions. For a separate test of the 12 ms warm start, use [the editor transport](latency.md) twice on the same clock.

| Field | Measurement |
| --- | --- |
| `status`, `attacks`, `referenceAttacks` | A complete pair has six measured attacks per recording. Missing or extra attacks and an inaccurate offline reference give an incomplete result. Unsupported APIs and interrupted or timed-out trials report a reason. |
| `startupMs` | Wall time from creating a fresh audio context through mixer preparation, clock warm-up and recorder activation. This excludes opening the browser or app itself. |
| `firstAttackMs` | Time from the first captured sample to the first detected attack. The recording starts after warm-up. |
| `leadMs`, `medianOffsetMs` | Requested scheduling lead and median of six measured take-minus-reference attack times. A smaller lead is an intentional trade-off for less scheduling margin. |
| `maxResidualMs` | Largest absolute difference from that median. Prefer low residuals with all attacks present. |
| `maxLevelDifferenceDb` | Largest absolute RMS difference over the 120 ms following each attack. This helps detect changes in envelope or compressor behavior. |
| `steps`, `late`, `worstMs`, `restarts` | Scheduled steps, missed audio deadlines, worst miss and how often the transport had to re-time. |
| `voices`, `lateVoices` | Number of scheduled voice setups and how many finished after their target audio times. The test phrase has six setups. The step check runs before these calls, so it can miss an overrun during setup. |
| `firstMarginMs`, `minMarginMs` | Time remaining after preparing the first voice and the smallest remaining time over the phrase. A negative value indicates that the target had already passed. The audio clock advances in blocks, which limits precision. |
| `p95GapMs`, `maxGapMs`, `wakeGuards` | 95th percentile of the latest 128 timer gaps, worst timer gap in the trial and preventive increases in scheduling headroom. Timer gaps include the requested polling interval. |
| `rate`, `baseMs`, `outputMs` | Context sample rate in Hz and browser estimates for processing and output. Missing estimates are null. Avoid adding these estimates to the capture offset. |

## Method and limits

The fixture matches [the full editor’s cold, changing-tempo test](test_timing.cjs). A 7/8 Bass phrase at 120 BPM changes to 100 BPM at tick 12 and returns at tick 132. At 96 ticks per quarter, steps 1, 3, 6, 9, 12 and 14 begin at 0, 287.5, 737.5, 1125, 1500 and 1750 ms. These independent score times check the offline render’s relative attack spacing within 4 ms.

Each mode schedules 14 steps using [Studio’s timing policy](latency.js), reads all 23 parts and captures the post-master bus through [TakeRecorder](recorder.js). The [offline mix](mix.js) provides a 44.1 kHz stereo reference for the pair. Attack detection uses either channel at 0.002 full scale with a 100 ms quiet interval between attacks. Times come from each WAV’s own sample rate. No samples are retained in the result.

Voice setup measurements were added to `studio-timing/1` in 1.6. Treat missing fields in older reports as unknown. The minimum margin describes when software finished setting up a note. Use the measured WAV attacks to check whether its onset shifted.

The isolated probe excludes editor redraws, a full arrangement, external MIDI delivery, converter delay and speaker travel. For a separate end-to-end software check, repeat the [editor recording tests](latency.md) and [loopback tests](loopback.md). Actual key-to-speaker latency requires a common external reference for the key event and audible output.

## Check that rests survive recording

This test uncovered a recorder bug on Windows Firefox 153. When no voices were active, the worklet sometimes received an input with zero channels. Ignoring those frames reduced the capture to about 0.46 seconds and joined six notes into one detected attack. The recorder now uses the length of the output block to preserve the missing silence. [The regression test](test_benchmark_units.cjs) also checks a silent interval spanning a worklet chunk boundary.

To verify through the editor in PowerShell, use a temporary shell session with Playwright’s Firefox installed.

```powershell
$env:STUDIO_BROWSER = 'firefox'
node workstation/test_timing.cjs studio.html --map --cold
node workstation/test_timing.cjs studio.html --map --cold --live
```

Both editor modes and the isolated probe recovered all six attacks in the Windows retest. The measured offset includes how the recorder starts relative to a browser’s audio clock. A lower offset alone cannot establish faster key response.

## Why keep two timing modes?

The [Web Audio scheduler](https://web.dev/articles/audio-scheduling) can prepare events ahead of the JavaScript timer. A longer window protects against timer delays at the cost of slower edits to queued events. Studio uses [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet) to capture the mix independently of the display. Both editions run the same audio engine. A desktop build can still have different timer behavior, audio services and device buffering.

For further tests, compare foreground runs under a repeatable editing load, record underruns and compare [output timestamp estimates](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp) with a recorded hardware reference. Keep the [MIDI loopback](loopback.md) separate. A shared [send timestamp](https://developer.mozilla.org/en-US/docs/Web/API/MIDIOutput/send) cannot measure when an external instrument sounds.
