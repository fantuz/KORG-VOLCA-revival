# Studio release process

Use the [shared release template](../workstation/RELEASE.md) for the browser and all desktop platforms. Starting with 2.7, all seven downloads and one SHA-256 list belong to the same stable tag. Leave old pre-release filenames and tags intact.

1. Set matching stable versions in the browser package, desktop metadata and desktop builder. Update the edition labels and curated feature descriptions. Run `python -m desktop.release --update`, regenerate the Studio bundle, and test the release inventory.
2. Run the [four-platform workflow](../.github/workflows/studio.yml) with the draft option enabled on main. Five additional hosts run [clean installations, interrupted upgrades, rollbacks and retries](install_check.md). Windows Setup and portable ZIP run independently. Staging requires both receipts for the same build. It checks the commit, native package hashes, prior release digests and evidence for draft, checkpoint and Project MIDI preservation. All six packages must also show six clean Electron exits, an interrupted test driver after the first close, matching snapshot and restore digests, successful return to 2.25 and a second successful 2.26 installation and restart. [Progress logs](install_check.md#diagnose-a-stalled-check) are available separately for troubleshooting. Staging checks all four browser ZIP hashes and every desktop filename and size before creating one draft.
3. Check the browser and recovery runs. Read the timing results separately. A successful workflow can contain a timing warning. Add a short report with actual counts, exceptions and links to the run and issues.
4. Verify the eight draft assets against the linked table and checksums. Publish as latest after review. Recheck all links, hashes and the tag commit. Retain the unsigned and unnotarized package warning until signing has been verified.

## When GitHub denies draft creation

Studio 2.26 reached the release API after all four build and five installation jobs passed. The API rejected the draft request twice. A failed draft step alone does not require another native build.

1. Verify the original run, tag and source commit. Check for an existing draft or partial upload before creating anything. Retain the original job IDs even when a later attempt displays copies.
2. Download the original `studio-*` and `install-*` artifacts into a new staging directory under `checks/`. Keep each artifact’s directory name. Use the source revision recorded by the jobs.
3. Run `desktop.stage.stage` against that staging directory with `GITHUB_SHA` set to the verified build revision and `STUDIO_SPLIT_WINDOWS=1`. This compares all four portable ZIP digests, validates the native inventory and checks the installation receipts for the same source and package hashes. Stop if any differ.
4. Use an authorized maintainer account to create a draft on the verified tag from the generated notes and eight files. Repeat the linked table, byte size, SHA-256 and commit checks above after uploading. Keep the failed action and the publication method in the release report.
