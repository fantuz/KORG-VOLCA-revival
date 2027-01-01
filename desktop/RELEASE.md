# Studio release process

Use the [shared release template](../workstation/RELEASE.md) for the browser and all desktop platforms. Starting with 2.7, all seven downloads and one SHA-256 list belong to the same stable tag. Leave old pre-release filenames and tags intact.

For a combined release include `[studio-full]` on the first line of the squash commit on main. The [parent workflow](../.github/workflows/recovery.yml) calls the desktop, browser and Windows diagnostics workflows alongside recovery tests on the same revision. It opts into Intel and Apple silicon builds and stages a read-only inventory. Pages deploys independently. Use one release PR and avoid dispatching a duplicate matrix.

Manual Studio builds default to Windows and Linux. A partial matrix cannot stage a release. The installation recheck also defaults to Windows diagnostics.

1. Set matching stable versions in the browser package, desktop metadata and desktop builder. Update the edition labels and curated feature descriptions. Run `python -m desktop.release --update`, regenerate the Studio bundle, and test the release inventory.
2. Use the combined workflow above or dispatch the [four-platform workflow](../.github/workflows/studio.yml) with both `include_macs` and `draft` enabled on main. Five additional hosts run [clean installations, interrupted upgrades, rollbacks and retries](install_check.md). Windows Setup and portable ZIP run independently. Staging requires both receipts for the same build. It checks the commit, native package hashes, prior release digests and evidence for draft, checkpoint and Project MIDI preservation. All six packages must also show six clean Electron exits, an interrupted test driver after the first close, matching snapshot and restore digests, successful return to 2.48 and a second successful 2.49 installation and restart. Setup also compares six visits to the previous version. The first four alternate launch and project checks in both orders on separate profile copies. The final two use a controlled reader and busy Setup. [Progress logs](install_check.md#diagnose-a-stalled-check) are available separately for troubleshooting. Staging checks all four browser ZIP hashes and every desktop filename and size before saving the verified inventory.
3. Check the browser and recovery runs. Read the timing results separately. A successful workflow can contain a timing warning. Add a short report with actual counts, exceptions and links to the run and issues.
4. Use the [verified handoff](#verified-handoff-in-227) to create one private draft. Verify the eight draft assets against the linked table and checksums. Publish as latest after review. Recheck all links, hashes and the tag commit. Check that `PUBLISHED` and the generated links in the download guide match the published version. Retain the unsigned and unnotarized package warning until signing has been verified.

## Verified handoff in 2.27

The workflow uses read-only repository permissions. The draft option now stages an inventory, linked notes and checksum list as an Actions artifact alongside the four original builds and five installation receipts. Publication is a separate maintainer action. This keeps package verification independent of release API permissions.

1. Run `python -m desktop.handoff RUN_ID` in the release checkout. It checks workflow provenance, retrieves the original artifacts, reproduces the portable ZIP, rechecks every receipt and compares the regenerated notes, sizes, digests and manifest. Cached artifacts live under `build/handoff-RUN_ID`.
2. Review the notes and test results, then create the lightweight version tag on the verified build commit. Run `python -m desktop.handoff RUN_ID --draft` using a maintainer's authenticated GitHub CLI. It verifies the tag and prepares a private draft. If GitHub takes time to list a new draft or its uploads, the helper repeats only the lookup after 2, 5 and 10 seconds. It checks the draft ID after upload. If the lookup still fails, confirm the existing release in GitHub before rerunning the command. A retry uploads only missing files. An altered asset, a conflicting release, multiple drafts or edited notes stop the operation.
3. Review the eight assets and append the actual test report before publishing as latest. Keep the tag bound to the tested commit. The handoff never publishes automatically.

## Repeat installation tests independently

If a host is queued or Windows reported a sharing violation, use [Studio installer recheck](../.github/workflows/studio-install-recheck.yml) from main. Enter the original stable release run ID after all four builds pass and before the artifacts expire. The workflow validates the source repository, workflow, revision and successful builds. It uses the original packages and test driver on Apple silicon macOS 15 and Windows Server 2025. Windows repeats the ten Setup phases and twelve file checks with the same access deadline.

Keep the recheck run ID, the source in `tested-revision.txt`, and each installation receipt. The receipt's commit identifies the recheck dispatch. Match the tested revision and the package digests against the original release separately. Independent receipts cannot substitute for a required job in the original run. If a required job failed, retry it in that original run after the other jobs finish.

## When GitHub denies draft creation

Studio 2.26 reached the release API after all four build and five installation jobs passed. The API rejected the draft request twice. A failed draft step alone does not require another native build.

1. Verify the original run, tag and source commit. Check for an existing draft or partial upload before creating anything. Retain the original job IDs even when a later attempt displays copies.
2. Download the original `studio-*` and `install-*` artifacts into a new staging directory under `checks/`. Keep each artifact’s directory name. Use the source revision recorded by the jobs.
3. Run `desktop.stage.stage` against that staging directory with `GITHUB_SHA` set to the verified build revision and `STUDIO_SPLIT_WINDOWS=1`. This compares all four portable ZIP digests, validates the native inventory and checks the installation receipts for the same source and package hashes. Stop if any differ.
4. Use an authorized maintainer account to create a draft on the verified tag from the generated notes and eight files. Repeat the linked table, byte size, SHA-256 and commit checks above after uploading. Keep the failed action and the publication method in the release report.
