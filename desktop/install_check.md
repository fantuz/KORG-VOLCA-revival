# Desktop installation and upgrade checks

## Studio 2.51 · Prior version and new player

Use the [2.50 published receipts](../workstation/installations-2.50.json) to select both Windows editions, both DMGs and both Linux packages. Verify FM Solo alongside the existing installed companion pages. Keep blocked read evidence separate from controlled reader trials and clean upgrade results.

## Studio 2.50 · Delayed Windows readers

The [previous inventory](../workstation/installations-2.49.json) covers the six 2.49 packages. During the four Windows restart controls the fixture now distinguishes a denied read **before** the deliberate reader from one **after** its close. The first unexpected decision is printed immediately. A 32 or 33 code captures a fresh aggregate file-user snapshot and three further read observations before stopping. Those later observations never turn a refusal into a pass. Code 5 and other errors fail without reader attribution. A snapshot taken after a denial may already have missed the reader.

A local Windows run exhausted six reads of the test driver's newly renamed exit marker. The owner was unknown. Keep six attempts for that marker with increasing waits of 10, 20, 40, 80 and 160 ms on permission errors only. The full delay is part of the measured observer delay. A persistent denial, missing timestamp or invalid value still fails. No application file check or installer refusal was relaxed.

Use [the release thread](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) for actual runner evidence. The scripted recurrence tests include a temporary recovery followed by another denial. They cannot identify the owner of an earlier real-world lock.

## Studio 2.49 · Compare with 2.48

The prior package inventory is [pinned to six downloads](../workstation/installations-2.48.json). Match all six receipts to the same source commit. For Windows Setup, compare the control reader's three open results with the later retry and restart samples. A clear sample immediately after releasing the handle cannot exclude another reader later. Preserve the stage, timestamp and code for each observation. [Lock investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).

## Studio 2.48 · Windows reader during recovery

A disposable Setup retry now pauses after the installed UI appears. The observer records an exclusive open result, holds a read-only handle to the installed studio.html, verifies a sharing violation and lets the driver check the project while the reader is present. After verification it releases the handle and samples again. The driver's project duration includes this handshake. No installer lock policy changes.

Look for `retry-project-reader` and its `beforeCode`, `readerCode` and `afterCode` in the progress log. A middle code of 32 is required. Zero at either edge means clear only at that instant. A later busy result does not identify a reader. Missing acknowledgments or an incomplete exchange fail the check. The experiment never runs in a user's installation.

## Studio 2.47 · Windows retry readiness

The Setup rehearsal uses a temporary profile and muted audio. After the final executable read, **retry-heartbeat** measures launch to the driver's first signal. **retry-readiness** reports three cumulative durations from that signal, in milliseconds.

| Field | What finished |
| --- | --- |
| signalToUiMs | The correct Studio page and storage controls became available. |
| signalToProjectMs | Draft, sample, saved checkpoint and Project MIDI checks finished. |
| signalToAudioMs | The muted audio clock advanced. A null value means progress was unconfirmed within the observation window or the context was unavailable. |

Do not add these three values together. The two processes use separate monotonic clocks. The private pipe carries a fixed-size timing record. The diagnostic log reports no process identifiers or local paths from this record. Missing or invalid evidence fails a successful retry check. The test neither forces a locked file open nor simulates a real power cut.

In 2.46 the driver checks the executable once more after verifying the installed tree, immediately before launching the retry driver. A failed read stops the retry. The disposable Setup and portable fixtures also introduce a reader after the previous clear check. Look for `retry-final-reader`, a sharing or lock violation (32 or 33) and an unchanged saved project. This is a deliberate refusal.

On a successful Setup retry, `launchToSignalMs` measures the interval from the last check to the driver's first launch signal. It includes process startup. It does not measure UI or audio readiness. A reader could still acquire a handle during that interval. Keep unexpected refusals in the evidence even if a subsequent job succeeds. Never terminate an unknown reader or delete a profile to make this test pass.

In 2.45 the Windows Setup rehearsal verifies the saved Project MIDI and rollback report before retry and again before launch. An exclusive read must succeed at the latter point. After failure the journal records the stage, original error class and whether the saved project still matches. An unreadable file yields an unknown result. No later observation authorizes a second attempt. The hosted recovery fixture exercises this guard on disposable copies using a controlled reader. This covers a particular gap, and a new process could still open the executable after the check.

In 2.44 the per-user Setup driver rechecks the rollback report against the earlier draft and checkpoint, and hashes Performance.mid again just before retry. A mismatch stops the trial before reinstalling. A late release followed by three clear reads also gets three further probes separated by 250, 500 and 1,000 ms. Read the individual monotonic timestamps and codes in the progress log. No series of later observations turns a refusal into a pass.

The separate disposable Setup and portable recovery fixtures allow an executable to be read exclusively, hold a reader only at the middle sample and then allow access again. Both must retain the Windows code sequence 0, 32, 0 and the original snapshot digest. Each fixture controls its own second reader. It cannot identify the source of an unrelated lock.

The 2.37 independent Windows rehearsal uses a disposable previous installation. After the exit check accepts all three files, a new reader opens the executable. Setup or portable retirement must refuse replacement with a sharing violation. The driver compares the entire application and profile plus the saved project before closing out the refused attempt. A separate clean check and replacement verify the package and user data. The original two-second acceptance window remains in force. This test does not identify the owner of any earlier unplanned lock.

The [release workflow](../.github/workflows/studio.yml) sends each native build to a fresh GitHub-hosted runner of the same architecture. The four build hosts feed five clean installation jobs. Windows Setup and portable ZIP each get a separate host, prior download, progress log and receipt. A failed host can be retried independently using the original build artifacts. Ubuntu checks the installed edition first, removes it, then tests the portable package. Each Mac architecture has its own DMG check.

