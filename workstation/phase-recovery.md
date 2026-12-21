# Returning to the beat after a Live restart

Studio 2.20 can gradually recover the timing lost in one mid-song stall. Choose **Live** in **MIDI → Timing**, leave MIDI ports disconnected and turn off Overdub. If a deadline is missed by more than 60 ms, the transport still stops pending voices and gives the next attack its usual 12 ms lead. After 16 steps of uninterrupted local playback, a single restart that moved the score by at most 208 ms can return to the original beat.

Check **Live restart shift** in the timing readout. It shows the initial shift and how much remains in the queue. Zero means the scheduled steps have rejoined the original grid. Audio already queued can still be playing. A manual pause and resume establishes a fresh start. A second restart during recovery, a MIDI connection or arming Overdub cancels the pending correction. Balanced, Stage, MIDI clock and routed playback retain their existing timing.

## What changes during playback

The player shortens the elapsed time between queued events by 1/40 of the duration above the 240 BPM minimum spacing. At 120 BPM a sixteenth lasts 125 ms, with 62.5 ms of room above that floor. Studio can recover 1.5625 ms per sixteenth, a temporary 1.25% reduction. At 240 BPM the interval stays at 62.5 ms. Recovery waits for a slower tempo if necessary. No correction exceeds the remaining shift.

Each step keeps a snapshot of its time map. Note offsets, rolls, gates and later queued edits use the same adjustment, including across a loop boundary. No steps are skipped, and the saved tempo map, MIDI file and offline export stay unchanged. The [timing benchmark](benchmark.md) applies the same rule to the loaded score and markers.

This corrects a shift in scheduled event times. A device clock running slowly relative to elapsed time is a separate problem. Check the [rehearsal clocks](long-rehearsal.md) to identify that behavior. A late attack can remain late even if later bars are back on time.

## First deadlines in 2.25

Choose **MIDI → Timing → Compare saved timing → First attack & timer gaps**. Open the [2.24 independent comparison](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/Repeat-2.23-vs-2.24.json) and select **Late probe 1 or 2**. Look for the Intel desktop Live reference take with a **−10.83 ms** ready margin. Its first callback had the full 24 ms, and the probe still entered voice construction with 24 ms left. Setup took 34.83 ms on the audio clock. The source moved 10.83 ms later. All six attacks aligned and the largest measured deviation was 13.356 ms.

For an aligned Live take without a restart, compare **24 ms lead · modeled margin** with **44 ms lead · modeled margin**. Studio subtracts the first ready margin from the observed lead to get the work done before the first probe was ready. It then subtracts this elapsed audio time from each lead. This includes any earlier voices in the first step. Missing or inconsistent timings suppress the model.

| First local Live opening | Clock target | Lead | Modeled margin for 34.83 ms of work |
| --- | ---: | ---: | ---: |
| Reference | 60 ms | 24 ms | −10.83 ms |
| Dense | 40 ms | 44 ms | +9.17 ms |

The model holds the work fixed. Real dense openings have more voices. Both targets plus their leads total 84 ms of audio time. This does not establish the elapsed time from a click to a speaker. The [offline replay](test_intel225_ui.cjs) tests the two budgets on the same six-marker score and delays only the first marker. Its rendered peaks can differ from the original capture.

A fresh local Live start with a single unshifted Bass VCO 1 attack can now prepare three gains, a filter and two oscillators during its existing clock wait. The nodes remain disconnected until a matching sequenced voice uses them. A ready clock skips the preparation. MIDI input, output, routed buses, external clock, Overdub, previews and dense openings retain their prior behavior. The six-node reserve changes no deadline. The reference benchmark records `preparedBass` when it runs in Live. A successful reservation alone cannot establish how much of a previous delay came from allocation.

### A short timing check timed out

Choose **Timeouts with progress** in the same panel. Studio retains the last stage, elapsed time, audio clock reading, steps and probes queued, setup misses, restarts and any observed first margin and longest timer gap. You can tell an unfinished start from a wait for the recorder or the offline reference. The desktop check uses the same data as the browser. The starts CSV adds `timeout_` fields when a snapshot is available.

