# Removing a queued note in Studio 2.11

In Studio 2.12, [turning on a step](late-additions.md) can also affect
the current pass. The behavior and measurements below describe 2.11.

During playback, click a lit grid cell or switch off the selected step in
the editor. Studio can now drop that cell’s future local attacks even if
the mixer has prepared them. This works in **Live**, **Balanced** and
**Stage**, including while recording Studio audio.

For a roll, try switching off the cell after the first hit. The first hit
rings out and the remaining hits can be cancelled. A tie already sounding
also rings out. Studio checks the scene, part and position in that part’s
loop, so switching off one part leaves other parts playing the same pitch
alone. Pads and audition voices are separate.

**When MIDI note output is enabled**, a receiver may already have its
timestamped note. Studio keeps the matching local sound and leaves
the MIDI queue intact. Clock output alone allows local cancellation.

**Add notes early.** Adding a step back, undoing a removal, changing a
pitch or clearing an entire part still affects the next time Studio reads
that step. Choose Live for a shorter scheduling window. Leave more room
during busy passages. Hardware, the audio driver and the browser can
already have buffered the sound when a click arrives.

## The same seven removals in three modes

We repeated the [2.10 experiment](edit-latency.md) with a Studio 2.11
development build. Each of nine trials used seven trusted mouse clicks to
remove short Bass notes from a 60 BPM loop. A second pass checked the
score and the recorded sound. The last column counts advance clicks where
the mixer had already prepared the voice.

| Mode | 2.10 removed on this pass | 2.11 removed on this pass | 2.11 already prepared |
| --- | ---: | ---: | ---: |
| Live | 16/21 | 21/21 | 8 |
| Balanced | 12/21 | 21/21 | 9 |
| Stage | 3/21 | 21/21 | 18 |

In 2.11, **63 of 63** advance clicks silenced the note on that pass,
up from **31 of 63** in 2.10. All 35 clicks received after voice setup
worked. All 63 edited notes stayed silent on the following pass and all
27 control notes sounded. The shortest observed lead was 4 ms. This is
one observation and provides no guaranteed cutoff.

## Two uninterrupted minutes in Live

One 30-bar recording used ten three-bar cycles. Each cycle added seven
notes, let them repeat, then removed them. Lead targets ranged from
22 to 460 ms. The first step of every bar stayed on throughout, including
one final downbeat. All 31 control notes and 70 repeats were present.

| Minute | Additions heard on this pass | Median click to attack for those additions | Removals before the beat that worked |
| --- | ---: | ---: | ---: |
| 1 | 21/35 | 119.8 ms | 35/35 |
| 2 | 22/35 | 119.8 ms | 33/33 |

All 68 clicks received before the attack removed it, including 29 after
voice setup. Two removal clicks arrived 6.7 ms **after** the scheduled
beat. Both notes sounded. Of 70 additions, 43 sounded on the first pass
and 27 waited one loop. For those 27, the median delay was 4,038.8 ms.
At a requested lead of 120 ms, all ten additions sounded on the first
pass. At 40 ms, two did. These delays include the deliberate wait for
the grid position. They cannot predict pad response or speaker latency.

## Evidence and reproduction

[Download the 2.11 trials](edit-latency-2.11.json) ·
[2.10 baseline](edit-latency-2.10.json) ·
[Browser test](test_edit_latency_ui.cjs) · [Voice tests](test_sound.cjs)

From the repository root with Node, Playwright and Chromium installed,
run each command separately. The browser is muted, blocks network
requests and fails if Studio requests MIDI access. Tests create
temporary projects and keep the recordings inside the browser.

```sh
node --test workstation/test_sound.cjs
node workstation/test_edit_latency_ui.cjs studio.html --queue
node workstation/test_edit_latency_ui.cjs studio.html --runs=3
node workstation/test_edit_latency_ui.cjs studio.html --two-minutes
```

The queue check schedules 13 future voices across a one-step Bass loop,
a Keys chord, Monotribe half steps, Beats stutter and a Kick roll.
Switching the cells off takes the count from 13 to 11, 8, 6, 3 and 0.
Repeating with simulated MIDI note output keeps all 13 local voices and
sends 13 events to the test receiver. This check runs independently of
the timing trials.

The short trials retain the [original clock checks](edit-latency.md).
The longer run uses the recorded worklet frame map at each detected
attack to handle accumulated jumps. It rejects an incomplete map, over
80 ms of absolute jumps in a four-second recording block, ambiguous
attacks or transport restarts. There were 48 jumps totalling 8,576 frames
in absolute value. In the long run, `onsetMs` keeps the original WAV
offset. `clickToAttackMs` uses the frame map and includes a full loop
if an added step first sounds on the repeat. Interpret small differences
within the audio clock’s block resolution cautiously.

Both sets of 2.11 measurements used a Windows development snapshot
on 20 December 2026 with Chromium 151.0.7922.34 at 48 kHz. The standalone
HTML had SHA-256
`b1cc85a8383ecce647b8bfadc70d1754878a521f155406b2b72f657b722a55c5`.
The sparse browser test leaves dense scores, other platforms, installed
apps and physical instruments for separate checks.
