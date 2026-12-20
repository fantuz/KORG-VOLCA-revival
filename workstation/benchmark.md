# Compare the web editor and desktop app

Studio 2.10 can shorten the initial wait for local Balanced playback. See [cold starts and timing fields](startup.md) to read the preparation times. Test longer passages separately with [one-minute rehearsal](long-rehearsal.md).

The [browser driver](test_benchmark.cjs) and each packaged app’s [smoke test](../desktop/main.cjs) run the same [silent timing check](benchmark.js). Each run creates a private score, a fresh Web Audio context for each mode, a Studio mixer and a recorder. The monitor stays at zero gain. No MIDI port, microphone, project or recording from the editor enters this check.

Studio 2.9 adds [the wait to first audio](first-audio.md). In **First attack & timer gaps**, choose **Longest wait to first audio**. The starts CSV adds `actionToAudioMs`, `actionToNoticeMs` and `sustainedGuards`. Older trials have blank fields. A delayed notification can coexist with an on-time note. See [repeated delays](stalls-2.9.md).

## Run a comparison

[Repeat a timing comparison](repeat.md) with one pair or three. Compare Balanced with either Live or [Stage](stage.md). The default remains a single Balanced and Live pair. For the CLI, add `--stage` to select Balanced and Stage. For archived versions, use [the comparison runner](compare_versions.cjs).

Use the same Studio version, computer and output device for both editions. Close other audio applications, keep the window in the foreground and leave the system power setting unchanged. Record the application and OS versions. Test once after launch, then repeat at least three times. Try both a quiet system and your typical performance workload as **separate groups**. Keep the original measurements, including incomplete runs.

- **Web and desktop UI.** Open **MIDI → Timing** while stopped. Disconnect MIDI, choose **Reference** under **Workload**, then **Compare timing** and **Save results**. Repeat with **Dense**. Keep each JSON file for comparison. The page must remain active. Review both modes before switching the transport setting.
- **Browser automation.** In a checkout with Playwright and the requested browser installed, run the following from the project root. The browser uses a fresh, muted page for each pair. Replace `msedge` with `chrome`, `chromium`, `firefox` or `webkit` as needed. Use the published HTTPS URL in place of `studio.html` to test Pages. JSON output uses a new filename to protect previous measurements.

```console
node --test workstation/test_benchmark_units.cjs
node workstation/test_benchmark.cjs studio.html --browser=msedge --runs=4 --require-audio --json=edge-timing.json
node workstation/test_benchmark.cjs studio.html --browser=msedge --runs=4 --dense --require-audio --json=edge-dense.json
```

- **Packaged automation.** The desktop packager launches each app with `--studio-smoke` in an isolated profile. Its receipts use the same `studio-timing/1` schema. Compare its JSON lines with the Chromium lines in the **same runner job**. Match the `workload` field. A hosted runner can have a different virtual audio device, CPU load, sample rate or clock resolution. Do not rank browsers and platforms by comparing different machines.

The CLI alternates which mode goes first across pairs to expose initialization effects. A fresh context can still share an already running OS audio service. For strict comparisons, match the order in the `first` field and separate the first launch from later runs.

Use `--observe` instead of `--require-audio` to keep incomplete and unsupported trials in a diagnostic report. This still checks the result schema, page errors, project isolation and absence of MIDI requests. Inspect each status and reason before comparing measurements. The default allows unavailable audio APIs but fails on an incomplete recording.

## Compare light and dense arrangements

