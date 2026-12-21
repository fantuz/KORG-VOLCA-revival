# One-minute rehearsal

## Scheduling stalls in Studio 2.25

Choose **MIDI → Timing → One-minute rehearsal** and run **Live** with
**23 parts**. Start with the Interactive audio buffer, then compare
Balanced on the same output. Keep the rehearsal mode and system load
the same. Save the report for each take, including any interrupted run.

**Scheduling stall** appears when a scheduler callback follows a gap of
at least 125 ms and at least one voice misses its deadline on a step
scheduled by that callback. Studio keeps the first affected step visible.
A long gap with enough headroom does not trigger this warning. A slow audio
clock can occur independently. Check the sustained warnings as well.

- **Entry** is the time left until the step deadline when scheduling began,
  before any restart. Positive entry with a negative **least margin** means
  a voice became late during setup. The margin uses each voice's own offset.
- **Grid offset** compares the queued step deadline with the same step on
  the original 7/8 timeline. A delayed voice can have zero grid offset.
- **Next sounding step** shows the following step with voices. Check its
  margin and grid offset to see if the scheduler had time to spare again.
  A positive margin cannot establish that every output sounded on time.

When a stall occurs the rehearsal JSON includes a bounded `stall` record.
Snapshots and interrupted files can contain the warning before the next
step is available. Their readings describe scheduling only. The CSV adds
the same fields at the end of each row as take-wide values. Older completed
reports still open. Studio uses their first 128 detailed misses to identify
an affected step. A missing next step stays unavailable. Older Studio
versions may reject new files containing this field.

### Replay the seven late voices at step 227

On [macOS 26, Balanced retry 5](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50803051470/job/156804464592)
a callback followed a 249.6 ms gap. Step 227 in bar 17 began with 3.5 ms
to spare. Six ordinary parts and the marker missed their deadlines.
The marker finished setup 28.5 ms late. The grid offset was zero.
Neither sustained slowdown check triggered. See the [original 2.24
observations](mac-clocks-2.24.md).

The [replay](replay_clock225.cjs) uses the actual score, scheduler and
seven recorded setup times. Voice two had a 12-tick note offset and
finished on time. The simulation assigns it the first voice's setup time.
The original report did not log step 228's headroom. In the model, step
228 is due 150 ms after 227. Waiting 10 ms after the late marker and
spending 8 ms on setup leaves 103.5 ms. With a 110 ms wait, 3.5 ms
remains. Both modeled steps keep the original phase. These calculations
do not measure speaker or MIDI latency.

```sh
node workstation/replay_clock225.cjs
node --test workstation/test_clock225.cjs
node workstation/test_clock225_ui.cjs studio.html
node workstation/test_clock_restarts225.cjs studio.html --smoke
```

The [hosted comparison](../.github/workflows/studio-clock-restarts-225.yml)
uses eight fresh browser pages on each Mac. Interactive and Balanced
each get two direct starts and two retries after canceling in the first bar.
The second group reverses the first group's order. The shortened smoke
run checks only the paths and isolation. It cannot measure a full minute.

## Check both sides of bar 20 in Studio 2.24

Open **MIDI → Timing** and use **Interactive** for the first run. Under
**One-minute rehearsal**, choose **Live** and **23 parts**. Leave recording
preparation for a separate pass. A rehearsal cannot start during preparation.
Choose **Run 60 s** and keep Studio in front. Watch for a sustained slowdown
in bars 1–20, which can appear as early as the second complete interval.
**Save clock snapshot** keeps the latest readings while the run continues.
A save dialog can disturb timing. Save the final report separately.

Studio starts the first series when recording arms. At the first observed
downbeat of bar 21, it starts a second series. The warning compares successive
intervals of at least one second each. Both must advance by less than 95% of
elapsed time and together lose more than 125 ms. Once triggered, a warning
stays visible even if the clock recovers. The two times in each warning
measure elapsed seconds from the start of that series. A time of zero
identifies the first interval, which can only be flagged after the second.
The detector never changes playback, timing mode or output.

