# Compare two declared readback maps

Two fictional Volca Bass service reports each list **8,064 panel bytes**
as read. Are the missing bytes in the same place? The offline comparison
uses the [coverage review](coverage_review.md) on each report, then lines
up the declared intervals by byte offset. It handles Bass and Keys main
and panel controllers separately. It reads JSON records only.

## Same totals, different gaps

The example panel view contains 8,192 bytes. An offset of zero is the
first byte of the ordinary export. Ends are exclusive.

| Positions in the export | A | B | Bytes |
| --- | --- | --- | ---: |
| 0 through 127 | Read | Unlisted | 128 |
| 128 through 8,063 | Read | Read | 7,936 |
| 8,064 through 8,191 | Unlisted | Read | 128 |

A claims a single read starting at offset 0 with length 8,064. B claims
the same length starting at offset 128. Both leave 128 bytes unlisted.
The reviewer reports `same_totals: true`, **256 changed positions** and
only **7,936 declared read exactly once in both**. The result stays
`gaps`. Combining the two reports would hide the missing evidence in
each one.

By contrast, two adjacent read intervals that cover the whole panel
have the same coverage as a single complete interval. Splitting at
offset 128 adds a boundary but changes zero byte classifications.

## Run the offline checks

From the repository root with Python 3.10 or later, run the
[fictional examples](test_coverage_compare.py). They require no service
documents, probes or instruments.

```sh
python -m unittest -v recovery.test_coverage_compare recovery.test_coverage_review
```

For a private review, use six existing files for each declaration.
Prepare each set independently as described in [Review a service
report](coverage_review.md#review-a-service-report). Substitute the
corresponding private paths for the examples below. The two sets can
share unchanged documents. Keep the records and output outside the
public repository.

```sh
python -m recovery.coverage_compare --a A/case.json A/boards.json A/timeline.json A/history.json A/record.json A/coverage.json --b B/case.json B/boards.json B/timeline.json B/history.json B/record.json B/coverage.json
```

A and B describe the order of comparison. The reviewer does not infer
which service visit came first. Preserve the original references. If the
same source report is used twice, the output marks `pair.shared_report`.
Different labels alone cannot establish independent reads.

## Read the results

- `coverage_a` and `coverage_b` retain each controller’s totals. Earlier
  gaps and failures keep their `a.` or `b.` prefix. A complete second
  declaration cannot clear a finding in the first.
- `same_claims` compares all range entries including repeated claims,
  ignoring list order. `same_totals` compares the coverage counters.
  `boundaries_only_a` and `boundaries_only_b` count internal range
  boundaries present on just one side.
- `changed_bytes` counts positions whose [coverage category](coverage_review.md#interpret-the-result)
  differs. An overlap of two reads and an overlap of three reads both
  count as overlap. In that case `same_claims` still detects the extra
  entry. Out-of-profile claims remain conflicts and contribute no bytes
  outside the ordinary view.
- `read_in_both_bytes`, `read_only_a_bytes` and `read_only_b_bytes`
  count positions declared read exactly once. `changed_spans` counts
  contiguous runs of each transition. `first_changes` shows at most 16
  runs. Totals cover every position even when the preview is shorter.
- A controller comparison of `null` means its ordinary view or readback
  alias is missing or incompatible, or the board records conflict.
  Check the findings before comparing any ranges. An unknown range
  list in a known view leaves the whole span unlisted.

An exit code of 2 means invalid files, stale references or different
unit, model or revision. Code 1 means unresolved gaps or conflicts.
Code 0 leaves a consistent declaration pair for manual review.

**No physical recovery claim follows from the result.** The comparison
cannot establish whether the underlying bytes are equal, whether either
report represents a fresh read, or whether the original boards and user
data could be restored without SYNC. Calibration, protection and other
regions outside the ordinary export still need separate evidence.