| Package | What must work on the clean runner | What must be gone afterward |
| --- | --- | --- |
| Windows x64 Setup | Install silently at the default per-user location. Check the Start menu shortcut and installed version, then run the installed EXE. | The Inno uninstaller must remove the app directory, shortcut and registration. |
| Apple silicon and Intel DMGs | Mount read-only, copy the app to the user’s Applications folder, eject the image, verify bundle ID, version and ad hoc signature, then run the copy. | The copied bundle, removed after the app exits. |
| Ubuntu amd64 DEB | Check package name, version and architecture. Install with `dpkg`, check the installed state, launcher and icon, then run as the ordinary user under Xvfb. | Purging the Studio package must remove its registration, application directory, launcher and icon. |
| Windows ZIP and Linux tar.gz | Extract into a fresh folder containing spaces and run the unpacked app. | The temporary extraction folder. |

The [installation test](install_check.py) compares the installed editor, desktop entry point, package metadata and notices against the source revision. Each clean launch uses [Studio’s smoke test](main.cjs) with a temporary profile, muted audio, denied device permissions and synthetic projects. It checks Project MIDI recall, 32 internal loopback events, WAV and stem rendering, the three-song Evening set, 13 virtual restoration trials and 10 rollback cases, among other functions. Performance measurements run in the build job so an installation check cannot add extra benchmark samples.

The test also saves a separate copy of [Prism Circuit](../docs/Prism-Circuit.mid) outside the application directory. After each install and removal, both that file and the original download must have the same SHA-256 as before.

## Windows recovery without the launcher

**Before upgrading**, export a Project MIDI and a separate Librarian backup. Keep a verified installer. Close Studio and any application reading its files. The optional [2.25 recovery helper](recover_windows.py) copies a known working Studio 2.24 or 2.25 folder, one closed desktop profile and one external Project MIDI. It works from the source checkout even when Studio cannot start. It never runs an installer or changes an existing installation.

