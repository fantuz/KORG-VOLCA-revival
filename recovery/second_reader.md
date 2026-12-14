# Two independent reads of the mono updaters

The [second reader](second_reader.py) checks whether two different decoding implementations agree on every image byte and every checksum word in six archived mono WAV releases. The comparison runs in memory. It opens no device, plays no audio and exports no firmware.

## Reproduce the result

Use Python 3.10 or later from the repository root. The first command needs only the public source. The other commands require the corresponding private archives already listed in the [catalog](catalog.json).

```console
python -m unittest recovery.test_second_reader.SecondReaderTests
python -m recovery.second_reader bass
python -m recovery.second_reader
```

The last command checked all six releases locally. The table reports the bytes and 1 KiB block checksums that matched across the two readers.

| Mono release | Image bytes | CRC words |
| --- | ---: | ---: |
| Bass 1.02 | 65,536 | 64 |
| Beats 1.04 | 32,768 | 32 |
| Keys 1.03 | 131,072 | 128 |
| Monotribe 2.11 Japanese WAV | 32,768 | 32 |
| NuBass 1.07 | 114,688 | 112 |
| Modular 1.08 | 98,304 | 96 |
| **Total** | **475,136** | **464** |

Success prints JSON counts and returns 0. An unavailable archive, failed integrity check, rejected signal or disagreement stops the comparison with exit 1 and no partial result. Stereo releases and the Monotribe AAC package use other formats and remain outside this check.

## What is independent

Both paths share the [release profiles and catalog-verified input](check_signals.py). The first reader recognizes complete encoded cycles. The second reader classifies exact groups of five signed PCM samples, validates their order and derives bits before reading any packet. It checks the WAV chunk lengths, release identity, packet spacing, page footers, additive checksums, fill complements, whole-image word sum and exact end padding. It recalculates each CRC directly with a reflected bit loop and compares it with the little-endian word from the actual trailer.

The [synthetic tests](test_second_reader.py) include malformed PCM, a wrong model, damaged framing, extra or missing data and a swapped pair of trailer bytes that preserves the additive checksum. They also check that the regular stock reader rejects the separate Bass lab identity. The in-memory `lab=True` option accepts only that Bass identity. It offers no authentication of lab content and is unavailable in the archive CLI.

The two readers can share a mistaken interpretation of the format. Agreement establishes reproducible decoding of the selected files. It leaves board compatibility, installed firmware, backup completeness, calibration, user data and physical restore **unverified**.
