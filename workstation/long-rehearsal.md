# One-minute rehearsal

Use **MIDI → Timing → One-minute rehearsal** before a long set. Stop transport
and recording, disconnect Studio’s MIDI ports, finish any other checks and
keep the window in front. Choose **Balanced**, **Live** or **Stage**, then
select **Run 60 s**. Allow for setup, analysis and a slow audio clock. The
progress bar tracks scheduled bars. **Cancel rehearsal** or closing the MIDI
dialog stops the test. An earlier result remains available after cancellation
or an invalid import.

The test uses its own score, silent monitor, audio context and recorder. It
makes no MIDI requests, plays no sound through the speakers, and leaves your
project and playback mode alone. It does use CPU and memory while active.
Wait until a break between performances.

## Read the result

The nominal minute describes the score. Studio also shows elapsed time and
audio clock advance during playback, including the scheduling lead and tail.
An excess of more than a second of elapsed time is highlighted even if the
probe recording is complete. Both durations are repeated on each CSV row
in milliseconds. Older reports leave the durations blank. A frozen audio
clock stops the run after ten seconds without progress. A separate hard
limit of 150 seconds bounds capture of the full minute.

One clock drives 32 bars of 7/8 over a minute. Two alternating seven-step
scenes run under each bar. The load includes 23 parts, a generated sample,
tempo changes and rolls. The scheduler sets up 5,344 load voices and 160
probes across 448 steps. A separate meter checks for a nonzero load signal
in each four-bar block. It ignores the first bar of each block to exclude
early reads of the previous block. A positive check cannot verify every
part or every sample. Only the probes feed the temporary audio capture.
That lets the detector compare their attacks with one four-bar offline
reference repeated eight times.

- **Captured** means all probes matched, the recording and reference passed
  the timing checks and each load block had signal. Check the numbers even
  on a complete capture. It can still have late voices or clock restarts.
- **Incomplete** means at least one of those checks failed. A dash in the
  peak column means the trace could not support a per-block comparison.
  Keep the report for diagnosis and try again in the foreground.
- **Late parts**, **Late rolls** and **Late probes** count voice setups
  finished after their deadline. The first column covers ordinary load steps,
  the second covers all load voices on the last two steps of each seven-step
  scene, and the third covers probes on any step. A late step is counted at
  the beginning of scheduling. Several voices can miss their deadlines on
  a single on-time step.
- **Margin ms** is the least time left after setting up a voice. Negative
  values show lateness. **Peak ms** is the largest absolute probe deviation
  in four bars after subtracting one median offset for the entire take.
  A delay after a restart stays visible across block boundaries.
- **Late voices** lists the first 128 misses in scheduling order, including
  ordinary parts away from probes and rolls. All later misses still count in
  the totals. Step, voice within that step and track start at one. Due and
  ready times are milliseconds relative to the first scheduled step on the
  audio clock. Start shift records the mixer’s correction to the requested
  onset. Wake gap is the time between scheduler callbacks.

**Save rehearsal JSON** preserves the summary, block counts and bounded list
of late events. **Open rehearsal JSON** reads a local `studio-rehearsal/1`
file up to 128 KiB. Keep these reports separate from paired timing JSON.
**Export rehearsal CSV** writes one row per block followed by late-event
detail. No audio, device identifiers, project names or MIDI traffic are saved.

Repeat in each mode with the same output device, sample rate and system
load. Record the Studio version and environment alongside each file. A
single run cannot establish a reliable worst case. This measures internal
scheduling and recorded probe timing. Speaker latency, MIDI cables, hardware
response, real song playback and live input need separate measurements.

## Reproduce from the source checkout

Use Node with Playwright and its Chromium browser installed. From the
repository root, run the following commands.

```sh
node --test workstation/test_long.cjs
node workstation/test_long_ui.cjs studio.html
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --json=rehearsal.json
```

The default smoke run shortens the score to one four-bar block (7.5 s).
Only `--full` measures the whole minute. Use `--mode=live` or `--mode=stage`
for another mode. With `--browser=chromium` the script runs muted in a fresh
browser context. The script also checks MIDI isolation, cancellation, file
round trips and the narrow layout. Each run prints one JSON line. Choose a
new output path each time. The script fails on an incomplete report unless
`--observe` is set. Even in observation mode, missing browser support, a
timeout, an invalid report or a failed isolation check fails the command.