Queued probes may never have sounded. A timed-out take remains unavailable with no attack count or inferred score. No partial WAV is kept. A canceled test, process exit, or an older file such as the [2.24 Apple silicon timeout](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.24/Hosted-2.23-vs-2.24.json) can lack this evidence. Save the original report before retrying and compare the same workload and mode order on the same output.

## Intel alignment in 2.24

Open **MIDI → Timing → Compare saved timing**. Load the [independent 2.23 comparison](../docs/studio-2.23/Repeat-2.22-vs-2.23.json) and expand **First attack & timer gaps**. The starts CSV includes every take and the new clock columns, even when a filter is active. Reading a report leaves the project and its MIDI routes alone.

- Choose **Late probe 1 or 2** to separate a missed deadline during voice setup from a callback that arrived late. The 44.1 kHz Intel desktop had 35 ms left on entry to step 1 and finished 5.635 ms late. The 48 kHz Apple silicon browser entered step 3 already 2.833 ms late after a 102.2 ms gap. All six markers aligned in each take.
- Choose **Unconfirmed starts** and select the Intel Chromium Live take. All 20 attacks missed their original windows. **First onset on audio graph** uses the first signal's worklet frame relative to the audio frame when recording was armed. **First onset in WAV** uses the independently detected PCM sample relative to the start of the file. Both read 50.431 ms here.

The recorder was armed at graph frame 5,632, but the first reported worklet frame was 256. At WAV sample 128 the worklet reported graph frame 5,760, a forward jump of 5,376 frames (121.905 ms). The first threshold crossing at WAV sample 2,224 maps to graph frame 7,856. All 20 attacks had the same displacement. The median scheduled time minus the WAV onset was +115.511 ms. On the worklet clock it was −6.394 ms. The two upstream meter windows also showed attacks. The WAV and recorder frame counts agree.

This explains how one early jump can offset the entire trace. Its cause on that machine remains unknown. The original windows, alignment warning and withheld step deviations stay in place. Neither readout measures physical output or MIDI latency. A graph comparison requires a complete frame map, a complete take, at least 128 initial frames of silence, and agreement between the first WAV threshold crossing and the worklet message. Conflicting readings are flagged. Earlier files may lack these fields.

### Reproduce the three cases

The [archive checks](test_intel224.cjs) inspect the three original captures. The [muted Chromium replay](test_intel224_ui.cjs) renders the marker score offline at each recorded sample rate. For a late voice the model waits until the recorded ready time. That assumption bounds a possible setup delay. The historical source did not log the first oscillator's actual start. For the offset model only the initial clock jump is injected. The replay keeps all original windows. No physical timing, actual device stall or scheduler restart is inferred. The [2.22 restart model](test_intel223_ui.cjs) is a separate experiment.

Run with Playwright Chromium and the [2.23 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.23.0/studio.html) as `previous.html`. Omit the previous file for the current editor alone.

```sh
node --test workstation/test_intel224.cjs
node workstation/test_intel224_ui.cjs previous.html studio.html
```

## Restart diagnostics in 2.23

During playback, **MIDI → Timing** shows the last restart step, callback gap, lateness, shift and current offset from the original grid. A fresh start clears this history. To keep every restart from a private test, run **One-minute rehearsal**, expand **Restart timing**, then save the full JSON or export the rehearsal CSV. Partial clock files do not verify note timing.

When a restart occurs, the new JSON contains `restartLog.events`. The [Intel worksheet](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.23/intel.html) can check those events. Each CSV row marked `restart` represents one rescheduled step. Older files still show totals by block. A block cannot identify an exact step.

| Field | Meaning |
| --- | --- |
| `step` | One-based step in the uninterrupted rehearsal. Each 7/8 bar has 14 steps. |
| `gapMs` | Elapsed time between scheduler calls. Blank if no previous call was observed. |
| `originalMs` | Deadline in the original score relative to its first step. |
| `dueMs` | Deadline before this restart, including any earlier shift still outstanding. |
| `lateMs` | Audio time past that deadline when the scheduler reached the step. |
| `shiftMs`, `queuedMs` | The added delay includes the restart lead. The new deadline equals the prior deadline plus the added delay. |
| `recover` | Whether gradual correction began. A later interruption can stop it. |
| `restartLog.endOffsetMs` | Extra time still in the queue after the final step. This can include an unrecovered earlier delay. |

