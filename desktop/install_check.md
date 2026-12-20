# Desktop installation and upgrade checks

The [release workflow](../.github/workflows/studio.yml) sends each native build to a fresh GitHub-hosted runner of the same architecture. The four build hosts feed five clean installation jobs. Windows Setup and portable ZIP each get a separate host, prior download, progress log and receipt. A failed host can be retried independently using the original build artifacts. Ubuntu checks the installed edition first, removes it, then tests the portable package. Each Mac architecture has its own DMG check.

| Package | What must work on the clean runner | What must be gone afterward |
| --- | --- | --- |
| Windows x64 Setup | Install silently at the default per-user location. Check the Start menu shortcut and installed version, then run the installed EXE. | The Inno uninstaller must remove the app directory, shortcut and registration. |
| Apple silicon and Intel DMGs | Mount read-only, copy the app to the user’s Applications folder, eject the image, verify bundle ID, version and ad hoc signature, then run the copy. | The copied bundle, removed after the app exits. |
| Ubuntu amd64 DEB | Check package name, version and architecture. Install with `dpkg`, check the installed state, launcher and icon, then run as the ordinary user under Xvfb. | Purging the Studio package must remove its registration, application directory, launcher and icon. |
| Windows ZIP and Linux tar.gz | Extract into a fresh folder containing spaces and run the unpacked app. | The temporary extraction folder. |

The [installation test](install_check.py) compares the installed editor, desktop entry point, package metadata and notices against the source revision. Each clean launch uses [Studio’s smoke test](main.cjs) with a temporary profile, muted audio, denied device permissions and synthetic projects. It checks Project MIDI recall, 32 internal loopback events, WAV and stem rendering, the three-song Evening set, 13 virtual restoration trials and 10 rollback cases, among other functions. Performance measurements run in the build job so an installation check cannot add extra benchmark samples.

The test also saves a separate copy of [Prism Circuit](../docs/Prism-Circuit.mid) outside the application directory. After each install and removal, both that file and the original download must have the same SHA-256 as before.

## Interrupted upgrade, rollback and retry

