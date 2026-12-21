# Which reports support a particular byte range?

A Keys panel report lists a digest for its first 128 ordinary bytes. One
earlier report gives the same digest for the same interval. Another covers
the full 8,192 bytes in a single entry. Only the first claim can be compared
directly. The longer entry overlaps all 128 bytes but gives no separate
digest for them. Neither report establishes an independent physical read.

The [offline review](range_sources.py) accepts the same private folders as
the [Bass and Keys collection review](collections_review.md). It reads JSON
declarations only. It never opens a firmware image or contacts an instrument.

## Choose the report to examine

Use two to sixteen folders for the same unit and revision. Put the report
you want to examine **last**. Numbers identify argument positions starting
at 1. The order expresses your choice of reference, without inferring dates.

```sh
python -m recovery.range_sources --session ../A --session ../B --session ../C
python -m unittest -v recovery.test_range_sources
```

Keep folders, aliases and results outside the checkout. The output removes
paths, digest values and private references. Treat offsets and counts as
private too.

## Trace a disagreement to its source

Studio 2.20 adds `disputes` under each controller. It lists every interval
with a disagreement between directly comparable claims anywhere in the
collection. This includes disputes between two earlier reports even when the
last report omits that interval. The list extends beyond the 16 examples in
each pair's `first_disputed` preview. A different boundary or an unresolved
board comparison cannot supply a disputed pair.

Suppose an earlier Keys panel report and the target name the same final
export. They disagree on the first 128 bytes. Another report with a separate
history also disagrees with the target. This fictional result shows where
to look.

```json
{
  "offset": 0,
  "length": 128,
  "pairs": {
    "same_input": [[1, 3]],
    "distinct_documented": [[2, 3]]
  }
}
```

