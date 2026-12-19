# How late can I remove a step?

**Studio 2.11** can [cancel a local step after setup](live-edits.md).
The measurements below are the original 2.10 baseline.

Studio can queue a note before the playhead reaches it. This test checks
whether turning off a grid cell removes the sound on the current pass
and whether the note stays off on the following pass.

[Download the nine trials](edit-latency-2.10.json) · [Reproduce the clicks](test_edit_latency_ui.cjs)

## What changed on the first pass

In a local test on 19 December 2026, **31 clicks arrived before voice setup
and removed the note on that pass**. For the other 32 advance clicks, Studio
had already queued the voice and the attack remained in the recording.
All 63 edited steps were silent on the next pass. All 27 control notes were present.

The data cover three trials per mode in Studio 2.10 on Windows, headless
Chromium 151.0.7922.34 at 48 kHz. Each row gives observations in milliseconds
before the scheduled note. The shortest successful lead and longest
unsuccessful lead can overlap because scheduling varies between passes.

| Mode | Removed on this pass | Step processing lead | Shortest successful lead | Longest lead with attack |
| --- | ---: | ---: | ---: | ---: |
| Live | 16/21 | 24–74.7 | 34.7 | 34.7 |
| Balanced | 12/21 | 53.7–75 | 75 | 55 |
| Stage | 3/21 | 378.7–400 | 458.7 | 329.3 |

### Results by requested lead

The second column gives actual click leads across all modes. The counts
show first-pass removals out of the advance clicks observed in each mode.

| Requested ms | Received ms | Live | Balanced | Stage |
| ---: | ---: | ---: | ---: | ---: |
| 460 | 444–458.7 | 3/3 | 3/3 | 3/3 |
| 330 | 325.3–329.3 | 3/3 | 3/3 | 0/3 |
| 120 | 113.3–120 | 3/3 | 3/3 | 0/3 |
| 84 | 74.7–78.7 | 3/3 | 3/3 | 0/3 |
| 60 | 54.7–58.7 | 3/3 | 0/3 | 0/3 |
| 40 | 34.7–38.7 | 1/3 | 0/3 | 0/3 |
| 22 | 14.7–18.7 | 0/3 | 0/3 | 0/3 |

**Try Live first for edits close to the playhead.** On this machine, three Live clicks
reached the grid 34.7 ms early and only one removed the current note.
On that pass Studio read the step 24 ms before it was due. In the other two
trials the mixer had finished setup 74.7 and 34.7 ms early. The latter
shared the click’s clock reading, but the event order showed the voice
was already queued. The Live scheduling window sometimes increased from
36 to 75 ms. Stage used 400 ms throughout. Leave extra room after a slow
callback or during a busy passage.

### Recording checks

An early test stopped at the continuity check. During diagnosis, a draft
of the test misread absolute worklet frame numbers as frame deltas. The
table uses only the corrected harness and a fresh set of trials. In
eight of nine captures the worklet clock jumped. The largest sum of
absolute jumps in any one capture was 768 frames (16 ms). The recording and
clock map agreed on the note slots. Use this evidence for note presence.
The offsets cannot establish sub-millisecond attack accuracy.

The tested standalone HTML had SHA-256
`b4dbcdfa4384bca9ec7f3d277e45968a7c288f66a9c38c7313e3bd43306eedc3`.

## Reproduce

Use the standalone Studio HTML, Node, Playwright and its Chromium browser.
Run from the repository root.

```sh
node workstation/test_edit_latency_ui.cjs studio.html --runs=3
```

The default is one trial per mode. `--runs=1` through `--runs=10` rotate
the order of Live, Balanced and Stage. Each trial takes about nine seconds
and prints one JSON line. A failed trial prints an error row, continues to
the other modes and sets a failing exit status. Each trial uses a fresh
browser context with muted speakers, blocked network requests and a guard
against MIDI access. The generated project and recorded audio stay inside
that temporary context.

## What the test measures

A 60 BPM loop has one short Bass VCO 1 note every half second. The test
warms the audio clock, starts the real Play transport and sends seven
trusted mouse clicks to the grid on the first pass. Each click removes one
note. Step 1 stays on as a control at the start of both passes and again
after the second pass. All seven edited steps must stay silent on pass two.

Each row describes one click. Times are in milliseconds.

| Field | Meaning |
| --- | --- |
| `targetMs` | Requested lead before the note. Browser automation takes time to deliver the click. |
| `clickMs` | Actual lead when the click reached the grid button, measured on the audio clock. A zero or negative value cannot establish a successful advance edit. |
| `windowMs` | Scheduling horizon in force when Studio visited the step. A delay or heavier score can extend it. |
| `readMs` | Actual lead when Studio began processing the step. The timer can wake partway through the window. |
| `readyMs` | Lead after the mixer set up the Web Audio voice. Empty if no voice was built. |
| `committed` | Whether setup had already finished when the click arrived. This records event order, even if two reads of the audio clock agree. |
| `onsetMs` | Detected attack relative to the scheduled step in a separate post-master recording. Positive is later. Empty means no attack was detected. |

The detector uses Studio’s existing stereo WAV threshold and accepts a
single attack within 80 ms of a known note slot. The WAV position and the
worklet frame map must point to that same slot. The output retains original
WAV timing and reports clock jumps and their total size in frames. A
missing control, ambiguous attack, recording length mismatch, incomplete
clock map, over 80 ms of jumps, transport restart or failed second pass
fails the trial. Preserve such failures when reporting repeated runs.

This is a sparse, warmed-up browser test. The observation hooks, recording
tap, timer polling and automated pointer delivery add load. Audio-clock
readings advance in blocks. Do not infer a universal cutoff, physical input
latency or audible speaker delay. Muting a bus, adding notes, dense rolls,
MIDI output and desktop builds need their own measurements.
