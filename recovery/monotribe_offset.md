# Estimate the Monotribe simulator’s MIDI output offset

Compare two **existing** MIDI byte logs from one shared timebase. The utility reads local text, prints JSON and never opens a device or changes a setting. It measures MIDI message timing only. Audio latency, analog SYNC and physical recovery remain unverified.

## Try the synthetic example

```console
python -m recovery.monotribe_offset demo
python -m unittest recovery.test_monotribe_offset
```

Eight invented notes arrive about 4 ms late. The report gives `median_us` of 4000 and `suggested_offset_ms` of −4. The simulator’s **Output offset** control uses negative values to send earlier and positive values to delay output. The example marks `synthetic` as true. For supplied files this field is null because the tool cannot verify their origin.

## Compare a reference with an observed stream

Use the [normalized MIDI byte format](midilog.md) with header `us,port,byte`. Keep the original captures unchanged and private. The reference represents the desired message completion times. The observed file measures the same passage at the point being checked, with the simulator offset set to zero. Put each unit’s data under its own private folder.

```console
python -m recovery.monotribe_offset compare recovery/records/monotribe-a/reference.csv recovery/records/monotribe-a/observed.csv --same-timebase
```

Both selections default to `OUT`. Use `--reference-port IN` or `--observed-port IN` if the corresponding probe used that direction. Each file still undergoes complete validation in both directions.

Only pass `--same-timebase` if both captures use the same clock, epoch and byte timestamp convention. Independently zeroed recordings can erase the very delay being measured. The CSV has no clock identity, so the program relies on your confirmation. A loopback measures every stage in the chosen path. A round trip alone cannot isolate the output leg.

Choose a complete calibration passage with at least eight distinct attacks and matching releases spanning at least one second. Each channel and pitch combination must occur only once as an attack. The reader expects identical ordered bytes on the selected ports, including running status and interleaved clocks. It measures each note at its last data byte. Velocity-zero Note On counts as a release. Non-note traffic must match, but contributes no timing samples. Repeated riffs, missing notes, unmatched releases, simultaneous note timestamps, reordered events or different wire encodings prevent alignment. The tool never searches for a more convenient subsequence.

## Read the report

The shift of each paired event is observed time minus reference time in microseconds. Positive values mean late arrival. The utility uses the opposite sign of the median and rounds to the nearest whole millisecond, with halves away from zero. The simulator accepts −50 through +100 ms. Values beyond that interval produce no suggestion, even if rounding would bring them into range.

| JSON field | Meaning | Condition for a suggestion |
| --- | --- | --- |
| `median_us` | Median signed shift across attacks and releases | −100,000 through +50,000 µs |
| `jitter_mad_us` | Median absolute deviation from that shift | At most 1,000 µs |
| `p95_abs_deviation_us` | Nearest-rank 95th percentile of absolute deviations | At most 2,000 µs |
| `outliers` | Number of deviations above 3,000 µs | Zero |
| `drift_us` | Final quarter’s median shift minus the first quarter’s | Absolute value at most 1,500 µs |

These thresholds are conservative project choices. They have only been tested with synthetic data. A fixed offset cannot correct drift, dropped events or unstable scheduling. A negative value also needs enough scheduling lead time. External clock events that are already due cannot be sent into the past.

Exit 0 returns a candidate to verify with a separate passage. Exit 2 reports `suggested_offset_ms` as null and lists `reasons`. Unaligned streams have null timing statistics. Exit 1 signals an invalid capture or file error on standard error. No report establishes a hardware recovery path.