Each runner downloads the matching [2.12 packages](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.12.0). The [upgrade test](upgrade.py) requires the exact SHA-256 from the release section of the [published installation records](../workstation/installations-2.12.json). The repeat build has different hashes. An altered record or download stops the test before installing the older app. Studio also checks the installed 2.12 editor against the [released source](https://github.com/fantuz/KORG-VOLCA-revival/blob/3b546530ff99188c5cc86195586234310db0fe01/studio.html) before opening it.

The [profile test](upgrade.cjs) uses [Playwright for Electron](https://playwright.dev/docs/api/class-electron) to run each installed executable with the sandbox enabled, muted audio and no MIDI device requests. Each package pair has its own temporary [user data folder](https://www.electronjs.org/docs/latest/api/app#appgetpathname). The test checks the running app version, page location and profile path.

1. Start 2.12 with an empty profile. Save a three-sample Prism Circuit arrangement called *Saved performance* as Project MIDI outside the app. Change the title and tempo, let the editor save *Earlier rehearsal* as the local draft and create a verified Librarian checkpoint. Close Studio and take a verified snapshot of the profile.
2. Upgrade to 2.13 at the same executable path. Run Setup or `dpkg --install` over the existing installation. On Mac, replace the whole app bundle and check its signature. For portable editions, replace the entire extracted folder. Use the same replacement method in each direction without uninstalling.
3. Open 2.13 on the original profile. Verify the draft and checkpoint against the original digests. Import *Saved performance* through the file input and require all three samples and a byte-identical Project MIDI export. Close the app. The test driver writes a pending receipt and exits with code 75 before accepting the update. A fresh driver must reopen the changed draft and verify the checkpoint and song.
4. Reinstall the matching 2.12 package. Check the snapshot again and restore it to a separate, empty location. Open 2.12 on the restored copy, leaving the upgraded profile alone. Verify *Earlier rehearsal* and its checkpoint, then import and re-export *Saved performance* again.
5. Retry 2.13 on the recovered profile. Verify the saved song, samples and checkpoint on launch and again after restart. Check the untouched snapshot, remove Studio and verify that the external files and packages are unchanged.

The profile digest covers relative file and folder names and file contents. It excludes file permissions, timestamps and five root-level Chromium session entries (`SingletonCookie`, `SingletonLock`, `SingletonSocket`, `DevToolsActivePort` and `RunningChromeVersion`). Unexpected links fail the check. Only compare snapshot digests within the same trial.

The interruption affects the test driver after the installer and app have exited cleanly. Power loss, killing a running installer, automatic repair and OS discovery of an existing profile remain untested. This rehearsal uses a generated profile on one host per architecture. Keep [separate project and Librarian backups](../recovery/librarian.md) before upgrading. Close Studio before replacing its files.

## Windows Setup checkpoints

On Windows Server 2025, Setup uses [six workflow steps](setup_steps.py) on one fresh host. Every step checks the commit, run and attempt. A digest passed through the job environment binds each new step to the previous step's local record. The downloaded EXE, the prior EXE and the external Project MIDI file are checked again at every step. After the old installation is in place, the next step checks the installation path, shortcut, registered version, app metadata and editor digest before launching another installer.

| Step | Evidence on success | Next launch |
| --- | --- | --- |
| `prepare` | Package inventory, verified previous installer and saved Project MIDI | New installer on an empty host |
| `clean` | Clean launch, uninstallation and removal of app, registration and shortcut | Previous installer |
| `seed` | Old installation, saved profile and three-sample project | New installer over old version |
| `update` | Controlled interruption after the first close and successful restart | Old installer over new version |
| `rollback` | Verified snapshot copied into a separate profile and reopened | New installer on recovered state |
| `retry` | Second upgrade, restart, removal and final receipt | None |

The [checkpoint action](../.github/actions/windows-install/action.yml) uploads cumulative phase and available exit logs before each subsequent installer launch. For example, after `seed` on the first attempt, look for `checkpoint-Windows-X64-setup-1-seed`. If a host disappears during `update`, that artifact still shows how far the preceding steps got. Check the step's status and last event. An interrupted upload can leave a partial record. These artifacts expire after seven days and carry no profiles, package bytes or permission to resume an interrupted attempt.

Only `retry` can write the final success receipt. Hosted staging requires all six names in `setupSteps` in the order shown, along with the independent ZIP receipt. Retrying a job starts from an empty host with the same original build. A missing checkpoint, altered digest or changed attempt stops the check.

## Diagnose a stalled check

For [issue #171](https://github.com/fantuz/KORG-VOLCA-revival/issues/171), the installer job keeps two independent logs outside the temporary profiles. Check the job summary in Actions for each package. Download the `progress-<OS>-<architecture>-<attempt>` artifact. Windows includes the edition before the attempt number, for example `progress-Windows-X64-setup-1` and `progress-Windows-X64-portable-1`. Read `install-progress.jsonl` for package names, timestamps, durations, failures and waits. Match the last driver stage to `exit-progress.jsonl` to distinguish startup, exercise, shutdown and a confirmed process exit. Neither log contains the saved songs or profiles. The upload runs even after a failed check, provided the host can still execute the upload step. A lost host can leave no artifact.

| Operation | Limit per operation |
| --- | --- |
| Download the prior release | 15 seconds to connect, 90 seconds per attempt, 185 seconds overall |
| Setup or package installation / removal | 120 / 90 seconds |
| Portable extraction / temporary directory cleanup | 90 / 60 seconds |
| Profile snapshot or restore | 45 seconds |
| Upgrade driver / Electron shutdown within that driver | 150 / 20 seconds |
| Folder rename | 15 seconds, including up to 10 seconds of retries for Windows errors 5, 32 and 33 |

Each Windows Setup step has a six-minute watchdog around the work and an eight-minute workflow limit including progress upload. Other editions retain their 12-minute check step. Each job has a 20-minute limit. If the host stops reporting, a local watchdog may be unable to record a timeout. Distinguish a missing host response from an explicit failure or timeout event. A timeout fails the check. Keep diagnostic logs separate from the success receipts. Recheck a failed package on a fresh runner and retain the earlier attempt for comparison.

Each swap checks the destination again before every rename. If the current tree is locked, the check leaves it in place. If promotion fails after retirement, the check restores the prior tree only when the destination remains free. A newly occupied destination or a blocked restore stops the swap without merging or overwriting trees. These tests operate in disposable directories that the job cleans up afterward.

## Inspect the evidence

1. Open the [Studio workflow runs](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio.yml) and choose the commit behind the release.
2. Inspect all five installation jobs. Windows produces `install-Windows-X64-setup` and `install-Windows-X64-portable`. Each job prints one compact JSON line beginning with `{"format":"studio-install/1"`. Index the records by job ID because the two Windows jobs share a runner label. Its `install-receipt.json` records the commit, version, runner, SHA-256 per package and clean launch results. The `upgrades` section ties each tested source and destination package to the draft, project and checkpoint digests, sample count, successful reopening, restart and removal. Each package must report `interruptedAt` as `after-first-close`, matching `snapshotSha256` and `restoredSha256` values and successful `rolledBack` and `retried` checks. The `verifiedExits` list must show six clean Electron process exits in order, from `seed` through `retry-restart`. The [draft stage](stage.py) rejects missing or mismatched records. Hosted staging requires exactly one Windows EXE receipt with `edition` set to `setup` and one ZIP receipt with `edition` set to `portable`. Offline checks can still read a single combined Windows receipt. Mixing formats or substituting a combined receipt for a missing job fails hosted staging.
3. Compare those digests to the single **SHA256SUMS.txt** on the [release page](https://github.com/fantuz/KORG-VOLCA-revival/releases/latest). See the [download guide](../workstation/distribution.md#check-the-download-before-opening-it) to verify your own copy.

For a local test of the receipt and failure checks, run `python -m unittest desktop.test_install_check` with Python 3.12 from the checkout root. These tests prohibit external processes and use synthetic files. The actual install job requires an explicit workflow dispatch from main on GitHub-hosted runners.

**Scope.** These are fresh CI images with existing development dependencies. They do not cover minimal Linux installations, interactive installation prompts, OS trust decisions on browser downloads, physical MIDI or audio-interface latency. Keep platform security protections enabled. Windows and Linux packages lack publisher signatures. The macOS signature provides local integrity without Developer ID or notarization. The [offline browser edition](../workstation/distribution.md) remains available if the OS blocks launch.

The checks follow [Inno Setup’s per-user mode](https://jrsoftware.org/inno-setup/documentation/topic_setup_privilegesrequired.htm), its [application identifier](https://jrsoftware.org/inno-setup/documentation/topic_setup_appid.htm), [Apple’s app installation guidance](https://support.apple.com/guide/mac-help/install-and-uninstall-other-apps-mh35835/mac) and [Ubuntu’s package manager documentation](https://manpages.ubuntu.com/manpages/jammy/man1/dpkg.1.html).
