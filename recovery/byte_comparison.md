# Do two readback reports agree on the contents?

Two fictional Volca Keys service reports list every ordinary panel
byte exactly once. Both cover the same 8,192 bytes. Their SHA-256
values agree for the last 8,064 bytes and disagree for the first 128.
The disagreement could come from a single byte or a reporting mistake.
The comparison flags the entire 128-byte span for review. It cannot
locate individual changes.

This offline check adds a content question to the
[coverage comparison](coverage_compare.md) for Bass and Keys. It reads
JSON records only. It never reads firmware, connects to hardware or
sends a digest anywhere.

## Try the fictional records

Run from the repository root with Python 3.10 or later. The
[public fixtures](test_byte_comparison.py) use repeated bytes and
invented service reports. The same example runs on both model profiles.

```sh
python -m unittest -v recovery.test_byte_comparison
```

| Panel reports | Coverage equal | Matching spans | Disputed spans | Uncompared |
| --- | --- | ---: | ---: | ---: |
| Both report the same two digests | Yes | 8,192 B | 0 B | 0 B |
| First digest differs | Yes | 8,064 B | 128 B | 0 B |
| Second report only gives the first digest | Yes | 128 B | 0 B | 8,064 B |
| Two digests versus one for the whole panel | Yes | 0 B | 0 B | 8,192 B |

## Compare existing private records

Start with [two separate coverage declarations](coverage_review.md#review-a-service-report).
Substitute private paths for the examples below. Keep the source
records, digests, templates and results outside the repository.
Generate a template per report and save each printed document as a new
UTF-8 JSON file, called `digests.json` here.

```sh
python -m recovery.byte_comparison template A/case.json A/boards.json A/timeline.json A/history.json A/record.json A/coverage.json
python -m recovery.byte_comparison template B/case.json B/boards.json B/timeline.json B/history.json B/record.json B/coverage.json
```

Edit only the `main` and `panel` lists. Use the service provider's
SHA-256 for the exact span in the documented ascending ordinary byte
view. Each entry has a zero-based offset, a positive length in bytes and
64 lowercase hexadecimal characters. For example, the fixture with 128
copies of the byte 0x01 uses this entry.

```json
{"offset": 0, "length": 128, "sha256": "7eb24a18990ee4c958c89773da6cc9fbc5c278357762d02ec6ab947eb28726ff"}
```

Leave unsupported spans out. An empty list means no digest information.
A digest for a container including headers, metadata or padding cannot
stand in for a digest of ordinary bytes. Disjoint spans can touch.
One digest may cover consecutive single reads if the source reports
exactly that span. Overlapping digest entries, gaps inside a claimed
span, duplicate coverage, substituted bytes or unknown views invalidate
the affected digest declaration.

The template's `coverage_sha256` binds the declaration to Studio's
normalized JSON serialization of the coverage record. Regenerate and
review the declaration if ranges, order or identity change. This check
can catch stale paperwork. It cannot authenticate the provider.

```sh
python -m recovery.byte_comparison compare --a A/case.json A/boards.json A/timeline.json A/history.json A/record.json A/coverage.json A/digests.json --b B/case.json B/boards.json B/timeline.json B/history.json B/record.json B/coverage.json B/digests.json
```

## Read the result

- `comparison` retains the coverage review, including conflicts.
  `changed_bytes` counts changes in coverage classification.
- `reported_bytes` pairs digests only at identical offsets and lengths
  on the same board. Different partitions stay unpaired. A missing
  report reference or disputed board identity suppresses the affected
  comparison. Reusing a single report leaves a gap in independence.
- `reported_sha256` is `match` only when the entire ordinary profile
  has paired, agreeing digests. Any disagreement gives `different`.
  Otherwise partial evidence gives `incomplete`. The first 16 disputed
  spans are listed, with totals over all spans.
- Exit 0 means ready for manual review. Gaps or conflicts give exit 1.
  Invalid or unreadable inputs give exit 2. The comparison output
  omits the private aliases, report references and digest values.

Even perfect agreement leaves `independent_reads`, `bytes_equal`,
`physical_restore` and `whole_instrument` unverified. The ordinary
profiles exclude other preservation questions such as calibration,
protection and personal settings. Nothing here demonstrates that a
backup can restore either controller after the SYNC updater fails.
