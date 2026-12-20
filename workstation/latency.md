# Timing a performance

In Studio 2.20, an isolated mid-song stall can trigger [a gradual return to the beat](phase-recovery.md) during local Live playback. The first late attack stays in the measurements.

[Studio 2.16](warm-start.md) changes the first dense Live Play after a preview and the lookahead after a severe stall.

Studio 2.10 can shorten the initial wait for local Balanced playback. See [cold starts and timing fields](startup.md) to read the preparation times. Test longer passages separately with [one-minute rehearsal](long-rehearsal.md).

## Repeated stalls in Studio 2.9

[Late load voices](stalls-2.9.md) can occur while every measured probe sounds on time. During repeated delays Studio can prepare busy local Balanced steps up to 400 ms ahead. A last-second edit may wait for another pass. For live edits, connected ports and overdubs the existing exclusions apply. [Measure the first sound](first-audio.md) separately.

## Balanced starts in Studio 2.8

A cold start is the first internal transport start on an audio context. For a busy opening step (eight or more audible events, counting retriggers), Balanced starts setting up voices earlier. It moves 93 ms of its initial wait into scheduling. A newly opened audio clock normally has a 307 ms warm-up target and 128 ms lead in this case, compared with 400 ms and 35 ms previously. Both target 435 ms. This is an audio clock budget. A running context, recording setup, audio drivers, timer resolution and the time taken by the browser can change the actual wait. If the context has already warmed up, expect up to 93 ms extra before that first sound. A live recording can include more pre-roll.

The opening window permits the scheduler to queue that step immediately. It expires on the first step. Further starts retain 35 ms. Sparse, Live and Stage starts, armed note entry, listening or sending via a connected MIDI port and external clocks retain their usual behavior. The same policy runs in the [silent timing check](benchmark.md) and the desktop and web players. The score and attack detector are unchanged.

The [Intel Mac example](intel.md) explains why a late first sound and a long timer gap need separate checks. To judge responsiveness compare time to arm, scheduling lead and the recorded first attack together. Worst deviation subtracts a take's median offset, so it cannot measure startup latency.

## Inspect a dense roll in Studio 2.6