Full-minute JSON reports, snapshots and interrupted runs add `before20`
pairs of elapsed and audio milliseconds. Reports reaching bar 21 also include
`after20`. No pair straddles the boundary. A slowdown spanning the boundary
can therefore escape both warnings. Compare the four-bar totals in the
clock CSV, which also include the unfinished fraction of each series.
Files from earlier versions still open. Missing readings remain unavailable.

### Compare audio buffers on one Mac

1. Keep the same power source, output and rate. In **MIDI → Timing**, set
   **Audio buffer**, then choose **Apply buffer**. Keep the rehearsal mode
   on **Live** for all three buffer requests, including **Balanced**.
2. In a fresh window, test Interactive directly, Balanced after canceling
   in bar one, then Playback directly. Repeat in fresh windows with
   Interactive after cancellation, Balanced directly and Playback after
   cancellation. On each retry press **Run 60 s** as soon as available.
   Keep partial reports and note the buffer and start method for each file.
3. Reverse the order of all six runs. Repeat the comparison on the external
   interface separately. Use the [Intel worksheet](../docs/studio-2.24/intel.html)
   to compare web and desktop with the same buffer and start method. A
   requested buffer does not establish the actual device configuration.

The [2.24 workflow](../.github/workflows/studio-clock-restarts-224.yml) runs
twelve muted rehearsals per Mac on the hosted default output. The 1.5 s
retry wait falls outside the measured minute. For a local repeat on macOS
use Node, Playwright and Chromium from the repository root.

```sh
node --test workstation/test_clock224.cjs workstation/test_clock223.cjs
node workstation/test_partial_clock_ui.cjs studio.html
node workstation/test_clock_restarts224.cjs studio.html
```

Use `CONTROL_ORDER=reverse` to start with the reversed order. Add
`--smoke` for three shortened four-bar checks, including one retry.
Smoke mode simulates the Mac retry policy on other platforms. It cannot
measure a full minute, compare both series or stand in for a physical Mac.

## Check the clock after bar 20 in Studio 2.23

In **MIDI → Timing → One-minute rehearsal**, choose **Live** and **23 parts**.
After one second, **Save clock snapshot** downloads the latest clock readings
without stopping the rehearsal. Keep the window in front. The download or a
save dialog can itself affect timing. Open this JSON later with **Open
rehearsal JSON**. A snapshot has the reason `snapshot`. It cannot verify
attacks, replace a complete recording or predict whether the minute finishes.
If the clock later times out, save that partial report separately.

Starting at the first observed boundary after bar 20, Studio measures
non-overlapping intervals of at least one elapsed second. Each interval
ends with the first scheduler observation after one second. Studio reports
the first pair in which **both** intervals advance by less than 95% of
elapsed time and together lose more than 125 ms. Times are relative to the
observed boundary. A single long gap does not qualify by itself. A slowdown
warning stays visible even if the clock recovers. It never switches the
buffer, starts audio or changes Play or Record.

The JSON field `after20` holds up to 150 pairs of elapsed and audio
milliseconds. The final fraction of a second still counts in the four-bar
totals. Earlier files and runs stopped before this boundary have no such
measurements. Their existing blocks still open. The clock CSV retains its
four-bar observations. Use the JSON in Studio 2.23 or later for individual
readings.

For a repeatable check, keep the same system output and compare fresh
starts with retries after canceling in the first bar. Repeat in reverse
order. Under **Audio buffer**, try **Interactive** and **Playback** with
**Apply buffer**, repeating the same four runs per request. Restore your
usual setting afterward. The browser may ignore a buffer request, and
larger buffers can delay the first sound. Repeat separately on the
built-in output and an external interface. The [Mac comparison](../.github/workflows/studio-clock-restarts-223.yml)
uses only the hosted default output. It cannot measure speaker latency.

```sh
node --test workstation/test_clock223.cjs
node workstation/test_partial_clock_ui.cjs studio.html
node workstation/test_clock_restarts223.cjs studio.html
```

The last command runs eight minutes of score on a Mac. Use
`CONTROL_ORDER=reverse` to start with the other order. Add `--smoke` on
any platform to simulate the Mac retry policy with two four-bar runs.

