# Desktop installation checks

The [release workflow](../.github/workflows/studio.yml) sends each native build to a fresh GitHub-hosted runner of the same architecture. That second machine starts without a prior Studio install. On Windows and Ubuntu it checks the installed edition first, removes it, then checks the portable package separately.

| Package | What must work on the clean runner | What must be gone afterward |
| --- | --- | --- |
| Windows x64 Setup | Install silently at the default per-user location. Check the Start menu shortcut and installed version, then run the installed EXE. | The Inno uninstaller must remove the app directory, shortcut and registration. |
| Apple silicon and Intel DMGs | Mount read-only, copy the app to the user’s Applications folder, eject the image, verify bundle ID, version and ad hoc signature, then run the copy. | The copied bundle, removed after the app exits. |
| Ubuntu amd64 DEB | Check package name, version and architecture. Install with `dpkg`, check the installed state, launcher and icon, then run as the ordinary user under Xvfb. | Purging the Studio package must remove its registration, application directory, launcher and icon. |
| Windows ZIP and Linux tar.gz | Extract into a fresh folder containing spaces and run the unpacked app. | The temporary extraction folder. |

The [installation test](install_check.py) compares the installed editor, desktop entry point, package metadata and notices against the source revision. Each launch uses [Studio’s smoke test](main.cjs) with a temporary profile, muted audio, denied device permissions and synthetic projects. It checks Project MIDI recall, 32 internal loopback events, WAV and stem rendering, the three-song Evening set, 13 virtual restoration trials and 10 rollback cases, among other functions. Performance measurements run in the build job so an installation check cannot add extra benchmark samples.

The test also saves a separate copy of [Prism Circuit](../docs/Prism-Circuit.mid) outside the application directory. After each install and removal, both that file and the original download must have the same SHA-256 as before. This exercises a saved project file. It does not demonstrate migration of an existing user profile.

## Inspect the evidence

1. Open the [Studio workflow runs](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio.yml) and choose the commit behind the release.
2. Inspect the installation job for each architecture. A complete job records each filename, launch result, removal and saved file check. Its `install-receipt.json` records the commit, version, runner, SHA-256 per package and functional launch results.
3. Compare those digests to the single **SHA256SUMS.txt** on the [release page](https://github.com/fantuz/KORG-VOLCA-revival/releases/latest). See the [download guide](../workstation/distribution.md#check-the-download-before-opening-it) to verify your own copy.

For a local test of the receipt and failure checks, run `python -m unittest desktop.test_install_check` with Python 3.12 from the checkout root. These tests prohibit external processes and use synthetic files. The actual install job requires an explicit workflow dispatch from main on GitHub-hosted runners.

**Scope.** These are fresh CI images with existing development dependencies. They do not cover minimal Linux installations, interactive installation prompts, OS trust decisions on browser downloads, upgrades from existing user profiles, physical MIDI or audio-interface latency. Keep platform security protections enabled. Windows and Linux packages lack publisher signatures. The macOS signature provides local integrity without Developer ID or notarization. The [offline browser edition](../workstation/distribution.md) remains available if the OS blocks launch.

The checks follow [Inno Setup’s per-user mode](https://jrsoftware.org/inno-setup/documentation/topic_setup_privilegesrequired.htm), its [application identifier](https://jrsoftware.org/inno-setup/documentation/topic_setup_appid.htm), [Apple’s app installation guidance](https://support.apple.com/guide/mac-help/install-and-uninstall-other-apps-mh35835/mac) and [Ubuntu’s package manager documentation](https://manpages.ubuntu.com/manpages/jammy/man1/dpkg.1.html).