Use Windows, Python 3.12 or newer, Node.js 24 on PATH and a trusted checkout of this release. The example uses PowerShell from the checkout root. Change the example paths to your actual folders. Confirm the location of the [Electron user data](https://www.electronjs.org/docs/latest/api/app#appgetpathname) for the copy you use. Keep the backup private. It includes profile data and caches. Use a local destination with an existing parent, sufficient space for the full copy, and a new folder name outside all three sources.

```powershell
$app = Join-Path $env:LOCALAPPDATA 'Programs\Volca Revival Studio'
$profileFolder = Join-Path $env:APPDATA 'Volca Revival Studio'
$song = 'D:\Music\Performance.mid'
$snapshot = 'D:\Backups\Before-upgrade'
$result = python -m desktop.recover_windows save --installed $app $profileFolder $song $snapshot
if ($LASTEXITCODE) { throw 'Snapshot failed' }
$digest = ($result | ConvertFrom-Json).sha256
$digest
python -m desktop.recover_windows verify $snapshot $digest
if ($LASTEXITCODE) { throw 'Snapshot unverified' }
```

For Setup, keep `--installed`. It requires the chosen directory and version to match the [per-user Inno registration](https://github.com/jrsoftware/issrc/blob/main/Projects/Src/Setup.Install.pas) and checks for the uninstaller. For a portable ZIP, set `$app` to its extracted folder and omit the flag. The helper also checks registration whenever `unins000.exe` is present in a source application. Restore and verification work independently of any current registration. Never run a copied uninstaller.

Retain the printed 64-character digest independently. Only trust a backup made before the interruption. The check covers application and profile paths, folders, file contents and the bytes of the saved song. It rejects redirected paths and checks the launcher and editor edition. Before copying, the [offline project check](recovery_project.cjs) parses the same bytes that it hashes. It requires a complete MIDI file of at most 16 MiB with a valid embedded Studio score and checksum. A sequence-only export, truncated file or unreadable score stops the operation. If you get `InvalidProject`, check Node.js and export a fresh Project MIDI from a known working copy. Confirm that the song and samples are the ones you expect before upgrading. Permissions, timestamps, Windows registration and shortcuts are outside the copy. A matching digest cannot establish the original publisher or repair a damaged source.

**After an interruption**, keep the damaged tree and the newer profile separate. If you have no verified snapshot, reinstall a complete version from a verified download before opening your music. To rehearse a recovery from an earlier snapshot, set `$snapshot` to its path and `$digest` to the saved digest in a fresh PowerShell session. Choose a new destination.

```powershell
$restored = 'D:\Backups\Recovered-copy'
python -m desktop.recover_windows restore $snapshot $digest $restored
if ($LASTEXITCODE) { throw 'Restore failed. Keep all copies.' }
python -m desktop.recover_windows verify $restored $digest
if ($LASTEXITCODE) { throw 'Restore unverified' }
```

The helper stages all three components on the destination drive. It checks the copied Project MIDI against the trusted source, copies and checks the profile, then copies the application. A failed project or profile check stops before any executable is written. It rechecks the staged set and the original source before a [same-volume Windows rename](https://docs.python.org/3.12/library/os.html#os.rename) that refuses an occupied name. A reader can still arrive after a check. A failure can leave either folder present. **Never launch an unverified copy.** Keep all copies, close readers and retry with another unused name. A previously failed attempt never resumes automatically.

When saving a snapshot, Studio checks for remaining readers on the executable, editor and package metadata. Sharing and lock errors get a bounded two-second observation immediately before inspection. All three files must become available. The helper checks them again without another wait before and during the copy. If access is still blocked, close the reader and try again with a fresh destination.

### Review an interrupted restore across drives

For example, the snapshot may live on D: and the restore on C:. Choose an existing parent with room for another full copy. If an attempt left a `.partial` folder, use the original snapshot and its separately retained digest to inspect that folder. The helper makes no changes during this review.

```powershell
$partial = 'C:\Music\Attempt-1.partial'
python -m desktop.recover_windows review $snapshot $digest $partial
if ($LASTEXITCODE) { throw 'Review failed. Preserve every copy.' }
```

| Report | Meaning |
| --- | --- |
| `project: invalid` | The saved Project MIDI could not be read as a complete Studio project. |
| `project: match`, `profile: different`, `application: missing` | The song matches the verified snapshot. The profile is incomplete or changed. The helper stopped before copying Studio. |
| All three report `match` | The staged bytes agree. Promotion or final checks may have failed. Keep this folder closed. |

The action stays `preserve-and-retry` in every case. A successful review means the comparison ran. Only **restore** into another unused folder and **verify** that complete result before opening it. Run both commands above with a fresh `$restored`, such as `C:\Music\Attempt-2`, and use the original snapshot each time. Never rename a partial folder into place or merge its files with a working profile.

For a verified copy of a trusted release, keep the original Studio closed and start the recovered executable with its own profile. Opening Studio will change the restored profile and its digest. Leave the snapshot closed. Check the draft and checkpoint, then open `Performance.mid` from the restored folder and check samples before saving under a fresh name.

```powershell
& (Join-Path $restored 'application\VolcaRevivalStudio.exe') "--user-data-dir=$restored\profile"
```

The [hosted recovery test](recovery_fixture.py) keeps the working profile on the checkout drive and puts a separate snapshot on the user data drive. It requires distinct drive letters and [device IDs](https://docs.python.org/3.12/library/os.html#os.stat_result.st_dev). These are separate Windows volumes, which can share physical storage. On a disposable Windows host it exercises the verified 2.24 portable ZIP and the registered per-user Setup installation. The [Electron driver](upgrade.cjs) checks the [running executable](https://www.electronjs.org/docs/latest/api/app#appgetpathname), application, editor and profile paths. It saves an external song, a different draft, three samples and a checkpoint. Only the disposable working copy loses its launcher and part of its editor or metadata. The test also changes its profile.

For each edition the test keeps four attempts separate.

1. Hold a second reader on the portable editor or occupy the destination of the Setup copy. The first attempt must leave both trees intact.
2. Interrupt the song after 32 bytes and require an invalid project result with no profile or application.
3. Stop after 32 bytes of a populated browser storage file, after verifying the copied song. Require a matching Project MIDI, an incomplete profile and no application. Both partial attempts must refuse reuse.
4. Restore again from the snapshot to a fresh destination on the working drive. Verify all three parts before reopening. Require the earlier draft, checkpoint and three samples and a byte-identical Project MIDI export. Recheck the snapshot, both partial copies, the refused copy and the damaged working files after launch.

These controlled faults exercise recovery from a pre-upgrade snapshot. Setup does not invoke the helper automatically. Physical power failure and a live interruption during Setup file replacement remain untested.

Run `python -m unittest desktop.test_recover_windows` for the inert local checks.

## Interrupted upgrade, rollback and retry

Each runner downloads the matching [2.35 packages](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.35.0). The [upgrade test](upgrade.py) requires the exact SHA-256 from the release section of the [published installation records](../workstation/installations-2.35.json). An altered record or download stops the test before installing the older app. Studio also checks the installed 2.35 editor against the [released source](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.35.0/studio.html) before opening it.

The [profile test](upgrade.cjs) uses [Playwright for Electron](https://playwright.dev/docs/api/class-electron) to run each installed executable with the sandbox enabled, muted audio and no MIDI device requests. Each package pair has its own temporary [user data folder](https://www.electronjs.org/docs/latest/api/app#appgetpathname). The test checks the running app version, page location and profile path.

1. Start 2.35 with an empty profile. Save a three-sample Prism Circuit arrangement called *Saved performance* as Project MIDI outside the app. Change the title and tempo, let the editor save *Earlier rehearsal* as the local draft and create a verified Librarian checkpoint. Close Studio and take a verified snapshot of the profile.
2. Upgrade to 2.36 at the same executable path. Run Setup or `dpkg --install` over the existing installation. On Mac, replace the whole app bundle and check its signature. For portable editions, replace the entire extracted folder. Use the same replacement method in each direction without uninstalling.
3. Open 2.36 on the original profile. Verify the draft and checkpoint against the original digests. Import *Saved performance* through the file input and require all three samples and a byte-identical Project MIDI export. Close the app. The test driver writes a pending receipt and exits with code 75 before accepting the update. A fresh driver must reopen the changed draft and verify the checkpoint and song.
4. Reinstall the matching 2.35 package. Check the snapshot again and restore it to a separate, empty location. Open 2.35 on the restored copy, leaving the upgraded profile alone. Verify *Earlier rehearsal* and its checkpoint, then import and re-export *Saved performance* again.
5. Retry 2.36 on the recovered profile. Verify the saved song, samples and checkpoint on launch and again after restart. Check the untouched snapshot, remove Studio and verify that the external files and packages are unchanged.

The profile digest covers relative file and folder names and file contents. It excludes file permissions, timestamps and five root-level Chromium session entries (`SingletonCookie`, `SingletonLock`, `SingletonSocket`, `DevToolsActivePort` and `RunningChromeVersion`). Unexpected links fail the check. Only compare snapshot digests within the same trial.

The interruption affects the test driver after the installer and app have exited cleanly. Power loss, killing a running installer, automatic repair and OS discovery of an existing profile remain untested. This rehearsal uses a generated profile on one host per architecture. Keep [separate project and Librarian backups](../recovery/librarian.md) before upgrading. Close Studio before replacing its files.

## Windows Setup checkpoints

**Close Studio before upgrading.** If Setup says that it needs access to existing files, close applications using them, check the folder permissions and try again. Keep your project and Librarian backups separate from the installation.

Before installing files, the [Windows installer](install_guard.iss) attempts an exclusive read of the existing executable, editor and app metadata. An available file passes on the first attempt. After five consecutive sharing violations (Windows code 32), Setup permits four further checks for that file. There are at most eight 150 ms waits, totalling 1.2 seconds of scheduled waiting. Other errors retain the previous limit of four waits. A different error during the extension stops it immediately.

In 2.21, Setup keeps each successful exclusive read open until it finishes checking the remaining files. For example, if Setup is waiting for the metadata, another reader cannot reopen the already checked executable or editor. Setup releases the handles before copying files, including on refusal. A close error also stops installation.

The first pass runs in [Preparing to Install](https://jrsoftware.org/inno-setup/documentation/topic_scriptevents.htm). If a file is still busy, Setup refuses before proceeding. **Studio 2.21 repeats this inspection at the start of installation** (`CurStepChanged(ssInstall)`). Each pass uses the same per-file wait limits. If a new reader persists, an earlier file disappears or a previously missing file appears, Setup [aborts](https://jrsoftware.org/inno-setup/documentation/topic_isxfunc_abort.htm) before copying. Close the reader, check the original installation and start a new attempt. The first pass and the final pass can return different nonzero exit codes.

Both passes cover three filenames and their presence, without comparing contents. A reader can still arrive between releasing the final checks and copying files. Neither pass reserves files throughout replacement or covers power loss.

The [hosted test](setup_steps.py) keeps a read handle on the 2.35 EXE while the actual 2.36 installer attempts to upgrade it. [Windows sharing rules](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew) prevent an exclusive open during that interval. The gate requires [Inno exit code 7](https://jrsoftware.org/inno-setup/documentation/topic_setupexitcodes.htm), the guard marker and nine consecutive executable sharing violations. A different refusal or a successful install fails the control. After closing the reader, the test must obtain an exclusive read before the normal upgrade can proceed. The receipt includes this trace as `busyDestination.recheck`.

The receipt's `busyDestination` record compares SHA-256 measurements from each side of that refused upgrade. They cover every directory name, relative filename and file content under the installation, the bytes of the Start menu shortcut and the profile digest described above. Setup must leave the old version registered and the executable and editor in place. The gate also matches the profile digest to the original saved snapshot. These checks omit registry values other than the displayed version, timestamps and permissions.

### Reopening a project during an upgrade

The 2.36 [driver](upgrade.cjs) opens the prior edition six times on a disposable Windows host. Each visit starts from a separate verified copy of the same saved profile and checks the three-sample draft and checkpoint. The test holds the window open using the same ready and finish signals. Each of the first five visits waits 1.2 seconds after readiness, matching the eight 150 ms waits in the Setup sharing check.

| Visit | Open score | What runs while Studio is open |
| --- | --- | --- |
| `launch-only` | *Earlier rehearsal* | The app loads the draft. The driver skips reading, importing and exporting the Project MIDI. |
| `reopen-only` | *Saved performance* | The driver imports the saved project and later verifies the re-export. No controlled reader or installer runs. |
| `reopen-repeat` | *Saved performance* | Repeat the import and re-export on another copy of the original draft. |
| `launch-repeat` | *Earlier rehearsal* | Repeat the draft-only launch after the two imports. |
| `reopen-reader` | *Saved performance* | The driver holds a reader on the executable. An exclusive read must report sharing code 32 while held. The reader closes before Studio exits. |
| `reopen` | *Saved performance* | A reader holds the executable while Setup attempts an upgrade. Only this deliberate refusal uses [`/NOCLOSEAPPLICATIONS`](https://jrsoftware.org/inno-setup/documentation/topic_setupcmdline.htm). |

The receipt retains `busyDestination.readerControlCode`. The installed files, registration, Start menu shortcut, original profile and external Project MIDI must remain intact after each control. An unresolved conflict stops the test before the next visit. An incomplete pair cannot be counted as a pass.

After Setup exits, the same open page must still have the identical score, checkpoint and autosaved draft. It must export the original Project MIDI bytes. The test checks the saved file and untouched profile separately and records `busyDestination.projectReopened`. Only then can a normal upgrade start. This tests a project open through a refusal. Close Studio before upgrading on your own computer.

### Measuring access after an exit

The observer starts before each launch. When Node sees a successful [Electron child exit](https://nodejs.org/api/child_process.html#event-exit), it publishes a timestamp to the test driver. The driver samples the executable, editor and metadata in one pass and repeats only pending sharing or lock conflicts. A persistent conflict, missing file or access error stops this test before the next visit. The journal keeps the `exit-read` readings even on a refusal.

The Windows Setup receipt contains twelve `exitReads` entries in order, `seed`, `launch-only`, `reopen-only`, `reopen-repeat`, `launch-repeat`, `reopen-reader`, `reopen`, `open`, `restart`, `rollback`, `retry` and `retry-restart`. The six extra visits use the previous release. The six standard visits are unchanged. Each entry includes the following measurements.

| Field | Interpretation |
| --- | --- |
| `appClosedMs` | Time when Playwright's `app.close()` promise resolved relative to the child exit notification. A negative value means it resolved first. |
| `driverDoneMs` | Time from the child exit notification until the Python driver returned from running Node and checking its exit evidence. This excludes waiting for the observer. |
| `observerDelayMs` | Time from the child exit notification to the start of sampling, measured on the same host clock. |
| `files` | One trace per role. Elapsed sample times use the same monotonic start. A first code of zero means no conflict was observed. |
| `lastAvailableMs` | Observer delay plus the latest first successful read among the three roles. Includes scheduling and probe startup. |

Compare `lastAvailableMs` with `driverDoneMs` to see which came first. The timestamps include scheduling delays. They cannot identify a process, determine the exact unlock instant or rule out a new lock after the check.

**Every successful read must finish within 2,000 ms of the start of sampling.** The final poll targets 1,980 ms to leave room for the operating system to wake the observer. If the read completes beyond the deadline, a code of zero is logged as `late` and cannot pass. This also applies to the first read. The gate checks the unrounded elapsed time. Observer startup is reported separately.

After an unresolved sharing violation (32), the runner samples just that file every 250 ms for up to 32 more observations within the original ten-second diagnostic window. A different code ends the follow-up. The separate `exit-followup` rows use the original sampling origin. They cannot authorize a restart, create a checkpoint or enter a passing receipt. The installer and portable editions have no additional waiting period.

When a file remains busy at the gate, an `exit-processes` journal entry records the number of visible Studio processes matching the exact installed executable and the start and end of that check in milliseconds from the start of sampling. It runs concurrently with follow-up reads. Only the count and timings are retained. An unavailable count is marked `unknown`. A zero count cannot rule out another reader. Even a matching process cannot establish who holds a file.

### Check for other file users

If sharing code 32 or lock code 33 persists, [the diagnostic](file_users.py) asks Windows Restart Manager which applications or services are using that particular installed file. It starts after the two-second check and runs alongside the follow-up samples. The `exit-resources` journal records the file role, observation interval and counts by category. It omits paths, process IDs, application and service names and session data. The observer never requests shutdown or restart.

If a follow-up read later succeeds, `exit-resources-after` records a second snapshot of the same file. Its `firstFreeMs` field gives the first successful follow-up read relative to the start of sampling. Compare this with the second snapshot's `startedMs` and `endedMs`. Waiting for other busy files can delay that snapshot. The journal labels the aggregate counts `same` or `changed` only when both queries returned lists and the first query finished before the successful read. Otherwise the comparison is `unknown`. Identical counts could represent different processes. A successful later read leaves the original two-second refusal intact.

An empty result means Windows listed no users at query time. A category such as `service` is a lead. It cannot prove who denied exclusive access. A failed or incomplete query is `unknown`, with a numeric Windows error when available. All three outcomes leave the failed exit check unchanged. See Microsoft's [resource registration](https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/nf-restartmanager-rmregisterresources), [affected application list](https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/nf-restartmanager-rmgetlist) and [application types](https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/ne-restartmanager-rm_app_type).

### Anonymous test process comparison

In 2.33, **pre-launch comparison** appears after a later successful executable read. The same role needs a pre-launch count, a query bracketed by two sharing violations and an observation after the successful read. An unavailable or overlapping query gives **unknown**. Empty lists throughout give **no users reported**. Other comparisons describe category counts only. The observations use separate pre-launch and exit clocks. A return to idle counts proves neither ownership nor release by any particular program. The original two-second decision remains final for that attempt.

In Studio 2.34 a successful delayed read after a failed gate triggers three read-only checks, spaced 125 ms apart, after the resource snapshot. The log records actual times from the original observer and stops on the first conflict (32 or 33) or other error. See `exit-resources-after.recheck`. The controlled test holds a reader for three seconds, releases it, checks three clear reads and takes a new reader to verify detection. The gate still fails. Recurrence between samples is possible. No result identifies the lock holder or starts Setup again.

Studio 2.32 adds an idle executable count before each launch, with its own clock. After a failed gate, a separate worker can sample each still-denied file twice, at least one second apart. Treat a sample as bracketed only when another sharing denial follows the query. Neither an empty list nor a bracketed observation proves ownership. The disposable long-reader control logs idle, refused and released observations for the same file. All counts are diagnostic. No later read changes the failed decision.

Studio 2.31 also groups the reported resource users by how they match the test processes. The observer records the Python test runner, its Node driver and the Electron main process in memory while the app is open. The driver sends the Electron ID over a private pipe. For each known process, Windows supplies its [creation time](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getprocesstimes). The observer compares both ID and time with [Restart Manager's process identity](https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/ns-restartmanager-rm_unique_process). It opens no handles to processes found by the resource query.

| Field | Meaning |
| --- | --- |
| `verifiedTestProcesses` | How many known test processes had a usable creation time. |
| `matches.test` | Both identity fields matched a known process. |
| `matches.other` | The process had a time and an ID outside the recorded set. This can include helpers such as additional Electron processes. |
| `matches.uncertain` | Missing data, an unavailable test list or a matching ID with a missing or different creation time. |
| `deniedAgainMs` | First subsequent code 32 after the initial resource query ended. A null value means there was no later confirmation. |
| `matchComparison` | The counts are `same` or `changed` only with two successful, separate queries, an intervening denial and no uncertain matches. Otherwise `unknown`. |

A denial on either side of the first query cannot prove uninterrupted ownership. These counts describe the test at the time of each query. They never change the exclusive access decision.

The [Windows preflight](../.github/workflows/studio-guard.yml) checks visibility on a temporary text file. A separate process holds it open, then closes it. Look for `resource-reader` in the logs. A positive calibration reports one test match during the hold and zero after release. Exclusive reads must independently return code 32 and then zero. The separate `long-reader` fixture holds a disposable file for three seconds and records the initial and later snapshots alongside the failed gate and successful follow-up.

### Compare the three reopens

[Studio 2.27’s first Setup run](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/windows-lock-2.27.json) recorded sharing code 32 on the executable through 5,000 ms. The next read succeeded at 5,250 ms. The editor and metadata were readable immediately. The [release retry and independent check](https://github.com/fantuz/KORG-VOLCA-revival/issues/171#issuecomment-7995471946) had all three files available within 18 ms and 8 ms of exit respectively.

[Studio 2.28’s independent run](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/installations-2.28.json) found a conflict on the first launch of the previous edition, before either reopen. The executable was still busy at 4,765 ms. The first successful follow-up was at 5,015 ms. The other two files were readable at 31 ms. The process check saw zero matching Studio processes. The owner remains unknown.

[Studio 2.29's Windows diagnostics](../workstation/results-2.29.md#windows-file-locks-and-recovery) found the same symptom after an import with and without a controlled reader. Both executables were still busy at 2,750 ms and first observed free at 3,000 ms. A retry on another host became available at 4,250 ms. All three snapshots showed one console-category user. Those runs lacked a second snapshot after release.

[Studio 2.30](../workstation/results-2.30.md#two-stopped-attempts) observed two more conflicts on restart. Initial snapshots showed one console-category user and the later counts were empty. The first free reads came at 5,015 and 6,265 ms from sampling start. Those records have no process identity comparison. The replay tests use synthetic identities and cannot identify the historical readers.

In 2.31, look for **Import minus launch** in the workflow summary or `reopen-comparison` in the journal. Subtract `launch-only` from `reopen-only` and `launch-repeat` from `reopen-repeat` using `lastAvailableMs`. A positive number in both pairs means file access took longer after import in both orders. Also compare `observerDelayMs` and the raw sample times. The two reader controls come last, with Setup startup and teardown time in the sixth visit. Repeat on a second host using the [independent recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio-install-recheck.yml) with identical package digests. An unrelated reader can arrive at any point. A difference alone cannot identify the cause.

Replay the previous failures and check both controls without launching Studio or running an installer.

```console
node --test desktop/test_upgrade_exit.cjs
python -m unittest desktop.test_install_check.InstallTests.test_replay_230_sharing_windows_and_bracket_private_match_counts
python -m unittest desktop.test_locks229 desktop.test_install_check.InstallTests.test_release_snapshot_requires_confirmed_read_and_separate_intervals
python -m unittest desktop.test_install_check.InstallTests.test_replay_227_refused_reopen_and_late_release_with_unknown_process_count
python -m unittest desktop.test_install_check.InstallTests.test_replay_228_seed_lock_keeps_a_resource_hint_separate_from_the_failure
```

### What the installer checks

Setup reports which file it could not read. The **executable** runs Studio, the **editor** contains the offline app and **metadata** identifies the package. Record the role and Windows code if the problem repeats. Keep paths, profile details and full Inno logs private.

| Message or code | Next step |
| --- | --- |
| File in use · 32 or 33 | Close Studio and any app reading the installation. Wait a moment and retry once. Leave the originals in place if it still fails. |
| Access denied · 5 | Check whether your user account can access the installation and whether the target is a regular file. This code alone cannot identify a permissions problem. |
| Another Windows code | Keep the number and consult the [Windows error list](https://learn.microsoft.com/en-us/windows/win32/debug/system-error-codes--0-499-). |
| Setup exit 7 without a confirmed reason | Preparation failed. Other conditions can produce this exit. The [2.14 retry](../workstation/results-2.14.md#installation-refusal-and-retry) remains unexplained. |

For every check Setup uses [CreateFileW](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew) with read access, no sharing and `OPEN_EXISTING`. It reads the result with [DLLGetLastError](https://jrsoftware.org/inno-setup/documentation/topic_isxfunc_dllgetlasterror.htm). A missing file or path on the first attempt is expected for a fresh install. A disappearance after a conflict cannot clear that check. Windows reports whether the probe succeeded, without identifying the application holding a file.

The [hosted driver](install_check.py) extracts only [recognized decisions](guard.py) into `setup-probe` and `setup-final` events. Each lists the file role, final result, number of attempts and numeric code sequence. Zero means the exclusive read succeeded. The summary and progress journal include these records even after ordinary install failures. The driver marks missing initial evidence as `unconfirmed`. Both 2.30 and 2.31 perform two passes. The current installer must also report three complete file replacements for a successful test. Full logs stay in temporary folders on the disposable runner.

After a confirmed refusal for code 32 or 33 on a disposable test host, `setup-recheck` records up to 21 exclusive read attempts at roughly 100 ms intervals over a two-second window. `samplesMs` lists elapsed milliseconds from the start of observation after Setup exits. The last sample includes scheduling and read time. A result of `available` gives the first observed success, `still-busy` means the file stayed occupied through sampling, `late` marks a success outside the gate and `failed` stops on another error (−1 if no code was available). A successful read cannot reverse a failed upgrade or trigger an automatic retry.

### Controlled Windows readers

The [fixture](guard_fixture.py) compiles the same guard with a tiny installer that writes a single text sample. Compare the [2.15 preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50635893250/job/156244924879) and [2.16 preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50646562645/job/156278395409). Each cell is a single trial timed from the first observed sharing violation until the reader closed.

| Role | 2.15 | 2.16 |
| --- | --- | --- |
| Executable | 78 ms · accepted on attempt 2 | 78 ms · accepted on attempt 2 |
| Editor | 312 ms · accepted on attempt 3 | 297 ms · accepted on attempt 3 |
| Metadata | 906 ms · refused on attempt 5 | 906 ms · accepted on attempt 7 |

Holding each file until Setup exited produced nine code 32 results and exit 7 in 2.16. Releasing the executable immediately afterward yielded a successful first check at 203 ms, including probe startup. Releasing the editor after 250 ms gave three busy samples followed by success at 312 ms. Keeping metadata occupied produced 21 busy samples through 2,000 ms.

A directory occupying the metadata location produced code 5 on all five attempts without changing any permissions. An unlocked control succeeded on the first attempt for all three files. The test checks the original contents and the presence or absence of the sample. These injected conflicts do not establish the frequency of real locks.

The [2.17 preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50654383810/job/156302862829) added two cases. A new editor reader arrived while Setup waited for the executable. The executable became available on attempt two after a 78 ms hold. Setup then refused the editor after nine sharing violations and left the originals and destination unchanged. In a separate staggered release, the observer first obtained access to the editor at 0 ms, metadata at 313 ms and executable at 516 ms. The three files shared one observation window.

The [2.19 preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50678551169/job/156378669848) adds nine transitions using two Inno installers containing inert text. The actual guard checks the executable, editor and metadata destinations. During each upgrade, rollback and retry, one reader stays open for 120 ms, 780 ms or until Setup exits. Time starts at the first sharing marker. A blocked transition must preserve all three previous files and an independent sample project. Only after the reader closes does the test invoke a separate unlocked installation. The [receipts](../workstation/lock-controls-2.19.json) record all 20 controls. These fixtures complement the real package checks and do not replace a field trace.

The [2.18 preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50664853438/job/156335588692) held a disposable file open for three seconds. All 21 initial attempts reported code 32 through 2,016 ms. The follow-up observed code 32 at 2,266, 2,516 and 2,766 ms, then a successful read at 3,016 ms. The initial check remained failed. This controlled example cannot establish when the executable became free in the [earlier 2.17 attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50655001330/job/156311147699).

### Replaying the 4.25-second rollback conflict

In [the 2.19 Windows job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50679525457/job/156390198219), a real sharing conflict appeared after the restored 2.18 app exited. The [saved readings](../workstation/windows-rollback-2.19.json) still show code 32 at 4,000 ms, then the first success at 4,250 ms. The clock starts when the observer began sampling, 3 ms after the process exit. The identity of the reader and the exact release time are unknown.

The [2.20 preflight](../.github/workflows/studio-guard.yml) adds two controls on disposable Windows files.

| Fixture | Expected evidence |
| --- | --- |
| `reserved-during-metadata` | A metadata reader prevents Setup from finishing. The earlier files both return 32 to an independent probe during this wait. After exit 7 and reader release, all three reads succeed and the original tree is intact. |
| `portable-handoff` | The fixture upgrades, rolls back, restores a profile snapshot to a separate folder and holds the executable for a target of 4,250 ms. The original two-second observation must remain failed even when the follow-up succeeds. A second reader then takes the same file. A new portable swap must refuse before retiring the installation. An explicit retry after the second reader closes must preserve the snapshot, restored profile and modified working copy. |

The Windows ZIP **test driver** checks all three files before retiring the current folder. It repeats the check on each rename attempt within the existing ten-second budget. Only file codes 32 and 33 allow waits. The journal records the role, attempt and Windows code under `portable-probe`. A folder lock and a file lock share this budget. The ZIP itself contains no automatic updater. For manual replacement keep the original folder until the new copy and saved music have been verified.

### New readers in Studio 2.21

The portable test checks again immediately before retiring the folder, then checks both the retired and incoming files before each promotion attempt. A new conflict at either point stops the swap and records a `portable-final` refusal without restarting the wait. If the folder has already been retired, the driver attempts to put it back. It never overwrites an occupied destination. A failed restoration also fails the job.

The [Windows preflight](../.github/workflows/studio-guard.yml) adds 18 [late-reader controls](guard_fixture.py). Each method exercises every combination of executable, editor and metadata with upgrade, rollback and retry. A test-only Inno handler opens a file after preparation and before the production second check. The portable fixture opens a file on the outgoing tree just before retirement or on the candidate after retirement. No reader injection ships in the installer.

Each refusal must preserve the original application tree, external song, changed working profile and separate profile snapshot. After releasing the reader, a new attempt must install the expected tree. Rollback also restores the snapshot to a new location and checks that the retry leaves it intact. These use inert files on a disposable Windows host. The separate package jobs verify real upgrades and the deliberate busy executable at initial preparation.

Run `python -m unittest desktop.test_guard_transitions` for an offline replay. The synthetic clock checks the original probe codes and follow-up sample times. The hosted reader uses a real timer and may be observed free at a different sample. Neither control changes the two-second acceptance check.

### Placement checks in Studio 2.22

**If Setup stops while copying, do not launch the interrupted installation.** Close applications reading those files. Reinstall a complete version from a verified package before reopening your song. Keep the earlier installer and separate backups of your projects, samples and recordings until you have verified the new installation. If a portable folder name is occupied, keep the existing folder separate. Never merge two application trees.

In the [2.22 controlled run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50707593379/job/156470569268), all nine interrupted Setup copies returned [exit 5](https://jrsoftware.org/inno-setup/documentation/topic_setupexitcodes.htm). A conflict on the first file left the destination unchanged in three cases. A later editor or metadata conflict left a changed destination in six. The fixture restored a separate copy in every case. **Setup does not automatically recover that snapshot.** The distributed package contains no synthetic reader or test snapshot. These figures describe the fixture's copy order. Other installations can use a different order.

The [2.22 launcher](main.cjs) checks Windows copies before opening an editor window. The package version, editor title and desktop edition must match the launcher, and the HTML must end with the closing script, body and page tags. A mismatch or read error displays a reinstall warning and exits. Automated checks exit without a dialog. This detects some mixed installations and truncations. If the old launcher remains, files are damaged within a single edition, or Electron cannot start, the warning may never appear. The check cannot certify the whole installation.

Setup uses Inno’s [file callbacks](https://jrsoftware.org/inno-setup/documentation/topic_scriptinstall.htm) and [current filename](https://jrsoftware.org/inno-setup/documentation/topic_isxfunc_currentfilename.htm) to mark the start and completion of replacement for the executable, editor and metadata. The [parser](guard.py) records only these fixed roles. On the hosted runner, `setup-placement` distinguishes an interrupted file from a complete one. An interruption alone cannot identify a sharing violation. The driver performs a separate read after Setup exits if the earlier checks passed. An available file afterward does not reverse the failure. These markers do not make the installation atomic.

For portable upgrades the hosted driver checks the candidate’s three roles after a blocked rename and checks the promoted folder after a successful rename. A new conflict stops the attempt. If the folder already moved, the driver checks its identity before moving it back to an unused location. It restores the retired tree only if the destination is free. The `portable-placement` events report the stage and, for a blocked child, the role and Windows code. The portable ZIP itself still uses manual replacement.

**What the tests cover**

- The Windows preflight adds 18 `promotion-reader` controls using inert files. For each role on upgrade, rollback and retry, a test reader opens after the last inspection. Nine Inno runs attempt the actual file copy. Nine portable runs call the real folder rename. The reader is absent from the distributed installer.
- Each case keeps an independent application snapshot, external project, changed draft and profile snapshot. It checks recovery into a separate folder and a fresh retry after release. `originalIntact` measures the interrupted target separately from the recovered copy. A recovered copy does not imply the failed target stayed unchanged.
- Three `occupied-promotion` controls introduce another folder just as promotion starts. The driver must retain the retired installation, incoming candidate and unrelated destination independently. All copies stay inside the disposable test directory until verification ends.
- The two installation rounds use the actual releases. They check the standard upgrade path, busy executable at preparation, rollback and restart. A packaged Setup run requires all three placement markers on clean install, upgrade and retry. Its post-exit samples cannot measure the precise instant a reader released a file.

### Hosted upgrade sequence

On Windows Server 2025, one host carries out ten steps. Each step checks the source commit, run, attempt and both package digests. A digest passed through the job environment binds the handoff to the preceding step's local record, phase journal and exit log. A later installer launch also checks the installation path, shortcut, registered version, app metadata and editor digest. Two [2.13 attempts](../workstation/results-2.13.md#two-interrupted-windows-attempts) stopped reporting during rollback and retry. Separate checkpoints now distinguish the prior installer from profile restoration, and the last upgrade from the final restart and uninstallation.

| Step | Evidence on success | Watchdog | Workflow limit |
| --- | --- | ---: | ---: |
| `prepare` | Package inventory, verified previous installer and saved Project MIDI | 240 s | 6 min |
| `clean` | Clean launch, removal of app, registration and shortcut | 360 s | 8 min |
| `seed` | Old installation, saved profile and three-sample project | 300 s | 7 min |
| `busy` | Both orders of launch and import, reader controls, refused upgrade, exclusive access regained and original installation preserved | 200 s | 4 min |
| `update` | Controlled interruption after the first close and successful restart | 360 s | 8 min |
| `rollback` | Old version installed again and verified | 165 s | 5 min |
| `restore` | Verified snapshot copied into a separate profile and reopened | 220 s | 6 min |
| `retry` | Second upgrade and first opening on the recovered profile | 300 s | 7 min |
| `restart` | Restart and comparison of project, draft and checkpoint | 180 s | 5 min |
| `remove` | Uninstallation, cleanup and final receipt | 210 s | 6 min |

The [checkpoint action](../.github/actions/windows-install/action.yml) saves cumulative phase and exit logs before each subsequent step. For example, after `rollback` on attempt 1 look for `checkpoint-Windows-X64-setup-1-rollback`. If the host disappears while restoring, that artifact still identifies the last completed operation. Check the step's status and last event. An interrupted upload can leave a partial record. The artifacts expire after seven days and exclude profiles, the installer log and package bytes.

Only `remove` can write the final success receipt. Hosted staging requires all ten names in `setupSteps` in order, the busy destination evidence, six upgrade exits plus six control visits, all twelve sets of three file checks and the independent ZIP receipt. Retrying a job starts from an empty host with the same original build. Missing or altered checkpoints stop the check.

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

Windows Setup has a separate watchdog and workflow deadline for each visit. The table above includes both limits. The workflow deadline includes the checkpoint upload. Other editions retain their 12-minute check step. Each job has a 20-minute limit. If the host stops reporting, a local watchdog may be unable to record a timeout. Distinguish a missing host response from an explicit failure or timeout event. A timeout fails the check. Keep diagnostic logs separate from the success receipts. Recheck a failed package on a fresh runner and retain the earlier attempt for comparison.

Each swap checks the destination again before every rename. If the current tree is locked, the check leaves it in place. If promotion fails after retirement, the check restores the prior tree only when the destination remains free. A newly occupied destination or a blocked restore stops the swap without merging or overwriting trees. These tests operate in disposable directories that the job cleans up afterward.

## Inspect the evidence

1. Open the [Studio workflow runs](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio.yml) and choose the commit behind the release.
2. Inspect all five installation jobs. Windows produces `install-Windows-X64-setup` and `install-Windows-X64-portable`. Each job prints one compact JSON line beginning with `{"format":"studio-install/1"`. Index the records by job ID because the two Windows jobs share a runner label. Its `install-receipt.json` records the commit, version, runner, SHA-256 per package and clean launch results. The `upgrades` section ties each tested source and destination package to the draft, project and checkpoint digests, sample count, successful reopening, restart and removal. Each package must report `interruptedAt` as `after-first-close`, matching `snapshotSha256` and `restoredSha256` values and successful `rolledBack` and `retried` checks. The `verifiedExits` list must show six clean Electron process exits in order, from `seed` through `retry-restart`. The [draft stage](stage.py) rejects missing or mismatched records. Hosted staging requires exactly one Windows EXE receipt with `edition` set to `setup` and one ZIP receipt with `edition` set to `portable`. Offline checks can still read a single combined Windows receipt. Mixing formats or substituting a combined receipt for a missing job fails hosted staging.
3. Compare those digests to the single **SHA256SUMS.txt** on the [release page](https://github.com/fantuz/KORG-VOLCA-revival/releases/latest). See the [download guide](../workstation/distribution.md#check-the-download-before-opening-it) to verify your own copy.

For a local test of the receipt and failure checks, run `python -m unittest desktop.test_install_check` with Python 3.12 from the checkout root. These tests prohibit external processes and use synthetic files. The actual install job requires an explicit workflow dispatch from main on GitHub-hosted runners.

**Scope.** These are fresh CI images with existing development dependencies. They do not cover minimal Linux installations, interactive installation prompts, OS trust decisions on browser downloads, physical MIDI or audio-interface latency. Keep platform security protections enabled. Windows and Linux packages lack publisher signatures. The macOS signature provides local integrity without Developer ID or notarization. The [offline browser edition](../workstation/distribution.md) remains available if the OS blocks launch.

The checks follow [Inno Setup’s per-user mode](https://jrsoftware.org/inno-setup/documentation/topic_setup_privilegesrequired.htm), its [application identifier](https://jrsoftware.org/inno-setup/documentation/topic_setup_appid.htm), [Apple’s app installation guidance](https://support.apple.com/guide/mac-help/install-and-uninstall-other-apps-mh35835/mac) and [Ubuntu’s package manager documentation](https://manpages.ubuntu.com/manpages/jammy/man1/dpkg.1.html).

### Follow the same file between visits

Studio 2.35 records the last clear executable read after the new version restarts and after the restored version runs. Before rollback and retry respectively, the next driver checks the same installed path, performs one read with no sharing and logs the gap from the earlier sample. The checkpoint uses the local monotonic clock. A negative gap is unknown. Last clear is relative to the exit observer's start. A missing or ambiguous Setup report stays unknown. Review the associated Setup codes and exit status even when the handoff was clear. This experiment does not retry, extend the gate, identify a lock owner or replace any required installation receipt.

## Independent reader across two exits

The [Windows recovery fixture](recovery_fixture.py) launches one read-only process for the 2.35 test executable and keeps it open through two visits. Each uses its own copy of the seeded draft profile. The first launch stays idle. The second imports the saved Project MIDI. Check for two separate sharing refusals, then a new observation after that process exits. Only the controlled test creates this lock. The real installation driver retains the original two-second limit and the later diagnostic samples independently.

During every upgrade the [driver](upgrade.cjs) hashes the ordered array of sample objects, including empty slots. The seeded draft, imported performance and restarted copies must agree. The receipt includes this digest alongside the existing project, draft, checkpoint and rollback checks.
