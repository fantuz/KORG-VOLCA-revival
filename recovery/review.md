# Strict service review for Bass and Keys

Two matching files can share the same missing or duplicated region. A service report can also describe a successful read while its export log lists cached bytes. The optional **strict review** combines the [individual case](assessment.md), [source and block records](evidence.md#check-where-the-bytes-came-from) and [repeat review](evidence.md#corroborate-repeated-regions) into one offline decision.

Use only existing records. No instrument, connection, write, reboot or failure is needed. Keep each unit’s files, digests, report labels and command output private. Leave an unknown field empty in the [intake form](intake.html) or use `null` in JSON.

## Try it without hardware

From the repository root, run the synthetic tests. They create invented files in temporary folders and leave the source tree and instrument records alone.

```console
python -m unittest -v recovery.test_review
```

The tests include both models, a plausible but unsupported byte match, a cached readback byte, repeated locations and the reuse of one observation for two different purposes.

## Review one case

Begin with an existing `case.json` from the [case guide](assessment.md). Each example below uses a private Bass alias. Use the actual alias and paths for one instrument at a time. The Keys review also retains its separate product-information requirement.

```console
python -m recovery.assessment check recovery/records/bass-1/case.json --strict
```

The first run lists missing items. Add the export folder and the SHA-256 of the **previously protected baseline** when available. Include your librarian bundle and media folder to check the working phrase and all eight slots. The case must contain the separately preserved library digest.

```console
python -m recovery.assessment check recovery/records/bass-1/case.json --strict --exports recovery/records/bass-1 --sha256 BASELINE_DIGEST --library backups/session/take.vlib --media backups/session/media
```

Read `ordinary_flash` and `strict_review` together. A matched controller can still leave an evidence gap.

| Field | Meaning |
| --- | --- |
| `provenance` | `unverified` means the source records are absent. `ranges_only` means the service records lack addressed block hashes. Both leave gaps. `addressed_blocks` means the records passed the existing version 2 checks for each supplied capture, including device-only byte coverage, distinct session labels and hashes for four main and 64 panel blocks. |
| `repeat_groups` | The number of groups of identical aligned regions in each controller’s protected baseline. `null` means there was no baseline to inspect. A zero count only covers the tested alignment and window size. |
| `witness` | `not_required` means the baseline had no flagged groups. `unverified` means the screen or its supporting review is missing. A supplied witness review returns `gaps`, `conflicts` or `manual_review`. |

For flagged regions, consult the [repeat review guide](evidence.md#corroborate-repeated-regions). If a corroborating pre-intervention observation already exists, append `--report-sha256 REVIEW_DIGEST` to the second command. This digest covers the original `witness/review.json` bytes. Keep it separate from the baseline digest. The review checks both complete witness exports, their recorded source and the explanations for each repeated group. An indistinguishable surrounding region leaves a gap. An `after` readback cannot substitute for a pre-service observation. Without a separate readback the case remains incomplete.

## Interpret the decision

| Result | Next step |
| --- | --- |
| `conflicts`, exit 1 | Review the named failures first. The report also retains gaps. |
| `gaps`, exit 1 | Keep the missing evidence explicit. Ask the provider for existing documentation. Never manufacture absent block observations from the finished files. |
| `Stop`, exit 2 | The supplied records could not be validated. Check identities, protected digests, source formats and session labels against the originals. |
| `manual_review`, exit 0 | Inspect the actual private records, including the evidence for configuration, retained music and both cold starts. |

The original lightweight `check` remains available without `--strict`. The stricter mode cannot authenticate provider declarations. For example, copied files with changed labels can pass internal consistency checks. Both `physical_restore` and `whole_instrument` remain **unverified** in every report. Nothing in this review authorizes an installation or repair.
