# Recover a release draft from verified builds

In [Studio 2.10](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50540870412/job/155953353730), all platform and installation jobs passed. The final workflow step received HTTP 403 from GitHub while creating the draft. The token reported write access to contents. The reason for the refusal is unconfirmed. The same checks passed locally under an authorized maintainer account. The commands below describe how to repeat the process in a clean checkout. Treat a failed build, an invalid receipt or a changed checksum as a different problem.

## Identify the files

Use a clean checkout of the tested revision and the GitHub CLI. Check the workflow, repository, commit, artifact names and expiration. Confirm all four build jobs and every installation job completed on that revision. Studio 2.10 used four installation jobs. Since 2.12, five jobs cover the separate Windows setup and portable packages. Check for a partially created draft, tag or public release first. Leave existing downloads and tags intact.

For the current split workflow, set `$env:STUDIO_SPLIT_WINDOWS = '1'` before staging. Studio 2.23 requires a busy destination check, a setup receipt with [all ten steps](install_check.md#windows-setup-checkpoints) and a separate portable receipt. Progress artifacts can help identify a failed host. They cannot replace a missing receipt.

The example below uses 2.10 identifiers. The private runner artifacts expire after seven days. A retry after expiration needs a new tested matrix. Public [install receipts](../workstation/installations-2.10.json) remain useful for checking release downloads.

```powershell
$repo = 'fantuz/KORG-VOLCA-revival'
$run = 50540870412
$commit = '46d68b47dbe8f694c8bf49a470b6a60b700591c9'
gh run view $run --repo $repo --json headSha,jobs
gh release list --repo $repo --limit 10
if ((git rev-parse HEAD) -ne $commit) { throw 'Use the tested checkout' }
if (Test-Path -LiteralPath build/stage-210) { throw 'Choose a fresh staging directory' }
gh run download $run --repo $repo --dir build/stage-210/checks
if ($LASTEXITCODE) { throw 'Download failed' }
$env:GITHUB_SHA = $commit
python -c "from pathlib import Path; from desktop import stage; stage.stage(Path('build/stage-210'))"
if ($LASTEXITCODE) { throw 'Staging failed' }
```

The [stager](stage.py) reproduces the offline ZIP and checks its digest against all four builders. It checks the file inventory, the installed binaries, the old download digests and the [upgrade results](install_check.md). It writes seven downloads and the checksum manifest to `review`, with linked notes in the parent directory. Keep this folder private until review is complete.

## Review and create a draft

Read the notes and inspect all eight filenames and hashes. Use an account authorized to publish in this repository. No extra long-lived secret is required by the scripts. Do not weaken the repository’s workflow permissions.

```powershell
$files = @(Get-ChildItem -LiteralPath build/stage-210/review -File | ForEach-Object { $_.FullName })
if ($files.Count -ne 8) { throw 'Review the asset inventory' }
gh release create studio-v2.10.0 --draft --target $commit --repo $repo --title 'Volca Revival Studio 2.10 · Start sooner and rehearse a full minute' --notes-file build/stage-210/RELEASE.md @files
```

Confirm that the draft targets the tested commit. Compare the uploaded asset digests with the manifest and each native digest with the release installation receipts. Check the direct links, add results and open issues, then review publication separately. After publication check the tag, latest release, file sizes and the public browser ZIP digest.