1. Find sessions 1 and 3 in [`source_index.histories`](collections_review.md#follow-the-same-label-across-controllers).
   Compare their `panel.entities` in order. The final number should match.
   Check the claimed export, offset convention and transcription against
   the original service documentation. A copied export cannot corroborate
   its own origin.
2. Compare sessions 2 and 3 for the same interval. Inspect the report,
   capture, evidence and board numbers. Review the original pair's
   `source_history` and any collection-wide identity exclusions.
3. Keep the conflict open. This comparison cannot tell which claim is
   correct. Keep both original reports and document any later correction.

`conflict_bytes` still counts each disputed **target** interval once. In this
example that means 128 bytes, even with two differing pairs. If a fourth
report becomes the target and omits the interval, these pairs remain in
`disputes` and contribute zero target conflict bytes. Never sum lengths
across the entire disputes list to infer affected memory. Earlier reports
can use overlapping boundaries.

## Which bytes have a second documented origin?

In Studio 2.19 the offline review adds `support_bytes` per board. These five counts partition **reported target bytes only**. Missing target bytes remain separate. Check conflicts and identity gaps first.

| Field | How to read it |
| --- | --- |
| `conflict` | At least one exact digest disagrees. Matching copies cannot overrule this. |
| `target_only` | No comparable earlier digest covers exactly this interval. A partial overlap cannot establish agreement. |
| `reused_or_unknown` | There is agreement, but every matching history shares a source with the target or lacks evidence of separation. |
| `one_distinct_match` | At least one match is documented separately from the target. No two of those matches have documented separation from one another. |
| `multiple_distinct_matches` | Two earlier matching reports and the target have three pairwise distinct documented histories. |

For each row, `support.witness` lists up to two earlier session numbers. Inspect the corresponding pairs, plus each one's comparison with the target. `distinct_from_target` lists candidates even when another report conflicts. `unconfirmed` lists matches with reused or unknown origins. A conflict clears the witness. This is a check of declarations only. Even three distinct histories cannot confirm independent physical reads or a safe restore.

For example, suppose B is an export derived from A and both match C's entire panel. A and B can each have a distinct history from C but cannot provide two distinct witnesses together. A separate D with a complete history and matching interval could establish the third documented origin. Keep original acquisition records and distinguish the main board from the panel.

Since 2.20 a third report can also expose an ambiguous identifier or
contradictory source history in an otherwise separate pair. The original
pair finding remains visible. For an excluded controller and session,
the range review downgrades `distinct_documented` to `unknown` in the
source groups, disputes and witness checks. Explicit reuse still appears
as `same_input` or `shared_source`. The other controller keeps its own
assessment.

## Read the result

The full collection review remains available in `pairs`. Start with any
failures and gaps. Under `range_sources`, examine `main` and `panel`
separately. Each `ranges` row covers one reported digest from the last
session. An interval at offset 128 with length 64 covers bytes 128 through
191. A range beginning at 192 has no overlap.

| Field | Earlier reports in this category |
| --- | --- |
| `agree` | Identical offset, length and reported digest. |
| `disagree` | Identical offset and length with a different reported digest. |
| `overlap` | Different boundaries. Each entry shows the session number and the intersection's offset and length. Even adjacent entries covering the whole interval cannot settle a digest comparison. |
| `missing` | The report supplied no overlapping digest for this interval. |
| `unresolved` | The pair review could not establish comparable records for this controller. |

Cross-check each number against `source_groups` for that controller.
Agreement may come from the same input, a shared source or a history with
missing links. `distinct_documented` describes what the records claim.
A missing source history stays unknown even when the digest reports agree.
`target_unreported_bytes` counts ordinary bytes outside the target digest
list when the view size is known. Missing target entries never produce
invented ranges.

## Find bytes with no exact comparison

Read `uncompared_ranges` for each controller. Each entry gives an offset,
length and reason. `target_unreported` marks a gap in the target's own
digest list. `no_exact_interval` marks a target claim with no comparable
entry of the same offset and length in **any** earlier report. Check
`unresolved` before concluding that an earlier report lacked such an entry.
The list and `uncompared_bytes` are `null` when the target view or its size
cannot be established.

For a known view the following three byte counts add up to its size.

| Count | How to interpret a target interval |
| --- | --- |
| `uncompared_bytes` | No exact comparison was possible, including bytes the target left unreported. |
| `agreement_bytes` | At least one earlier report gives the same digest and no comparable report disagrees. |
| `conflict_bytes` | At least one exact digest disagrees, even if several others agree. |

For example, suppose a target lists two 128-byte intervals starting at 0
and 128. Earlier reports split the first into 64-byte entries and disagree
on the second. The first 128 bytes are uncompared. The next 128 count as
a conflict. Every later byte in the ordinary view is unreported by the target.

Each digest row shows its `comparison` and lists exact reports with unknown
source histories in `unknown_provenance`. Their combined
`unknown_provenance_bytes` is a **separate** measure. It can overlap both
agreement and conflict. Repeated claims count an interval only once.

Exit 0 calls for manual review. Exit 1 retains gaps or conflicts from any
pair, including two earlier reports. Exit 2 means an invalid collection or
unreadable input. A majority cannot resolve conflicting evidence. The
[research notes](research.md) explain why exact range boundaries matter.
Physical recovery and whole-instrument coverage remain unverified.

## Review a correction or withdrawal

Studio 2.21 can keep a private list of later statements alongside an ordered set of original Bass or Keys sessions. Use the same session folders in the same order throughout. The last session is still the target.

```sh
python -m recovery.range_sources --session FIRST --session SECOND --correction-template
python -m recovery.range_sources --session FIRST --session SECOND --corrections PRIVATE.json
```

Save the template output privately. Keep its original digest and append entries to `events`. This fictional pair corrects the panel alias from the first session's coverage record, then withdraws that correction.

```json
[
  {"session":1,"board":"panel","previous":0,"alias":"panel-b","evidence":"ref:review-one"},
  {"session":1,"board":"panel","previous":1,"alias":null,"evidence":"ref:review-two"}
]
```

Use a unique local evidence reference for each statement. The first event for a session and controller points to zero. Each later one must name the latest event number for that session and controller, counting from one across the file. A withdrawal is final for this history. Keep the originals and every version of the list. The digest binds the ordered input records. It cannot authenticate the operator or prevent editing of the event list.

The report preserves original pairs and exact disagreements. Corrected or withdrawn reports cannot be independent witnesses for that controller. Reports using the same capture or final input are excluded as well. Cross-controller reuse stays a conflict. The report uses local numbers and revision identifiers in place of the private labels. Review original identities separately before accepting any new service evidence. Exit 1 means unresolved evidence, including a correction. Exit 2 indicates invalid input. This tool never communicates with a board.

## Compare successive histories

Keep the original session folders and an independent copy of the earlier JSON. Check a later version privately with the same ordered sessions.

```sh
python -m recovery.range_sources --session FIRST --session SECOND --previous-corrections EARLIER.json --corrections LATER.json
```

Both files must be valid histories for the original records. The report identifies the shared opening sequence under `common_prefix`. Each list numbers events from 1. Removed numbers refer to the earlier file, added numbers to the later file. Each changed pair links the earlier and later numbers for a reused evidence reference. The check compares the actual predecessor even when unrelated events shift the numbering. `reordered` records changes in the relative order of retained evidence.

| State | Interpretation |
| --- | --- |
| `identical` | Same ordered decisions. |
| `extended` | The earlier decisions are intact and followed by additional statements. Review the new statements. |
| `omitted` | One or more earlier decisions are missing. |
| `reordered` | Retained decisions moved. Check the removed list as well. |
| `diverged` | A retained statement changed or new statements compete with the earlier history. |

The two redacted timelines have separate event identifiers. Only a full common prefix permits a continuation. A mismatch reports conflicts and preserves exclusions from both histories, including withdrawals and reused reads. The tool leaves the originals alone. It never selects a winning history or authenticates either file. Exit 1 still means unresolved evidence, including a valid correction. Invalid input returns 2. Hardware restore remains unverified.

## Follow a chain of reviews

For two or more retained histories, repeat the earlier-file option in order and put the most recent candidate last. Keep all original sessions in the same order. If you have an independent review register, supply its numbers in the same order, including the final candidate.

```sh
python -m recovery.range_sources --session FIRST --session SECOND --previous-corrections A.json --previous-corrections B.json --corrections C.json --review-numbers 6 7 9
```

This example flags missing review 8. Use 2–32 files. Numbered reviews must have strictly increasing positive numbers. Gaps between supplied numbers appear as inclusive ranges. A review that was never retained cannot be inferred from two matching files alone. Leave off the numbers if the sequence is unknown. A single earlier file with no numbers retains the 2.22 report format.

The `history_chain` section identifies each adjacent comparison and numbers the redacted histories from 1 in input order. Each returned withdrawal names the pair of file and event positions where it was last seen and where it returned. The comparison uses the same controller, session, withdrawal reference and predecessor reference. Review changed predecessors separately. A conflict at any stage persists even when the first and last copies match. The set of excluded sources covers every supplied branch. Do not count a missing review as verified or use it to authorize a restore.

[Research basis and limits](research.md#missing-reviews-and-returning-withdrawals) · [Fictional Bass and Keys cases](test_label_history.py)

## Reconcile two review registers

Studio 2.24 can compare two independently kept lists of Bass or Keys reviews. Use the original session folders in the same order. Each list needs its own retained copies of the histories, the review numbers and a stable private reference for each decision. Both keepers must already use the same reference for the same review. If only the numbers survive, use the [single chain check](#follow-a-chain-of-reviews). Identical histories can represent two different decisions.

Keep the files private. A register uses the format `revival-review-register/1` and a `reviews` array. Each entry contains the positive integer `number`, a unique `reference` such as `ref:review-six`, and the complete saved `history` object for that review. Include 2–32 entries per file in increasing number order. The two ranges must overlap. Use distinct files, each up to 4 MiB. A repeated number or reference within either file makes that register invalid.

This Python example illustrates the input layout using fictional names. Substitute the actual records from each keeper. It creates new files without replacing existing ones.

```python
from pathlib import Path
from librarian import catalog

def register(filename, records):
    entries = [dict(number=n, reference=ref, history=catalog.read(path))
               for n, ref, path in records]
    data = catalog.dumps(dict(format="revival-review-register/1", reviews=entries))
    with Path(filename).open("xb") as stream:
        stream.write(data)

register("FIRST.json", [(6, "ref:six", "a/6.json"), (7, "ref:seven", "a/7.json"),
                        (9, "ref:nine", "a/9.json")])
register("SECOND.json", [(7, "ref:seven", "b/7.json"), (8, "ref:eight", "b/8.json"),
                         (9, "ref:nine", "b/9.json")])
```

```sh
python -m recovery.range_sources --session FIRST_FOLDER --session SECOND_FOLDER --registers FIRST.json SECOND.json
```

Read `register_comparison`. The shared range in this example is 7–9. Review 8 is missing from the first list. The second keeper's copy can help investigate the gap, but it cannot silently fill it. Review 6 lies outside the second keeper's range.

| Field | What to check |
| --- | --- |
| `matched` | Number, reference and full history agree. |
| `missing_from_first`, `missing_from_second` | Only one keeper lists this number inside the overlap. |
| `missing_from_both` | Inclusive ranges unaccounted for inside the overlap. |
| `competing` | The same number has a different review reference, a different history or both. |
| `relabeled` | One reference has different numbers across the registers, even outside the overlap. Check whether the history also changed. |
| `first`, `second` | Inspect each redacted chain for gaps, forks and returning withdrawals throughout its own range. |

Any gap in a chain, divergent history, competing number or relabeled review keeps the result in conflict. Exclusions from both lists remain in effect, including a withdrawal absent from the other file. A clean overlap cannot settle a dispute outside it. The report omits the private references and preserves the original comparison of the session pairs.

Exit 0 still calls for manual review. Exit 1 signals unresolved evidence. Exit 2 means invalid input, including nonoverlapping ranges or a history bound to a different session order. This offline check cannot authenticate either keeper, prove the files independent or establish that a physical restore would work.

### Compare declared coverage in Studio 2.25

A keeper can now state the review numbers they expected to retain. Use the existing `--registers` command with format `revival-review-register/2`, an inclusive `"coverage": [6, 12]` field and the same `reviews` array. Keep each original separately. Derive the limits from a dated inventory or receipt independent of the surviving rows. Guessing the limits from the first and last files would hide losses at the edges.

- Version 2 accepts 1–32 strictly increasing numbered rows within its declared bounds. Each bound is an integer from 1 to 2,147,483,647. Even a single survivor must contain a valid history bound to the session order. An empty register cannot establish that binding.
- Version 1 still needs 2–32 rows. It infers coverage between the first and last observed numbers. It cannot establish that either endpoint is intact. The two files may use different versions.
- `first` and `second` each show `coverage`, `declared`, the redacted histories and all `missing_intervals` in their own range. The shared `overlap` uses the two ranges. A number missing from just one keeper appears in the one-sided lists. A shared loss appears as an inclusive interval in `missing_from_both`, even if no review survived in the overlap.
- Matching rows never erase a gap. Missing edges outside the shared range still block a clean comparison. Both histories and their combined exclusions survive when a review number or reference is disputed.

See the [worked Bass and Keys example](coverage-2.25.md). This checks the paper trail. It cannot certify coverage of the physical memory.