## Restarting on a Mac in Studio 2.22

After canceling a timing rehearsal, press **Run 60 s** again when you are
ready. On a Mac, Studio allows 1.5 seconds from the previous audio clock
closing to the next opening. Time you already spent waiting counts. The
message shows how much time remains when you press Run. **Cancel rehearsal**
also works during this wait, with no new audio connection. The same rule
applies after a timeout or an interrupted close. Leave Studio in the
foreground. If the browser needs a fresh button press, Studio asks you
to retry. A separate startup check still requires two clock advances.

The pause applies only to retrying the private timing rehearsal. Fresh
rehearsals, ordinary Play and Record and the short timing pair keep their
usual starts. Save a partial report before retrying. The pause is outside
the capture deadline and the elapsed and audio times shown in the report.
The [2.21 results](results-2.21.md#mac-clocks-after-cancellation) motivated
this choice. A moving clock at startup can still slow down later.

### Comparing release intervals

The [2.22 study](../.github/workflows/studio-clock-restarts-222.yml) uses
one muted Chromium browser per Mac with the same default output and a
fresh page for each trial. Run `node workstation/test_clock_restarts222.cjs studio.html`
on a Mac. Each host repeats six conditions in reverse order. Direct runs
start without cancellation. The other five cancel in bar one and click Run
as soon as available. Four trials override only the minimum release interval
with 0, 500, 1,000 or 1,500 ms. The fifth uses the built-in Mac timing.
An automatic delay and a manual delay are never added together.

Compare `gapMs` from confirmed closure to requesting a new audio context
and `requestMs` from pressing Run to that request. Even a zero setting can
have a nonzero actual gap. A timeout retains the partial capture. The next
one-second observation checks reopening and cannot replace the lost minute.
The study requests no MIDI access and cannot measure physical audio delivery.
Use `--smoke` for three short checks with simulated Mac detection on any OS.
Keep those results separate from actual Mac trials.

## Reopening the clock in Studio 2.21

Cancel a rehearsal in **MIDI → Timing** and start it again. Studio first
joins any pending close for up to 300 ms. If the previous timing context
is still open, Studio refuses the new take. A rejected close can be retried.
This check keeps the two private audio graphs from overlapping.

After a cancellation, timeout or other interrupted rehearsal, Studio checks
the new clock during its normal warmup. A positive clock value alone is
insufficient. Studio waits for two forward readings covering at least 12 ms
of audio since the check began, alongside the usual startup requirements.
Suspension or backward movement resets that evidence. If the clock still
cannot qualify after ten seconds of polling, the check stops before arming
the recorder. The 150-second rehearsal deadline is unchanged.

The **Before recording** line shows audio and elapsed milliseconds from
these checks. It appears only for a fresh restart and is separate from the
downloaded report. It excludes worklet arming, playback and speaker latency.
During capture, a block at least one second old and over 125 ms behind shows
a slow-clock warning. The warning clears as the block recovers or the next
block begins. Check the accumulated delay below before relying on playback.

For a comparison, use the same output and Live mode with 23 parts. Keep
the browser in front. Repeat immediate starts and starts after a 1.5-second
pause, then reverse the order. In 2.21 the pause is manual.
Save any partial report before starting again. After a
timeout, check startup and the first second of the next rehearsal separately.
A healthy opening does not guarantee a steady minute.

## Did the audio catch up?

In 2.20, **MIDI → Timing** compares elapsed time with audio progress at every four-bar observation. Look below the four clock windows for the first point more than 125 ms behind, the peak cumulative delay and the final difference. Earlier small losses add up. A return to normal speed stops the delay growing, but the clock only catches up when the accumulated delay returns to 125 ms or less. A later relapse is a new delay.

A partial block reports the last observation before interruption. It cannot date a particular missed note. A timeout remains a timeout even if the clock later advances. Saving the complete or partial JSON retains the observations needed to repeat the calculation. Open one of the archived **Partial-macOS-26** recordings in the offline package to inspect it without an instrument.

For a different problem, see [returning to the beat](phase-recovery.md). That correction addresses a shifted schedule when the audio clock is still running.

## Cancel and restart in Studio 2.19

Select **Cancel rehearsal**. Studio stops its private timing recorder,
discards unsaved probe audio and disconnects the silent monitor. The
clock readings already collected remain available as a partial report.
The editor's own recorder, project and MIDI settings stay separate.

When **Run 60 s** is available, you can start again. There is no fixed
cooldown. If the driver has yet to release the previous timing context,
Studio refuses to open a second one. Wait briefly and try again. If that
message persists, save your project and reopen Studio. The controls can
return after a 300 ms wait for closure, even while the device is still
finishing. A rejected close gets another attempt on the next timing check.

On a Mac, run **Live** and **Probes only**, cancel in the first bar and
restart immediately. Repeat with **23 parts** on the same output. Keep
the two reports, including any timeout. Run each score again from a fresh
window without a cancellation. Compare the four clock windows, missed
voices and probe alignment. A fast start or prompt context closure alone
cannot establish a stable clock for the full minute.

## Locate a slow passage in Studio 2.18

Open a full or interrupted report and expand **Block times**. The first and
last 15 seconds can both look healthy while playback slows in between.
Check **Bars 9–16** and **Bars 17–24** and the **Slowest completed block**.
Speed is audio time divided by elapsed time across the selected blocks.
The display uses the first block in a tie. A partial tail or a block with
zero elapsed time cannot win this comparison.

Try the [interrupted Mac reference](../docs/studio-2.17/Partial-macOS-15.json).
It begins at about 100%, then slows to about 20% in bars 17–24. Its final
window is unavailable. The longest wake gap in bars 17–20 was 82.7 ms.
That gap alone cannot explain nearly 39 seconds spent on 7.5 seconds of
audio. An unfinished block at least one second old and over 125 ms behind
shows its own speed during the test. No timer setting changes automatically.

The clock CSV keeps the existing columns and adds two `middle` rows after
`last`. Use the bar numbers to order them. Only complete pairs of blocks
receive a window measurement. Earlier Studio reports still open.

## Run a test

Use **MIDI → Timing → One-minute rehearsal** before a long set. Stop transport
and recording, disconnect Studio’s MIDI ports, finish any other checks and
keep the window in front. Choose **Balanced**, **Live** or **Stage**, leave
**Load** on **23 parts**, then select **Run 60 s**. Allow for setup, analysis and a slow audio clock. The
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
An overall difference of more than a second is highlighted even if the
probe recording is complete. Both durations are repeated on each CSV row
in milliseconds. Older reports leave the durations blank. A frozen audio
clock stops the run after ten seconds without progress. A separate hard
limit of 150 seconds bounds capture of the full minute.

### Compare the clocks

Studio 2.17 compares the **first 15 seconds** (bars 1–8) with the
**last 15 seconds** (bars 25–32). Each window uses two completed four-bar
blocks. Speed divides total audio progress by total elapsed time. A change
from 100% to 80% means the clock lost 20 percentage points. The score
defines the windows, so a slow clock can take longer than 15 seconds to
finish one. A timeout leaves any unfinished window unavailable.

Read the longest scheduler wake gap in each window alongside clock speed.
New full reports also count recorder clock jumps for the entire take and
compare processed frames with the WAV length. A clock jump can occur
with matching frame counts. Even 160/160 attacks can have a misaligned
trace. Keep these observations separate when comparing **23 parts** and
**Probes only** under the same conditions.

**Export clock CSV** saves both windows and each completed block. Use
**Export partial clock CSV** after a timeout or cancellation. The unfinished
tail has its own row and never substitutes for bars 25–32. Unavailable
windows and unknown recorder counts have blank measurements. The original
**Export rehearsal CSV** keeps its existing block and voice columns.
Previous reports still open. New full JSON files add a validated
`recorder` object with `frames`, `wavFrames` and `jumps`. Use Studio
2.17 or later to open these files.

For each group of four bars, compare **Elapsed s** with **Audio s**. Studio
samples both clocks in the same scheduler callback. A block ends at the
first observation past the next actual downbeat. The first includes setup
lead and the last includes the tail. **Wake ms** is the longest gap between
callbacks ending in that interval. **Focused** means every sample found the
document visible and focused. **Blurred** records a loss of focus and
**Hidden** records at least one hidden sample. A host can report a visible
document in an automated run. These observations cannot establish which
physical window was in front or detect every brief focus change.

Studio flags a block if the two durations differ by more than 125 ms, one
eighth of the full-minute warning threshold. These thresholds help locate
slowdowns. They are unrelated to individual note deadlines. For example,
an audio clock advancing 7.5 seconds over 15 elapsed seconds can produce
perfectly aligned probes yet play half as fast as expected. A long wake
gap with matching clock advances instead points to a scheduling delay.

Save the first report and run **Probes only** on the same host in the
same mode. This keeps the 160 probes, recorder, tempo and timeline, with
no backing mixer or load signal check. The normal startup and scheduling
policies still adapt to the lighter score. Repeat in reverse order. If both
are slow, investigate the audio device and host conditions before attributing
the slowdown to synthesis. Compare a foreground desktop run with the same
browser test. Record whether it was a hosted or interactive session. Keep
failed or timed-out attempts in the log alongside completed reports.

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
  the timing checks and each enabled load block had signal. Check the numbers even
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
detail. Studio 2.11 adds the load, clock assessment, per-block durations,
wake gap and window observations to CSV for newly measured reports. Earlier
files reopen without invented measurements. No audio, device identifiers,
project names or MIDI traffic are saved.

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
node workstation/test_long_ui.cjs studio.html --full --mode=balanced --reference --json=probes.json
```

The default smoke run shortens the score to one four-bar block (7.5 s).
Only `--full` measures the whole minute. Use `--mode=live` or `--mode=stage`
for another mode. With `--browser=chromium` the script runs muted in a fresh
browser context. The script also checks MIDI isolation, cancellation, file
round trips and the narrow layout. Each run prints one JSON line. Choose a
new output path each time. The script fails on an incomplete report unless
`--observe` is set. Even in observation mode, missing browser support, a
timeout, an invalid report or a failed isolation check fails the command.

For a packaged Mac build, set `STUDIO_LONG_MODE=balanced` (or `live` or
`stage`) when running `python desktop/pack.py` on macOS. The smoke test
runs the same 23-part minute in a muted, hidden Electron window after the
short trials. Look for `Studio desktop rehearsal ` followed by a single JSON
object. A result marked `unavailable` records a failed attempt and cannot
be opened as a completed rehearsal. Separate clean-install checks skip this
test. For an interactive comparison, launch Studio normally and run both
loads through **MIDI → Timing**.

### Repeat the cancellation comparison

Save the [Studio 2.18 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/1bf06c46b38419f86f231f5ad6ca3faa6f04caf9/studio.html)
as `previous.html` with its original bytes. Use the 2.19 editor as
`studio.html`. Run the following from the repository root.

```sh
node --test workstation/test_benchmark_units.cjs workstation/test_long.cjs
node workstation/test_clock_restarts219.cjs previous.html studio.html
```

The [Mac workflow](../.github/workflows/studio-clock-restarts-219.yml)
repeats the four cases with `CONTROL_ORDER=reverse` on a second host.
Each case uses a fresh muted browser and one page for cancellation and
restart. The test observes the first positive clock reading every 10 ms,
the recorder arm, its stop or discard and the close promise. All history
timestamps use the page's clock in milliseconds. The audio clock values
`seconds` and `armClock` are in seconds. `detached` records whether the
recorder's message handler was gone when the cleanup call returned.

Add `--smoke` for a four-bar restart. Full comparisons use 32 bars.
The study retains interrupted timelines separately from full reports.
A completed study can contain a timeout. The original release check
still fails on a timeout. Neither check measures physical audio delivery.

### Finding the first unmatched marker

A full attack count can hide a matching failure. When the count is full but an attack cannot be assigned to its expected marker window, new reports include `firstUnmatched`, numbered from 1. The results display identifies the marker and its four-bar block. The capture stays incomplete and block peaks stay blank. Older reports that omitted the index still open. Their original first mismatch cannot be inferred from the totals.
