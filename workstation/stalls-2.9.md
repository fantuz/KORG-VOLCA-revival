# When a roll takes longer to prepare than expected

A transport callback can arrive on time and still finish setting up some sounds too late. In **Balanced** mode, Studio 2.9 gives busy local steps up to 400 ms of scheduling time when callbacks have slowed repeatedly. If you edit during one of these passages, a note may already be queued. **Live** retains its existing behavior for hands-on performance.

## Read the evidence

In the [Studio 2.8 Intel Mac desktop repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50525836369/job/155901187606), two sustained Balanced takes had a total of six late voice setups. Both had all 20 recorded probes, zero late steps and zero transport restarts. The probes and the 668 load voices play through separate mixers. The probe recording alone cannot show how each load voice sounded.

| [Saved study](../docs/studio-2.8/Repeat-2.7-vs-2.8.json), job 155901187606 | What the measurements tell us |
| --- | --- |
| Desktop run 2 | Step 56 started with 182.909 ms of margin. Five of 23 roll voices finished late. The least margin was −136.365 ms, so at least 319.274 ms elapsed between entering that step and finishing one setup. A voice with a delayed onset could have taken longer. |
| Desktop run 4 | One voice finished 67.278 ms late. Every recorded roll and probe had a positive setup margin. The existing traces cannot identify the remaining voice or step. |

The longest callback interval in run 2 was 351.2 ms. By its end there was no pending step. In run 4 the longest gap was 236.3 ms and step 48 still had 209.502 ms left. Neither observation establishes a missed step due to a late wake. Both traces aligned with their recordings. [Trace alignment](https://github.com/fantuz/KORG-VOLCA-revival/issues/118) and [scheduling stalls](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) are tracked separately.

## How protection works

The [scheduler](latency.js) watches the actual interval between callbacks. After two intervals of at least 50 ms ending within 500 ms of each other, it watches upcoming steps for one second. Further pairs can renew that time. The next step qualifies only if at least eight audible events are expected, including retriggers. The scheduler rechecks each step. It can use the same 400 ms window as [Stage](stage.md), leaving around 81 ms beyond the measured 319 ms setup cost for timer jitter and other work.

- The first step keeps its [existing scheduling policy](latency.md). Quiet passages, Live, Stage, MIDI input and output, external clock and armed note entry retain their prior behavior.
- A pending scene switch on the downbeat skips this preview. The player still uses the tempo map and queues at most four steps per callback.
- A qualifying step can be prepared up to 192 ms earlier than the previous 208 ms roll window, or 325 ms earlier than the usual 75 ms Balanced window. A last-moment edit can therefore wait for the next pass. No start delay is added by this change.
- **MIDI → Timing** reports the number of steps scheduled under the wider window. The saved report calls this `sustainedGuards`. It counts attempts, including any that still ran late. A new transport start clears the protection.

## Repeat the controlled test

From the repository root, run `node --test workstation/test_stalls.cjs`. The test preserves the score, 56 steps, tempo changes, offsets and all 688 voices per take. It models 2 ms per ordinary step, adds 60 ms after steps 49 and 50, then holds the last five voices of step 56 until 319.274 ms have elapsed since step entry. Those positions are deliberate test choices. The saved report does not include the exact preceding callback sequence or which five voices ran late.

| Twenty timer phases, 1 ms apart | Previous guards only | With the new protection |
| --- | ---: | ---: |
| Late voice setups | 100 | 0 |
| Steps scheduled more than 208 ms ahead | 0 | 80 |
| Late steps or transport restarts | 0 | 0 |

The simulation also checks Live, Stage, an ordinary workload without injected delays and an overrun that exceeds 400 ms. An isolated surprise stall or a long enough setup can still miss its deadline.

For a separate test on a running audio clock, extract the [2.8 browser ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.8.0) into `earlier` and run with Playwright Chromium installed.

```console
node workstation/test_stalls_ui.cjs earlier/studio.html studio.html studio.html earlier/studio.html
```

The [muted experiment](test_stalls_ui.cjs) runs the real mixers, adds the two pauses and waits for the audio clock before submitting voice 19 of the final roll. It also checks a loop of two one-step scenes at 240 BPM, pause, resume and stop. Keep the injected measurements separate from ordinary timing reports. They test a particular setup delay and cannot establish how often it happens in a live set.
