# Compare transport and notes before and after a change

[tracecompare.py](tracecompare.py) compares two existing [MIDI byte logs](midilog.md) offline. Use the original three-column `us,port,byte` format. The smaller [timing CSV](timing.md) drops transport commands, so a comparison of those files alone cannot catch a changed seek or a missing Continue.

## Run the synthetic example

From the repository root, use Python 3.10 or later. No third-party packages, devices or private files are needed.

```console
python -m recovery.tracecompare demo
python -m recovery.tracecompare demo --tolerance-us 80
python -m unittest recovery.test_tracecompare recovery.test_midilog recovery.test_timing
```

The invented phrase starts, plays one note, stops, seeks to song position 130, continues and stops again. A clock arrives between the two position bytes. The second capture includes three changes.

| Peak absolute difference | Synthetic result | Interpretation |
| --- | ---: | --- |
| IN clock drift | 20 µs | The fifth clock arrives later relative to the first. |
| OUT note error | 60 µs | The release arrives later relative to the second clock. |
| IN transport error | 80 µs | The seek completes later relative to the fourth clock. |

An 80 µs limit passes this example. A 79 µs limit catches the shift in the incoming seek even though the note timing still falls within the limit. This illustrates how an input change can affect a test. These values are synthetic and supply no instrument-specific tolerance.

## Compare existing logs

Keep original exports unchanged. Use two separate normalized files from the same unit with matching pattern, settings, MIDI modification, capture method and musical starting point. Both ports must share a timebase within each run. Confirm the first recorded clock represents the same beat subdivision in both runs. Keep private records out of Git.

```console
python -m recovery.tracecompare compare recovery/records/bass-a/before-bytes.csv recovery/records/bass-a/after-bytes.csv
```

The command reads regular files, checks for aliases of the same file and prints JSON to standard output. It opens no hardware and writes no files. Each log must meet the [byte format and size limits](midilog.md) and include at least two strictly increasing IN clocks. OUT notes must start at or after the first clock. Each attack needs an explicit release for the same channel and pitch, including repeated attacks. A velocity-zero Note On counts as a release. A controller message such as All Notes Off cannot substitute for individual releases in this check.

## Read the result

- **Transport** compares incoming Start, Continue, Stop, System Reset and Song Position Pointer in order. Each command must follow the same number of incoming clocks in both logs, including when timestamps tie. A seek must have the same 14-bit position. Its final data byte determines when it takes effect for comparison. Other MIDI messages can be present under the [decoder rules](midilog.md) and are excluded from transport counts.
- **Transport timing** measures the shift from the preceding clock in each run. Commands before clock one use the first clock as their reference. A positive shift means later in the second run. Event numbers start at one. If neither log includes these commands, `transport` is `unobserved` and the transport peak is `null`. Check `transport_counts` for the commands each matched run actually exercised.
- **Clock and note timing** follow the [timing comparison](timing.md). The command checks clock counts and the ordered OUT note identities including release velocity. It removes the difference in recording start times by aligning the first clocks. Each note keeps its original clock reference even if it moves across a clock boundary.

Without a limit, exit 0 means the observed sequence matched and timing was measured. Add `--tolerance-us N` with a nonnegative integer based on repeated captures of the unchanged unit. All observed peaks must be at or below that limit. With no observed transport commands, only clock and note peaks contribute. Exceeding the limit still prints JSON with `within_tolerance` set to `false` and returns 1. Invalid files, incomplete notes and sequence mismatches return 1 with a diagnostic on standard error and no partial report. A large tolerance cannot override a changed command or note.

This comparison covers a selected passage. It cannot establish capture provenance, verify audio or analog SYNC, confirm full memory coverage or demonstrate that a physical restore works. Every comparison reports `physical_restore` as `unverified`.