### Replaying the 394.4 ms Intel gap

The [2.22 desktop minute](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50708211700/job/156472525390) recorded one restart in bars 21–24, a longest callback gap of 394.4 ms and a 128.662 ms peak deviation. The earlier report cannot establish whether the longest gap caused the restart. Two controlled tests use that same gap with different assumptions.

- The [marker replay](test_intel223_ui.cjs) places a restart at step 281 and models 116.662 ms of lateness, so the Live lead of 12 ms yields a 128.662 ms shift. In both editors, the 160 attacks aligned, the queue rejoined the original grid at step 353 and the final attack residual was −0.001 ms. The [scheduler test](test_intel223.cjs) also tries all 56 possible placements in that four-bar block.
- In a separate score, both clocks advanced at equal speed through a gap starting 40 ms before step 17. The scheduler arrived 354.4 ms late. The resulting 366.4 ms shift exceeded the correction limit. Both editors rendered a local Bass edit 0.454 ms after the new step 18 deadline. The note had been added 14.7 ms before that deadline. With a MIDI route, the edit waited for a later loop. Scene G reached bar 3 in both cases. The simulated output sent the rescheduled note and six clock pulses at the expected times.

These tests use modeled clocks during scheduling, offline Chromium rendering and simulated ports. They do not measure a physical Mac or instrument. Use the [2.22 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.22.0/studio.html) as `previous.html` and Studio 2.23 as `studio.html`.

```sh
node --test workstation/test_intel223.cjs
node workstation/test_intel223_ui.cjs previous.html studio.html
```

## Preparing the second step and later chords in 2.22

On a dense local Live start, the first note still has its 44 ms lead. When the very next step in the same scene has sound, Studio allows at least 75 ms to prepare it. The ordinary Live window is 36 ms. The [Intel restart study](clock-restarts-2.21.json) found two callbacks more than 41 ms apart. In each case, all three musical voices on the second step entered the scheduler 4.26 ms late.

After a pair of rolls with at least 16 voices each, Studio also checks the fourth and fifth following steps. If nine audible attacks fall in the first half of such a step, Live and Balanced retain 208 ms of preparation time for that chord. The existing 288 ms Live preview for the pair and two following steps remains in place. A stronger existing warning still takes priority.

These extensions apply to internal playback. Routing MIDI, arming Overdub, restarting or requesting a scene releases the extra preparation window. A step already in the queue may still defer an edit to the next loop. With a simulated 2 ms roll setup the [56-step pressure test](test_matched.cjs) reads 48 steps more than 112 ms early, compared with 37 in 2.21. The dense fixture deliberately repeats paired rolls.

### Replaying Intel deadlines

The [controlled comparison](test_intel222.cjs) uses separate audio and callback clocks. The [2.21 Intel results](results-2.21.md) supply the reported callback gaps, step margins and elapsed time to each late voice. Earlier polls are modeled. For step 2, the preceding reading assumes 50 blocks of 128 frames at 44.1 kHz, leaving 36.375 ms before the next attack. The return at block 64 reproduces the miss. For step 187, a simulated 112 ms pressure window before the gap reproduces the original 108.904 ms of setup time. Unreported voices add no modeled cost.

| Step | Callback gap | 2.21 misses | 2.22 misses | 2.22 least margin |
| --- | --- | --- | --- | --- |
| 2, two replays | 42.1 and 41.6 ms | 3 each | 0 each | 71.205 ms |
| 30 | 307 ms | 0 | 0 | 18.938 ms |
| 89 | 183.8 ms | 9 | 0 | 193.890 ms |
| 187 | 48 ms | 3 | 0 | 19.960 ms |
| 277 | 233.7 ms | 9 | 0 | 198.195 ms |

These results describe target steps under controlled assumptions. The recordings cannot establish the original scheduler state before each callback. No estimate of physical latency or stall frequency follows from the replay.

The [offline editor test](test_intel222_ui.cjs) renders the Bass input separately from the other tracks. It adds notes 14.7 ms before steps 2 and 12, checks a queued scene and armed Overdub, and records an outgoing note and six clock pulse timestamps on a simulated MIDI port. Use the [2.21 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.21.0/studio.html) as `previous.html` and 2.22 as `studio.html`.

