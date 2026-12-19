# Studio release process

Use the [shared release template](../workstation/RELEASE.md) for the browser and all desktop platforms. Starting with 2.7, all seven downloads and one SHA-256 list belong to the same stable tag. Leave old pre-release filenames and tags intact.

1. Set matching stable versions in the browser package, desktop metadata and desktop builder. Update the edition labels and curated feature descriptions. Run `python -m desktop.release --update`, regenerate the Studio bundle, and test the release inventory.
2. Run the [four-platform workflow](../.github/workflows/studio.yml) with the draft option enabled on main. Four additional hosts run [clean installations and upgrades](install_check.md). Staging checks the commit, native package hashes, prior release digests and evidence for draft, checkpoint and Project MIDI preservation. It checks all four browser ZIP hashes and every desktop filename and size before creating one draft.
3. Check the browser and recovery runs. Read the timing results separately. A successful workflow can contain a timing warning. Add a short report with actual counts, exceptions and links to the run and issues.
4. Verify the eight draft assets against the linked table and checksums. Publish as latest after review. Recheck all links, hashes and the tag commit. Retain the unsigned and unnotarized package warning until signing has been verified.
