# Compare Bass or Keys acquisition sessions

Three service reports can hide a reused export. The first and second reports
describe separate main controller reads. The second and third do too. Compare
the first and third directly and you may find that both used the same file.
Their panel histories can still be different.

The [offline review](collections_review.py) compares every pair of sessions
for one instrument. It reads existing JSON declarations only. It never opens
firmware images, contacts an instrument or performs a restore.

## Try the fictional cases

From the repository root, run the [synthetic checks](test_collections_review.py).

```sh
python -m unittest -v recovery.test_collections_review
```

## Compare existing service records

1. Prepare the [eight acquisition documents](acquisitions.md#record-existing-private-evidence)
   for each session. Use one folder per session with these filenames in each
   folder, `case.json`, `boards.json`, `timeline.json`, `history.json`,
   `record.json`, `coverage.json`, `digests.json` and `acquisition.json`.
   Keep the folders and alias list private, outside this repository.
2. Use one consistent set of aliases for the same model, unit and revision.
   Reuse an input alias only for the same documented entity. Leave unknowns
   as `null`. Equal reported digests do not identify a capture or an export.
3. Give each folder its own `--session` argument. Replace the example paths.
   Supply 2 to 16 folders. At the limit this checks 120 pairs.

```sh
python -m recovery.collections_review --session ../A --session ../B --session ../C
```

## Read the result

Numbers identify argument positions starting at 1. The order carries no
assumption about when a service performed the work. A result such as
`"shared_inputs": {"main": [[1, 3]], "panel": []}` means the final main
input label occurs in sessions 1 and 3. No final panel input label repeats.
The label alone cannot prove that the histories are correct. Check
`missing_inputs` for sessions without an identified final entity. Separate
copies of one export and different reads may both give an empty list of repeats.

Each entry in `pairs` identifies the two sessions and keeps the
[pair comparison](acquisitions.md#read-a-comparison). Read `failures` and
`gaps` first, then compare `source_history` and `reported_bytes` for each
controller. Shared source material can appear even when the last input labels
differ. If two records lack enough identity evidence, a repeated label stays
visible and the affected comparison stays unresolved.

The `pair_counts` totals describe comparisons. An overlap between 1 and 2
and another between 2 and 3 cannot establish a
link between 1 and 3. Check that pair directly. A conflict in one pair
survives agreement elsewhere. There is no vote, inferred read count or
automatic selection of a backup. The [research notes](research.md) explain
why the review keeps each comparison separate.

## Follow the same label across controllers

Studio 2.20 assigns temporary numbers to the labels in
`source_index.histories`. Locate a row by `session`, its position in the
command. Then look at the numbers for the report and each controller.
Equal label numbers mean the same alias was supplied. A missing value
stays `null`. The numbering starts over for each comparison. Do not compare
these numbers across runs or mistake a session number for a label number.

| Field | Evidence to check in the private records |
| --- | --- |
| `boards` | Board identity at intake and return, each service observation and the declared coverage. |
| `capture`, `evidence` | The read event and the particular record linking it to the export. |
| `entities`, `complete` | The ordered export history ending at the digest input and whether every link is documented. |

An ID in `source_index.collisions` appears in different roles or on both
controllers. A report can legitimately cover both boards. Its reference
must stay separate from a read event, evidence entry or exported entity.
The same board alias on the main and panel controllers is a conflict,
including when the reuse occurs in different sessions. A shared acquisition
label leaves a gap. For example, a service ticket number used for both
captures cannot distinguish which read produced a particular export.

Check `source_index.excluded` for the affected session numbers per controller.
It also records histories that attribute the same entity to conflicting
captures or incompatible derivations. The [range review](range_sources.md#trace-a-disagreement-to-its-source)
prevents those histories from contributing independent witnesses. The
origin labels and digest values stay private, but the output reveals
relationships between reports. Store it with the private records.

## Exit status

Exit 0 means every pair needs manual review. Exit 1 means conflicts or
gaps remain. Exit 2 means the records cannot be compared, for example
because a session changed after the acquisition document was created.
Results omit private labels, paths and reported digest values. Keep the
output private too. Independence, byte equality, physical restore and
whole-instrument coverage remain unverified for every outcome.
