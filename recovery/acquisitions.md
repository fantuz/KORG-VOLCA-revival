# Did the two reports start with separate captures?

Two Volca Keys reports can agree on all 8,192 ordinary panel bytes even if
a technician copied one export twice. In another case the two panel reads
may have separate source records while the main controller's reports use
the same image. Review each controller separately.

This [offline review](acquisitions.py) adds a source history to the
[Bass and Keys comparison of reported digests](byte_comparison.md).
It reads JSON declarations only. Never put image contents, raw captures,
serial numbers, service credentials or personal names in these records.
Keep the files and the private key to your aliases outside the checkout.

## Read a comparison

| `source_history` relation | What the two records say |
| --- | --- |
| `same_input` | Both digest lists refer to the same input entity. |
| `shared_source` | The records share an earlier entity or a capture event. Copying or renaming an export does not add a read. |
| `unknown` | The comparison lacks the evidence needed to distinguish the histories. Missing links stay open. |
| `distinct_documented` | Both complete histories cite separate capture events and evidence entries, with disjoint entity lists and different report references. At least one digest span can be compared. |

Start with `failures` and `gaps`. For example, if the same export is attributed to
two different captures, the review shows the reused input **and** the inconsistency.
If two well-documented captures disagree on a 128-byte span, the discrepancy
still counts as a conflict. A change of board identity or revision that prevents a
[coverage comparison](coverage_compare.md) also blocks a conclusion for that board.

Even two complete histories are declarations. This check cannot authenticate
reports, verify independence or confirm a hardware restore. The labels
`independent_reads`, `bytes_equal`, `physical_restore` and `whole_instrument`
remain `unverified`. A status of `manual_review` calls for human review.

## Try the invented examples

Run the following command in the project root. The [synthetic cases](test_acquisitions.py)
include an original image, two copies with a common source, incomplete histories,
a disputed span and two fully documented chains.

```sh
python -m unittest -v recovery.test_acquisitions
```

## Record existing private evidence

1. Prepare the seven [byte comparison inputs](byte_comparison.md#compare-existing-private-records)
   per report. Confirm the same instrument, controller identities and revisions.
2. Generate a template for each set. Substitute private paths for the examples.
   Save the printed JSON under a new name such as `acquisition.json` in each private folder.

```sh
python -m recovery.acquisitions template A/case.json A/boards.json A/timeline.json A/history.json A/record.json A/coverage.json A/digests.json
python -m recovery.acquisitions template B/case.json B/boards.json B/timeline.json B/history.json B/record.json B/coverage.json B/digests.json
```

3. Fill only the four source fields under each of `main` and `panel`. Leave
   `controller`, `format` and `inputs_sha256` unchanged. The digest binds the
   template to the seven parsed documents in order. If a declaration changes,
   generate a fresh template and recheck the source history.

Here is a fictional panel entry. An operator recorded a read, exported the
ordinary panel view and made a working copy. The digest list describes the copy.

```json
{
  "controller": "panel",
  "capture": "ref:panel-read-4",
  "evidence": "ref:log-entry-28",
  "entities": ["ref:panel-export-4", "ref:panel-copy-4"],
  "complete": true
}
```

- **capture** identifies the original read event for this controller. Reuse the
  same label when a later report relies on that event. A digest calculation,
  a second PDF or a file copy is not another read.
- **evidence** identifies the specific entry that connects the event to this export.
  Assign different labels only to documented separate entries. A generic report
  number is insufficient.
- **entities** lists successive versions of the source material in order.
  The final entry must be the digest input. A direct export has one entry.
  Record at most 64 distinct entries. For a partial chain, include the known
  sequence ending at that input and leave earlier links unresolved.
- **complete** is `true` only if documentation traces every link from capture
  to input for the compared ranges. Use `false` for a known omission and
  `null` for unknown. If separate spans came from different captures, a
  merge or an unexplained transformation, do not claim a complete single chain.

Use `null` for any unknown field, including an unidentified digest input.
Each label begins with `ref:` followed by 1–64 lowercase ASCII letters,
digits, dots, underscores or hyphens, starting with a letter or digit.
Maintain a consistent private alias list for both reports. Keep event,
evidence, entity and report references separate. Never infer identifiers from
matching file hashes.

For both controllers use a consistent alias list across the complete
set of sessions. A report may cover both controllers. Identify the
read and its specific evidence separately for each one. If only a
shared ticket is available, leave the missing details unknown. The
[collection review](collections_review.md#follow-the-same-label-across-controllers)
shows ambiguous labels and the [range review](range_sources.md#trace-a-disagreement-to-its-source)
connects disputed intervals to the histories that supplied them.

4. Compare the declarations in the same order. Results omit paths, labels
   and digest values. Treat the remaining counts and offsets as private too.

```sh
python -m recovery.acquisitions compare --a A/case.json A/boards.json A/timeline.json A/history.json A/record.json A/coverage.json A/digests.json A/acquisition.json --b B/case.json B/boards.json B/timeline.json B/history.json B/record.json B/coverage.json B/digests.json B/acquisition.json
```

Exit 0 means ready for manual review, 1 means gaps or conflicts and 2 means
invalid or unreadable inputs. [Research notes](research.md) explain how we
distinguish an acquisition from a derived file.
