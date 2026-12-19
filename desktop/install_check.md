# Desktop installation and upgrade checks

The [release workflow](../.github/workflows/studio.yml) sends each native build to a fresh GitHub-hosted runner of the same architecture. That second machine starts without a prior Studio install. On Windows and Ubuntu it checks the installed edition first, removes it, then checks the portable package separately.

| Package | What must work on the clean runner | What must be gone afterward |
| --- | --- | --- |
| Windows x64 Setup | Install silently at the default per-user location. Check the Start menu shortcut and installed version, then run the installed EXE. | The Inno uninstaller must remove the app directory, shortcut and registration. |
| Apple silicon and Intel DMGs | Mount read-only, copy the app to the user’s Applications folder, eject the image, verify bundle ID, version and ad hoc signature, then run the copy. | The copied bundle, removed after the app exits. |
| Ubuntu amd64 DEB | Check package name, version and architecture. Install with `dpkg`, check the installed state, launcher and icon, then run as the ordinary user under Xvfb. | Purging the Studio package must remove its registration, application directory, launcher and icon. |
| Windows ZIP and Linux tar.gz | Extract into a fresh folder containing spaces and run the unpacked app. | The temporary extraction folder. |

The [installation test](install_check.py) compares the installed editor, desktop entry point, package metadata and notices against the source revision. Each clean launch uses [Studio’s smoke test](main.cjs) with a temporary profile, muted audio, denied device permissions and synthetic projects. It checks Project MIDI recall, 32 internal loopback events, WAV and stem rendering, the three-song Evening set, 13 virtual restoration trials and 10 rollback cases, among other functions. Performance measurements run in the build job so an installation check cannot add extra benchmark samples.

The test also saves a separate copy of [Prism Circuit](../docs/Prism-Circuit.mid) outside the application directory. After each install and removal, both that file and the original download must have the same SHA-256 as before.

## Upgrade from Studio 2.8

After the clean checks pass, each runner downloads the matching [2.8 packages](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.8.0). The [upgrade test](upgrade.py) requires the exact SHA-256 from the [release installation records](../workstation/installations-2.8.json). The repeat build has different hashes. An altered record or download stops the test before installing the older app.

The [profile test](upgrade.cjs) uses [Playwright for Electron](https://playwright.dev/docs/api/class-electron) to run the installed executables with the sandbox enabled, muted audio and no MIDI device requests. Each package pair has its own temporary [user data folder](https://www.electronjs.org/docs/latest/api/app#appgetpathname). The test checks the running app version, page location and profile path.

1. Start the 2.8 app with an empty profile. Encode a three-sample Prism Circuit arrangement called *Saved performance* as Project MIDI and store it outside the app. Change the title and tempo, let the editor save *Earlier rehearsal* as the local draft and create a verified Librarian checkpoint. Close Studio.
2. Run the new Windows installer over the existing setup or use `dpkg --install` over the installed DEB. On Mac, replace the entire app bundle and verify its signature again. For the two portable editions, replace the complete extracted folder at the same path. No uninstall or profile reset intervenes.
3. Launch the updated app at the same executable path with the same profile. Verify *Earlier rehearsal* against its original draft digest and check the IndexedDB checkpoint. Then open *Saved performance* through the regular file input. Require the three samples and a byte-identical Project MIDI export.
4. Quit and restart the update. Check that the newly opened song is now the draft and the checkpoint still verifies against its original digest. Remove Studio and confirm the external files and package hashes are unchanged.

The tests exercise upgrades from 2.8 with a generated profile and explicit profile path. They do not verify OS discovery of pre-existing profile locations, migration from every prior version or preservation of arbitrary user settings. Keep [separate project and Librarian backups](../recovery/librarian.md) before upgrading. Close Studio before replacing its files.

## Inspect the evidence

1. Open the [Studio workflow runs](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio.yml) and choose the commit behind the release.
2. Inspect the installation job for each architecture. Its `install-receipt.json` records the commit, version, runner, SHA-256 per package and clean launch results. The `upgrades` section ties each tested source and destination package to the draft, project and checkpoint digests, sample count, successful reopening, restart and removal. The [draft stage](stage.py) rejects missing or mismatched records.
3. Compare those digests to the single **SHA256SUMS.txt** on the [release page](https://github.com/fantuz/KORG-VOLCA-revival/releases/latest). See the [download guide](../workstation/distribution.md#check-the-download-before-opening-it) to verify your own copy.

For a local test of the receipt and failure checks, run `python -m unittest desktop.test_install_check` with Python 3.12 from the checkout root. These tests prohibit external processes and use synthetic files. The actual install job requires an explicit workflow dispatch from main on GitHub-hosted runners.

**Scope.** These are fresh CI images with existing development dependencies. They do not cover minimal Linux installations, interactive installation prompts, OS trust decisions on browser downloads, physical MIDI or audio-interface latency. Keep platform security protections enabled. Windows and Linux packages lack publisher signatures. The macOS signature provides local integrity without Developer ID or notarization. The [offline browser edition](../workstation/distribution.md) remains available if the OS blocks launch.

The checks follow [Inno Setup’s per-user mode](https://jrsoftware.org/inno-setup/documentation/topic_setup_privilegesrequired.htm), its [application identifier](https://jrsoftware.org/inno-setup/documentation/topic_setup_appid.htm), [Apple’s app installation guidance](https://support.apple.com/guide/mac-help/install-and-uninstall-other-apps-mh35835/mac) and [Ubuntu’s package manager documentation](https://manpages.ubuntu.com/manpages/jammy/man1/dpkg.1.html).