**Reference** repeats the [1.6 test](https://github.com/fantuz/KORG-VOLCA-revival/blob/6d3a296/workstation/results-1.6.md) using six separated Bass notes. **Dense** keeps those same notes, tempos and deadlines. On the same audio clock, a second mixer schedules 167 additional voices across all 23 parts. It switches scenes after seven steps. The arrangement includes two FM patches, a Modular patch, a generated one-shot sample, Drum voices, chords, stutters and rolls. The heaviest step adds 23 voice setups before the marker track. Neither workload reads saved sounds or imported audio.

The recorder captures only the six markers so overlapping chords cannot hide the attacks. A separate meter samples the dense signal before the silent output. A missing load signal marks the trial incomplete. This verifies activity on the additional bus. It cannot establish that each of the 167 extra notes sounded correctly.

For each mode compare the number of detected attacks, late voice setups, minimum margin and worst residual across workloads. A voice can be scheduled on time while the recorded attack shifts. The result measures the synthesizers and scheduling during this short passage. Also rehearse with the real project, live display, recording and controller activity before a show.

**[Sustained](load.md)** plays four bars with 20 recorded markers, 668 additional voices and a single timing comparison across the take. Use the same workload for each edition.

## Investigate a missing opening attack

In **First attack & timer gaps**, choose **Unconfirmed starts** and select the take. Studio 2.16 shows the first two probes, on steps 1 and 3. **Save starts CSV** includes every take, including incomplete ones. Keep the original JSON for the full trace.

| Readout | What to check |
| --- | --- |
| Before / setup | Audio clock movement from entering the step to starting the probe setup, then during setup itself. Other voices can run before the probe. These differences between margins can be zero on a coarse clock. Reversed margins leave a blank. |
| WAV / meter peak | Peak amplitudes in a 60 ms window starting at the scheduled source time plus any late shift. The WAV uses either stereo channel. The upstream meter reads the mono mix before conversion to recorded samples. A peak can be the tail of an earlier note. |
| WAV separation | Distance from the first sample at or above 0.002 in the window back to the previous qualifying sample. Below 100 ms, the detector cannot count that sample as a fresh onset. A value of 100 means at least 100 ms. A blank means the evidence is insufficient. |
| Meter onset | The meter applies the same threshold and separation rule independently of the recorder. Its rolling history is approximately aligned to the audio clock. A late read or unsupported rate can leave this unavailable. The meter shares the audio graph and clock with the recorder. It cannot verify physical output. |
| Worklet clock jumps / WAV minus recorder | A jump means the next render block reported an unexpected clock position. The frame difference compares the WAV length with the number of frames processed by the recorder. A zero difference can coexist with silence, discontinuities and missed attacks. |

The short report stores `monitor.peak`, `monitor.attack`, `wavQuietMs` and `windowComplete` on the first two `markerTrace` rows when available. Studio takes at most two meter snapshots after scheduling. It discards the samples. A clipped WAV window or expired meter history stays unknown. The starts CSV groups these fields under `probe1_` and `probe2_` and gives the frame comparison separately. Older files retain their original measurements.

For example, [the archived Intel Mac run](../docs/studio-2.15/Hosted-2.14-vs-2.15.json) in Studio 2.15 Chromium, Sustained, Live first, run 4 detected **19/20**. Probe 2 had a WAV peak of 0.039307 but no matching attack. The recorder reported 57 clock jumps and the WAV and recorder frame counts agreed. That version did not collect a meter snapshot or the separation, so the cause remains open. See [issue #203](https://github.com/fantuz/KORG-VOLCA-revival/issues/203).

**Check alignment even with a full count.** If some or all markers fall outside the matching windows, Studio keeps the original attack times and flags the count. The timing comparison withholds step deviations. [Long rehearsal](long-rehearsal.md) also withholds block deviations, preserving the clock measurements, late voices and restart count. Repeat under the same load and retain both attempts.

## Interpret a result

Each take uses a **new audio clock**. With the reference score expect a 35 ms Balanced lead and a 24 ms Live lead. With the dense and sustained scores, expect 128 ms for Balanced since 2.8 and [44 ms for Live](live-start.md) since 2.15. Stage uses 100 ms. Earlier 1.5 Live measurements used 12 ms. Compare attack spacing and missing notes before comparing offsets across versions. For a separate test of the 12 ms warm start, use [the editor transport](latency.md) twice on the same clock.

| Field | Measurement |
| --- | --- |
| `status`, `attacks`, `referenceAttacks` | Each complete recording has six measured attacks in Reference and Dense or 20 in Sustained. Missing or extra attacks and an inaccurate offline reference give an incomplete result. Unsupported APIs and interrupted or timed-out trials report a reason. |
| `startupMs` | Wall time from creating a fresh audio context through mixer preparation, clock warm-up and recorder activation. This excludes opening the browser or app itself. |
| `firstAttackMs` | Time from the first captured sample to the first detected attack. The recording starts after warm-up. |
| `leadMs`, `medianOffsetMs` | Requested scheduling lead and median of the measured take-minus-reference attack times. A smaller lead is an intentional trade-off for less scheduling margin. |
| `maxResidualMs` | Largest absolute difference from that median. Prefer low residuals with all attacks present. |
| `maxLevelDifferenceDb` | Largest absolute RMS difference over the 120 ms following each attack. This helps detect changes in envelope or compressor behavior. |
| `steps`, `late`, `worstMs`, `restarts` | Scheduled steps, missed audio deadlines, worst miss and how often the transport had to re-time. |
| `workload`, `loadVoices`, `loadPeak` | The reference test adds zero voices. Dense adds 167 and Sustained adds 668. Peak is the largest absolute sample seen in the extra meter snapshots, on a linear scale. Sampling the meter is separate from the marker recording. Earlier reports without this field used the reference test. |
| `voices`, `lateVoices` | Number of scheduled voice setups and how many finished after their target audio times. Reference has six setups. Dense has 173 setups and Sustained has 688, including markers. The step check runs before these calls, so it can miss an overrun during setup. |
| `firstMarginMs`, `minMarginMs` | Time remaining after preparing the first voice and the smallest remaining time over the phrase. A negative value indicates that the target had already passed. The audio clock advances in blocks, which limits precision. |
| `p95GapMs`, `maxGapMs` | 95th percentile of the latest 128 timer gaps and worst timer gap in the trial. Timer gaps include the requested polling interval. |
| `wakeGuards`, `pressureGuards` | Number of Live extensions to 75 ms and bursts of extra protection to 112 ms in either mode. A single gap can activate both. Repeated triggers while protection is active extend the duration of the same burst. See [timing policy](latency.md). |
| `denseGuards` | Number of [208 ms windows](stall-recovery.md) triggered by dense steps in Live or Balanced. Renewals during an active window count as the same extension. |
| `longestWake` | Window before reacting to the longest timer gap (`windowMs`), first unscheduled step counting from one (`nextStep`) and milliseconds remaining before its deadline (`marginMs`). A negative margin means the scheduler was already late. The latter two fields are null if the recorder was waiting for the tail. Older reports lack these fields. |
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

## Why keep multiple timing modes?

The [Web Audio scheduler](https://web.dev/articles/audio-scheduling) can prepare events ahead of the JavaScript timer. A longer window protects against timer delays at the cost of slower edits to queued events. Studio uses [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_AudioWorklet) to capture the mix independently of the display. Both editions run the same audio engine. A desktop build can still have different timer behavior, audio services and device buffering.

For further tests, compare foreground runs under a repeatable editing load, record underruns and compare [output timestamp estimates](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp) with a recorded hardware reference. Keep the [MIDI loopback](loopback.md) separate. A shared [send timestamp](https://developer.mozilla.org/en-US/docs/Web/API/MIDIOutput/send) cannot measure when an external instrument sounds.
