# Compare MIDI performance before and after service

This offline check asks whether the same phrase produces the same sequence of outgoing notes, and how their timing changes relative to incoming MIDI clocks. It reads existing normalized logs only. It cannot establish which firmware ran, whether personal data survived, or whether a hardware restore succeeded. Use the [service checklist](bench.md) for those questions.

## Try a synthetic comparison

Run from the project root with Python 3.10 or newer. No third-party packages, private files or devices are needed.

```console
python -m recovery.timing demo
python -m unittest -v recovery.test_timing
```

The second example starts 1,200 microseconds later. Aligning the first clocks removes this arbitrary offset. The last input clock has drifted by 20 microseconds. The second outgoing event, a release, arrives 60 microseconds later relative to its paired clock.

## Prepare comparable evidence

Preserve raw logs unchanged and keep derived CSVs private under `recovery/records/`. Confirm the same unit, MIDI OUT modification, channel, pattern, Active Steps, clock source, tempo, transport sequence, starting position and capture method. Use the same window of music with the same first clock. Check for dropped messages. Equal counts cannot establish alignment on their own.

Use a single timebase per run for both the **incoming reference** and **outgoing notes**. The MIDI OUT add-on need not forward clock. If its output lacks note data, record this limitation and use other evidence. Do not fabricate events from the demo.

Use a UTF-8 CSV with the exact header below. Times are nonnegative integer microseconds in capture order. Retain event order when timestamps tie.

```csv
us,port,event,channel,pitch,velocity
0,IN,clock,,,
300,OUT,on,1,36,100
20833,IN,clock,,,
21233,OUT,off,1,36,0
41667,IN,clock,,,
```

Include at least two distinct, increasing IN clocks and at least one OUT note event, starting at or after the first clock. Leave the final three fields empty for clocks. Use channels 1–16, pitches 0–127 and velocities 0–127. The comparator treats `on` with velocity zero as `off` with velocity zero and preserves every other velocity, including release velocities. Keep transport commands, analog SYNC, motion and audio in separate evidence.

## Interpret a timing comparison

```console
python -m recovery.timing compare recovery/records/bass-A/before.csv recovery/records/bass-A/after.csv
```

The tool requires equal numbers of input clocks and equal numbers of outgoing events across runs. It checks event type, channel, pitch, velocity and order before reporting timings.

- **Clock drift** measures elapsed time from the first clock in each run. The report shows the signed final difference and the largest absolute difference across all paired clocks.
- **Note error** uses each baseline note's most recent clock. The comparison references the same clock number in the second run even if the event crossed a clock boundary. The report shows the largest absolute difference, its one-based OUT event number and signed shift. Positive values mean later in the second run.

Exit zero means the comparison ran and event identities matched. To enforce a project-specific tolerance, append `--tolerance-us N` with a nonnegative integer selected from repeat recordings of the unchanged unit. Either peak exceeding this limit returns a nonzero status. No universal timing tolerance is assumed. The tool cannot distinguish instrument timing changes from interface jitter or recording effects.
