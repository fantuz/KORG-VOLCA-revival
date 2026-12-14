# Replay an existing MIDI byte log

[midilog.py](midilog.py) reads a decoded capture offline. It preserves the input bytes for virtual replay and can extract a smaller table of incoming clocks and outgoing notes for [timing comparisons](timing.md). The command prints text to standard output. It never opens a MIDI port, plays audio, writes a file or changes an instrument.

## Try an invented phrase

Run from the repository root with Python 3.10 or later. These examples need no devices or third-party packages.

```console
python -m recovery.midilog demo --raw
python -m recovery.midilog demo
python -m unittest recovery.test_midilog recovery.test_timing
```

The raw demo contains an incoming Start, three clocks and a Stop. The outgoing note uses channel 1, pitch 36 and velocity 100. Its release reuses the previous Note On status and sends velocity zero. An outgoing clock falls between the pitch and velocity. The converted result is

```csv
us,port,event,channel,pitch,velocity
1000,IN,clock,,,
1940,OUT,on,1,36,100
21833,IN,clock,,,
22773,OUT,off,1,36,0
42667,IN,clock,,,
```

The clock inside the outgoing note stays in the raw trace. Only incoming clocks appear in this table.

## Prepare a copy of a decoded log

Preserve the original analyzer export unchanged. Keep derived files private under `recovery/records/`. Use a different folder per unit, including separate Monotribe A and B records. Record the model, board revision, MIDI modification, timebase, channel assignments, capture settings and any known dropped data privately. This reader expects individual serial MIDI bytes already decoded by your analyzer. It cannot interpret electrical edges, a proprietary analyzer archive, a Standard MIDI File, analog SYNC pulses or an updater recording.

Use the exact unquoted ASCII header and one byte per row, with LF or CRLF line endings. Here are the first five rows of the demo.

```csv
us,port,byte
0,IN,FA
1000,IN,F8
1300,OUT,90
1620,OUT,24
1940,OUT,64
```

| Field | Convention |
| --- | --- |
| `us` | Nonnegative integer microseconds in ascending order, including ties in their original order. Use one timebase for both ports. Up to 16 decimal digits and at most 9,007,199,254,740,991. |
| `port` | `IN` means toward the instrument. `OUT` means from its MIDI output. |
| `byte` | Exactly two hexadecimal digits, either case, without a prefix. |

Each file holds 1 to 100,000 data rows. Keep blank lines, comments, spaces, unit suffixes and byte-order marks out of the file. If a trace is too long, choose a shorter complete passage with a known starting status on each port. Never silently omit a gap or reconstruct a missing byte.

```console
python -m recovery.midilog convert recovery/records/bass-a/before-bytes.csv
```

The conversion emits the complete [timing CSV](timing.md) only after validation. A parse or input error writes a diagnostic to standard error and returns 1. For a private comparison, save each successful conversion as a separate plain text file in UTF-8 and use `python -m recovery.timing compare` on the two derived files.

## What survives conversion

The [MIDI Association message table](https://midi.org/summary-of-midi-1-0-messages) describes message lengths and status values. The reader follows [real-time interleaving](https://midi.org/about-midi-part-3midi-messages) while tracking channel running status independently on each port. It clears running status at a System Common message. It rejects reserved status bytes, SysEx, data without a known status, interrupted messages and incomplete final messages, even when a message would have been omitted from the projection.

- Each outgoing note is timed at its **last data byte**. A Note On with velocity zero becomes a release. Explicit Note Off messages retain their release velocity. A difference in wire encoding or timestamp convention can change the measured delay.
- Input notes, transport commands, position pointers, controls and output clocks remain in the original byte log. The smaller table contains only incoming clocks and outgoing note events. Do not use it to reconstruct transport or decide that two programs match.
- The small table requires at least two strictly increasing incoming clock times and at least one outgoing note event at or after the first clock. The comparator anchors a tied note to the clock at that timestamp. Preserve the full bytes to inspect same-time ordering.
- Python callers can use `rows = recovery.midilog.parse(stream)` on a text stream. The returned tuple preserves `row.us`, `row.port` and integer `row.byte`. Iterate `recovery.midilog.notes(rows)` for outgoing notes even if no clock was observed, or call `recovery.midilog.timing_csv(rows)` for the validated projection.

Syntactically valid bytes can still conceal dropped events, clock drift or a changed setup. A modified MIDI output may expose only part of the performance. A trace alone cannot demonstrate backup completeness, firmware identity or a successful hardware restore.