Run a silent Dense or Sustained check, then open [Dense roll timing](timing_compare.md#dense-roll-timing) in **Compare saved timing**. Inspect both roll steps and the repeated probes to distinguish a late callback from a voice that finished setting up late. Studio keeps the 2.5 scheduling window and the same reference score. The new report reuses existing audio clock readings.

In one muted Windows x64 Chromium 151 check at 48 kHz, both modes captured all six dense and all 20 sustained probes with no late setups. The smallest sustained Live setup margin at a roll start was 142.333 ms. Its largest absolute probe deviation at sampled roll starts was 0.023 ms, compared with 0.289 ms over the whole take. This checks that the two metrics are distinct. One pair per workload says little about tail latency on other hosts.

## Studio 2.5 and the first dense step

The [Studio 2.4 Intel Mac measurements](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49693709278/job/153073577591) showed that a callback can arrive in time but finish building voices too late. In sustained Live pair 3 on desktop, step 48 began with 64.867 ms to spare. By the time the marker voice was ready the deadline had passed by 42.525 ms. In Chromium Balanced pair 4, step 20 went from 70.085 ms early to 83.747 ms late. Both were the first step of a dense roll. The [repeat job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49694806900/job/153077264840) did not reproduce those delays.

During local Live or Balanced playback, Studio now checks one upcoming step for 16 or more voice starts, counting active parts, chord notes and repeated hits. A busy step can use the existing 208 ms scheduling window before its first note. Previously, the scheduler could only react after building those voices. The silent dense and sustained benchmarks use the same check on the load mixer and keep the same score, detection, start lead and callback limits. The new `previewGuards` count in a saved probe reports how often the scheduler requested that window in advance. The actual queue can be shorter.

The check skips the first step, Stage, step writing, a still-pending request at the downbeat and connections to MIDI inputs or outputs. The playhead can already have consumed a scene request by this check. See [replacing a scene near the downbeat](edit-feedback.md#replacing-a-scene-near-the-downbeat). The scheduler still reads the score when it queues the step. Once queued, edits to that step can take effect later. The early window ends at that step. Existing protection for later steps and recurring timer gaps remains active. A surprise stall, especially on the opening note, can still cause a late setup.

### Controlled comparison

The [timing test](test_matched.cjs) simulates 56 steps with 668 background voices at the sustained score's tempos. Step setup costs 2 ms except for the first step of each of eight rolls, with the cost below. Each simulated voice uses its step's earliest deadline. Both Live and Balanced gave the following results. Stage stayed unchanged.

| Setup per first roll | Late setups before | Late setups with advance notice | Steps queued over 112 ms ahead before | Steps queued over 112 ms ahead with advance notice |
| --- | ---: | ---: | ---: | ---: |
| 2 ms | 0 | 0 | 29 | 37 |
| 92 ms | 160 | 0 | 24 | 37 |
| 154 ms | 40 | 0 | 45 | 49 |

The larger setup cost triggers existing repeated-gap protection more often, which explains the lower baseline miss count at 154 ms. A 400 ms stress case still records late voices, late steps and restarts. These simulations test the tradeoff between scheduling earlier and keeping edits responsive. Test real machines separately with [matched recordings](timing_compare.md).

## Select a mode

Open **MIDI** with the transport stopped. Choose **Live** to hear edits closer to the next step, or **Balanced** to give the scheduler more room when the computer is busy. Choose [Stage](stage.md) for a prepared set when a longer queue is acceptable. Timing works with software instruments alone. No MIDI permission is required. The choice applies to this session and leaves the project and file exports unchanged.

| Internal transport | Balanced (default) | Live | Stage |
| --- | ---: | ---: | ---: |
| Minimum age of a new audio clock before Play or Record | 400 ms, or 307 ms for a dense local opening | 60 ms, or 40 ms for a dense local opening | 400 ms |
| Lead on the first internal Play or Record with a new audio clock | 35 ms, or 128 ms for a dense local opening | 24 ms, or 44 ms for a dense local opening | 100 ms |
| Lead on later starts with the same clock | 35 ms | 12 ms | 100 ms |
| Normal scheduling window | 75 ms | 36 ms | 400 ms |
| Requested scheduler wake interval | 20 ms | 8 ms | 20 ms |

[Studio 2.15](live-start.md) shifts 20 ms into setup for a first local Live step with at least eight attacks. The warm-up runs only while a new audio clock is younger than the threshold. It stays outside the take. A warm context can skip it. All three modes request interactive Web Audio. Monitoring an incoming note or tapping a pad does not wait for a transport window. Following an external MIDI clock uses incoming pulses instead of the internal timer. The profile cannot change your interface buffer size or instrument response.

Studio 1.6 gives Live an extra 12 ms to set up the first scheduled notes. In the [1.5 experiment](https://github.com/fantuz/KORG-VOLCA-revival/blob/9efb16e/workstation/results-1.5.md#a-longer-lead-for-the-first-note), two of six Linux Chromium takes at 12 ms completed first-voice setup after the target. At 24 ms, all six finished before the target. The later downbeat is the cost of that extra margin.

The first internal start gets this protection even when previewing a note or arming the recorder has already started the audio clock. Cancelling during warm-up or waiting for external clock does not consume it. Stopping, resetting statistics or changing timing modes keeps the same clock. Live returns to a 12 ms start lead after an internal start in any mode.

## Repeat a controlled test

Disconnect MIDI and choose **MIDI → Timing → Compare timing**. Choose [one, three or four pairs](repeat.md) and keep Studio visible for every silent take. Four pairs test each order twice. **Save results** downloads JSON. Repeat with **Dense** under **Workload**, then compare with the desktop preview on the same machine. Start with attack count and missed deadlines, then compare the variation around each take’s median offset. See the [test method](benchmark.md) and [earlier release measurements](https://github.com/fantuz/KORG-VOLCA-revival/issues/54).

## What happens during a busy passage?

Studio prepares upcoming steps early. An edit that arrives after a step is prepared may have to wait for the next loop. In Live and Balanced, normal lookahead stays short so that performers can still change upcoming notes.

- Live temporarily prepares 75 ms ahead if the timer gap reaches 24 ms. This lasts for eight on-time steps. A missed step raises that protection to 32 steps.
- In **Live or Balanced**, a timer gap of at least 50 ms or less than 6 ms left after preparing a voice temporarily extends lookahead to 112 ms. This lasts for four on-time steps. Another trigger renews the protection. Studio then returns to the previous scheduling window. Neither rule changes tempo or the start lead.
- In **Live or Balanced**, preparing 16 voices in a single step extends the window to 208 ms for the next three on-time steps. A second dense step renews the extension. Sustained rolls can keep this wider window active. Edit early during those passages. See [replaying a long scheduler gap](stall-recovery.md).
- [Repeated long timer gaps](load.md) can extend Live and Balanced to 208 ms until the next expected gap. Two gaps of at least 50 ms must end within a second and at least one must reach 96 ms. Use the new **Sustained** comparison to measure 56 steps without resetting the clock.
- The scheduler reads the audio clock again after preparing each step. It submits up to four steps per callback so that a slow passage can yield to Stop and other controls.

The [deterministic timer tests](test_latency.cjs) move an artificial 55 ms gap followed by an 86 ms gap through every ordinary timer position in the first 1,600 ms of the same changing-tempo phrase. The previous policy uses the same code with the 112 ms extension disabled.

| Mode | Placements | Late steps with the earlier policy | Late steps with 1.7 |
| --- | ---: | ---: | ---: |
| Live | 201 | 42 | 26 |
| Balanced | 81 | 9 | 0 |

The first unexpected stall can still cause a miss. With one 86 ms gap both policies missed 74 steps across all Live placements and seven across Balanced placements. These are constructed timing traces. Run `node --test workstation/test_latency.cjs` from the repository root to check them. They cannot predict how frequently a machine will stall during a performance.

## Read the timing display

| Reading | Interpretation |
| --- | --- |
| Start lead | The time allowed between the latest internal transport start and its scheduled downbeat. |
| Lookahead | How far ahead Studio prepares steps. Temporary extensions are marked in the display. |
| Timer gap | Time between scheduler calls, including the requested interval. The display tracks the last 128 gaps for p95, the maximum gap and the number of preventive extensions. A wider window means less time to change an upcoming note. |
| Browser base and output estimate | Values the browser exposes for [audio processing](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/baseLatency) and [output](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency). A missing estimate shows as **n/a**. |
| Late steps | The internal scheduler reached a step after its audio deadline. The worst delay is the largest miss since reset. Delays above 60 ms cause a fresh start from the next unscheduled step to avoid a burst of catch-up notes. |
| Late voice setups | Sequenced notes whose setup finished after their individual start times. A chord can have several voices. Each uses its own timing offset. This check can catch a busy first step that began on time. |
| Minimum margin | Smallest time left before a scheduled voice should start, measured immediately after preparing it. A negative number means its target time had passed. Audio clocks advance in blocks, so this is an estimate. |
| MIDI note to handler p95 | The 95th percentile of the latest 128 valid delays between a Note On [event timestamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp) and its handling in Studio. Browser time precision can limit this reading. |

Run the same pattern twice with the tab active. Reset the statistics between passes, then compare late steps and event delivery. If misses recur in Live, return to Balanced. A [software loopback](loopback.md) can help test message handling. To measure actual key-to-sound delay, the input event and audio output would need an independent common time reference. These browser readings cannot establish it.

For a first-start comparison, reload Studio before each run after saving your work. For a warm-start comparison, start and stop once, reset statistics and start again. In either case, check the reported start lead. A large timer gap can still exceed any of these scheduling windows. A [desktop test on a hosted Mac](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) showed a 271 ms gap during playback. Extra time at the first note cannot prevent later stalls.

For outgoing notes, Studio shares one [Web MIDI timestamp](https://developer.mozilla.org/en-US/docs/Web/API/MIDIOutput/send) across the downbeat, its first clock pulse and simultaneous attacks. Offsets, gates and later pulses still follow the tempo map. Small clock differences are corrected gradually. A fresh start or major stall establishes a new reference.

## Reproduce the software comparison

From a checkout with Playwright and Edge available, run the [timing probe](test_timing.cjs). These commands exercise the same six-note Bass phrase without a silent lead-in bar. They record only Studio’s internal mix bus and do not request device access.

```console
node workstation/test_timing.cjs workstation/index.html --map --cold
node workstation/test_timing.cjs workstation/index.html --map --cold --live
```

### Earlier 12 ms baseline

These results predate the 24 ms Live first start. In three muted Windows Edge 159.0.4402.55 runs per mode, all six attacks appeared once per take. Each run compared the 7/8 phrase against its offline render with tempo changes at ticks 12 and 132.

| Measurement across three runs | Balanced | Live |
| --- | ---: | ---: |
| Median attack offset in each take | 34.994–35.001 ms | 11.991 ms |
| Largest timing difference after subtracting that take’s median | 0.276 ms | 0.245 ms |
| Largest absolute difference in attack-window RMS level | 0.112 dB | 1.293 dB |

The smaller Live offset reflects the shorter scheduled lead. Level differences were larger in these Live runs. Keep the actual take for repeatable audio. This small software comparison excludes the initial clock warm-up, MIDI devices, audio drivers and speaker travel.
