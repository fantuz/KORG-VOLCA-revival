# Finding a late setup outside the recorded probes

The [Studio 2.8 Intel Mac repeat](stalls-2.9.md) reported one late voice in run 4 while every roll and probe still had positive margin. The saved report cannot tell us which voice ran late. The [offline diagnostic](trace_late.cjs) adds that information for new synthetic runs while [issue 57](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) remains open.

## Run locally

Use the repository checkout with its bundled `studio.html`, Node 24 and Playwright 1.62.1 with Chromium installed. From the repository root, choose a command.

| Command | Purpose |
| --- | --- |
| `node workstation/trace_late.cjs` | Observe one sustained Balanced and Live pair. |
| `node workstation/trace_late.cjs --runs=3` | Repeat in fresh pages. Choose from one to four pairs. |
| `node workstation/trace_late.cjs --inject` | Deliberately delay one ordinary Balanced event. Keep this output separate. |

The tool opens a muted, offline browser with a temporary profile, blocks MIDI discovery and loads the local editor. It prints one JSON line per pair with the editor SHA-256, Chromium version, OS and architecture. No project file, microphone or physical instrument is needed. This is a developer diagnostic separate from the release package. The output has its own format, `studio-voice-diagnostic/1`.

Each mode covers 56 steps and 688 voice setups. Of those, 344 belong to the load mix on roll steps, 324 to the load mix on ordinary steps and 20 to recorded probes. Only late setups create event records, bounded by those 688 calls per mode. The command checks fixture counts, total and minimum margin against the regular benchmark, then cross-checks the existing roll and probe summaries. If the command exits with an error, treat the results as incomplete.

The [two example runs](voice-trace-2.9.json) used the released editor with a synthetic score on Windows. The ordinary pair recorded no late setups. With one deliberate hold, the ninth voice of step 47 on track 22 (Beats Crash) finished 70.167 ms late. All 20 probes were present. This illustrates the diagnostic with an invented delay. The cause of the original 2.8 miss remains unknown.

## Interpret a record

| Field | Meaning |
| --- | --- |
| `step`, `voice`, `track` | One-based position in the run, setup order within the step and Studio track. |
| `source`, `group`, `part`, `note`, `offsetTicks` | Which mix and step type, instrument and lane, MIDI pitch and offset from the step at 96 ticks per quarter. |
| `windowMs`, `wakeGapMs` | Scheduling window at entry and the most recent callback interval. A single callback can cover several steps. |
| `stepMarginMs`, `restarted` | Time left when entering the step and whether Studio subsequently moved its deadline. |
| `setupElapsedMs` | Time from step entry through this voice. It includes all earlier work on the step. |
| `readyMarginMs` | Time left at the end of setup, relative to the individual onset including its offset. A negative value means late. A very small miss can round to zero. |
| `startShiftMs` | Difference between the mixer’s requested and returned start on the audio clock. It can be zero even if setup finished late. |
| `holdMs` | Extra controlled wait on the audio clock, or `null` for ordinary observation. |

The wrappers reuse the original step and voice timestamps. They leave the transport clock, playback order and deadlines intact. Capturing event identities, counting calls and allocating records still adds work. Keep instrumented runs separate from release timing studies. This measures scheduling, without measuring the acoustic result of individual load voices.

## Check the tracer deliberately

The opt-in example waits until at least 67.278 ms past the requested onset of the ninth voice on step 47, track 22, **Volca Beats → Crash**. Both the host timer and the audio clock continue running. The script checks for that event in the Balanced late list, with note 49 and a negative ready margin. Live receives no injected delay. Other stalls remain visible if they occur.

That step is an ordinary step with no recorded probe. Its location and instrument are synthetic choices. Only the target lateness comes from the earlier Intel Mac observation. The experiment cannot recover missing details from an old report.

In a local Windows x64 check on the [2.9 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/aefbd5372ba5d48e72a444ff2ca5332704957982/studio.html) with Chromium 151.0.7922.34 at 48 kHz, both modes completed without late setups in the first pair. In the injected pair the tracer found precisely one late voice on the selected track. Its step began with 60.5 ms available and its setup finished 130.667 ms after step entry, leaving a −70.167 ms margin. The mixer shifted its start by 67.5 ms. All 20 probes were detected and the roll and probe late counts were both zero. This demonstrates why those two counts alone cannot locate every miss.