```sh
node --test workstation/test_intel222.cjs workstation/test_traces221.cjs workstation/test_matched.cjs
node workstation/test_intel222_ui.cjs previous.html studio.html
```

## Protecting the steps after paired rolls in 2.21

In the [2.20 Intel desktop comparison](intel-apps-2.20.json), a 262.2 ms gap interrupted a dense passage. The scheduler arrived at step 415 just 15.546 ms late, below the restart threshold. Three notes and the reference marker missed their deadlines. The marker was ready 21.351 ms late. The preceding rolls on steps 412 and 413 gave advance notice of a busy passage, even though the delayed step itself had only four voices.

In local Live playback, Studio now looks for a step with at least 16 voice setups followed by another with at least 16 audible starts, including retriggers. It can schedule the second step and any audible steps in the following two positions up to **288 ms** early. This keeps an extra 80 ms beyond the usual dense window. The four-step per callback limit stays in place. The existing 400 ms guards for a long wake or slow setup still take priority.

Check **MIDI → Timing** for the paired-roll counter. An edit may need the next loop if its step is already prepared. The extra guard is canceled on a restart, manual scene request, MIDI route or Overdub. Already scheduled sounds keep their deadlines. Balanced and Stage use their existing queues.

The [step 415 replay](test_intel221.cjs) uses the measured late voice setup times, a simulated 262.2 ms gap and eight timer phases. It assumes the audio clock advanced at real speed through the gap. It schedules all 5,504 voices including 160 reference events. With the 2.20 editor, all four deadlines were missed at each phase. The 2.21 editor prepared all four before the gap with at least 275 ms remaining. These are simulated deadlines. A longer interruption, an isolated slow chord or a stall outside the protected passage can still make notes late.

The [scene test](test_intel221_ui.cjs) also interrupts steps 17 and 20 while switching from a 3/8 bar to a requested 4/4 scene. The second interruption cancels the first correction. It checks the displayed scene and seven rendered attacks against the schedule, then checks note and pulse times on a simulated MIDI output. MIDI playback keeps the original step intervals. Use the [2.20 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.20.0/studio.html) as `previous.html` and Studio 2.21 as `studio.html`.

```sh
node --test workstation/test_intel221.cjs
node workstation/test_intel221_ui.cjs previous.html studio.html
```

## Controlled replay

The [2.19 traces](rehearsals-2.19.json) supplied two examples. The [offline comparison](phase-2.20.json) schedules a marker-only score in the real editor with simulated clock readings, then renders a continuous minute in muted Chromium. All four recordings retained 160 of 160 aligned attacks and one restart. Measurements use one median offset against the original reference over all 32 bars. Each reported final residual is the last attack’s offset less that median.

| Scenario | 2.19 final residual | 2.20 final residual | 2.20 returns at step | 2.20 largest deviation |
| --- | ---: | ---: | ---: | ---: |
| Apple silicon, step 373 at 48 kHz | +98.325 ms | −0.008 ms | 428 | 123.670 ms |
| Intel model, step 281 at 44.1 kHz | +105.691 ms | −0.001 ms | 340 | 105.442 ms |

The [Apple silicon browser result](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156387982800) recorded a 304.7 ms wake gap. At step 373 the callback arrived 86.333 ms late. The restart moved the deadline forward by 98.333 ms, then a voice and the marker both missed the revised deadline by 25.333 ms. The audio replay reproduces the marker delay. The [scheduler tests](test_phase.cjs) retain both missed deadlines.

The [Intel desktop result](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156381692762) records a 462 ms gap, one restart in bars 21–24 and a 105.714 ms peak residual. The exact restart step and shift are unknown. The replay uses that peak as a hypothetical shift at the first step of the block. The scheduler test also tries all 56 possible placements in the block. Neither replay estimates how frequently this happens on a physical Mac.

Use the [2.19 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.19.0/studio.html) as `previous.html` and the 2.20 editor as `studio.html` in the repository root with Playwright Chromium available.

```sh
node --test workstation/test_phase.cjs
node workstation/test_phase_ui.cjs previous.html studio.html
```
