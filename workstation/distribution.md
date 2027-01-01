# Volca Revival Studio · Downloads

**Start with the browser ZIP** for offline use without an installer. Verify it, extract the folder, then open **studio.html** in a current desktop browser. Use **Save project** to keep your music outside that folder. The [handbook](README.md) explains playback, editing and export.

[Open Studio 2.51](https://fantuz.github.io/KORG-VOLCA-revival/) · [FM Solo](https://fantuz.github.io/KORG-VOLCA-revival/fm-solo.html) · [BEATS Solo](https://fantuz.github.io/KORG-VOLCA-revival/beats.html) · [VOLCA Keys Solo](https://fantuz.github.io/KORG-VOLCA-revival/keys-solo.html) · [Bass Solo](https://fantuz.github.io/KORG-VOLCA-revival/bass.html) · [MONOTRIBE Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Playing guide](guide-2.51.md)

Use the [latest published release](https://github.com/fantuz/KORG-VOLCA-revival/releases/latest) for all platforms. The table below is pinned to 2.51. While validation is in progress the previous [2.50 packages](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.50.0) remain available. The desktop builds are unsigned or ad hoc signed. Mac builds are not notarized.

<!-- studio-downloads -->
| Platform | Download | Getting started |
| --- | --- | --- |
| Desktop browser | [Offline ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51-portable.zip) | Extract and open **studio.html** |
| Windows x64 | [Installer (EXE)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-windows-x64-setup.exe) | Install for your account |
| Windows x64 | [Portable ZIP](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-windows-x64.zip) | Extract and run the app |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-macos-arm64.dmg) | Drag Studio to Applications |
| macOS · Intel | [Intel DMG](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-macos-x64.dmg) | Drag Studio to Applications |
| Linux amd64 | [Debian package (DEB)](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/volca-revival-studio_2.51.0_amd64.deb) | Install on Debian or Ubuntu |
| Linux amd64 | [Portable tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/Volca-Revival-Studio-2.51.0-linux-amd64.tar.gz) | Extract and run the app |

[SHA-256 checksums](https://github.com/fantuz/KORG-VOLCA-revival/releases/download/studio-v2.51.0/SHA256SUMS.txt) · [How to verify a download](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.51.0/workstation/distribution.md#check-the-download-before-opening-it)
<!-- /studio-downloads -->

**Desktop builds lack publisher signatures.** Windows and Linux builds are unsigned. macOS uses local ad hoc signatures without Developer ID signing or notarization. If your system blocks a desktop build, keep its protections enabled and use the browser edition. [Issue #13](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) tracks signing.

## Check the download before opening it

1. Get **SHA256SUMS.txt** for the same release through a trusted channel. Find the line for the exact filename. Keep this list outside the extracted folder.
2. In the download folder, run the appropriate command below, substituting your filename. Compare all 64 hexadecimal characters with that line. Capitalization can differ. Stop if the entry is absent or the digest differs. A match confirms file integrity against the list. It cannot establish the publisher’s identity.
3. For the **browser ZIP**, extract it and enter the folder containing `studio.html`. There is a second **SHA256SUMS.txt** inside. Use the last column to check all 232 entries in 2.51, 230 in 2.50, 226 in 2.49, 225 in 2.48, 224 in 2.47, 223 in 2.46, 222 in 2.45, 221 in 2.44, 220 in 2.43, 218 in 2.42, 216 in 2.41, 214 in 2.40, 212 in 2.39, 211 in 2.38, 210 in 2.37 or 209 in 2.36, including `manifest.json` and the offline MIDI, loopback, rendering and LMMS guides. This list covers the extracted files only.

| System | Check one download | Check extracted browser files |
| --- | --- | --- |
| Windows PowerShell | `Get-FileHash -Algorithm SHA256 -LiteralPath .\Volca-Revival-Studio-2.51-portable.zip` | Run the block below |
| macOS | `shasum -a 256 Volca-Revival-Studio-2.51-portable.zip` | `shasum -a 256 -c SHA256SUMS.txt` |
| Linux | `sha256sum Volca-Revival-Studio-2.51-portable.zip` | `sha256sum -c SHA256SUMS.txt` |

```powershell
$entries = Get-Content -LiteralPath .\SHA256SUMS.txt -ErrorAction Stop
if (Test-Path -LiteralPath 'guide-2.51.md') {
    if ($entries.Count -ne 232) { throw "Expected 232 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.50.md') {
    if ($entries.Count -ne 230) { throw "Expected 230 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.49.md') {
    if ($entries.Count -ne 226) { throw "Expected 226 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.48.md') {
    if ($entries.Count -ne 225) { throw "Expected 225 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.47.md') {
    if ($entries.Count -ne 224) { throw "Expected 224 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.46.md') {
    if ($entries.Count -ne 223) { throw "Expected 223 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.45.md') {
    if ($entries.Count -ne 222) { throw "Expected 222 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.44.md') {
    if ($entries.Count -ne 221) { throw "Expected 221 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.43.md') {
    if ($entries.Count -ne 220) { throw "Expected 220 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.42.md') {
    if ($entries.Count -ne 218) { throw "Expected 218 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.41.md') {
    if ($entries.Count -ne 216) { throw "Expected 216 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.40.md') {
    if ($entries.Count -ne 214) { throw "Expected 214 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.39.md') {
    if ($entries.Count -ne 212) { throw "Expected 212 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.38.md') {
    if ($entries.Count -ne 211) { throw "Expected 211 checksums" }
} elseif (Test-Path -LiteralPath 'guide-2.37.md') {
    if ($entries.Count -ne 210) { throw "Expected 210 checksums" }
} elseif ($entries.Count -ne 209) { throw "Expected 209 checksums for 2.36" }
foreach ($entry in $entries) {
    $expected, $name = $entry -split '  ', 2
    $actual = (Get-FileHash -LiteralPath $name -Algorithm SHA256 -ErrorAction Stop).Hash
    if ($actual -ne $expected) { throw "Checksum mismatch for $name" }
    Write-Output "OK $name"
}
```

The browser ZIP includes [Librarian](../recovery/librarian.md), [slot coverage](../recovery/coverage_map.md) and [FM inventories](../recovery/fm_slots.md) in addition to the Studio controls. For offline comparisons, open **restore.html**, **keys.html**, **fm.html** or **replay.html** in the extracted folder. The native apps include Librarian and a local **MONOTRIBE Live** window. In the browser ZIP, open **monotribe.html** to use Live. Use files to exchange projects between the editors. The other four companion pages are separate browser tools.

The extracted guides include [A/B rehearsal and metronome](rehearsal.md), [set lists](setlist.md) and [XY pad](pad.md), each with a screenshot.

## Browser support and upgrades

**Studio Web 2.51** covers the Pages and offline editors, project and set files, MIDI file exchange, rehearsal and software audio in current desktop browsers with the required capabilities. Use current desktop Chrome or Edge over HTTPS for [live MIDI](live.md). Firefox is also suitable for file playback. A browser can open MIDI files without access to a MIDI device.

| Workflow | What to check |
| --- | --- |
| Projects and sets | Try [Evening set](https://fantuz.github.io/KORG-VOLCA-revival/#evening), edit a song and reopen a saved copy. The [browser suite](test_stable_web.cjs) also checks a narrow layout, undo, redo, reload and Project MIDI. |
| Private backups | In Librarian, run all 13 trials. Keep the downloaded archive and its SHA-256 in separate trusted locations. Reopen the file using the original digest in a new tab and [preview the changes](../recovery/restore_previews.md) before restoring. Studio accepts both archive versions. Live takes and set lists need separate files. |
| Playback and WAV | Web Audio powers playback. OfflineAudioContext powers WAV renders and A/B loops. Chrome, Edge, Chromium and Firefox rendered a non-silent mixed-meter WAV in Windows tests. The Windows Playwright WebKit runtime passed file checks and showed the missing-audio notice. This does not certify Safari or mobile devices. |
| Recording and external equipment | AudioWorklet is required for live takes. Keep the tab active. Save exported audio if you need the exact samples again. Physical MIDI timing, modified outputs and the full range of DAW importers remain unverified. |

**Before upgrading**, use Save project and Save set in the old version, then download any takes. Keep the original files. The Pages site, offline files and desktop app may use separate storage. Open a copy of each saved file in 2.51 and verify its name, bar count, tempo changes and set order. Version 2.51 opens older songs and sets. Sample clips and edited patches require 1.7 or later. Timing preferences are session-only. See [draft protection](README.md#keep-your-work).

For the Windows portable ZIP, extract to a fresh directory. Quit all Studio windows before moving either folder. If a file is still in use, leave the previous copy intact and retry once the app has exited.

**For an in-place update from 2.35**, close Studio first. Use the same account, package type and installation location. On Windows run Setup for that account. For a DEB, use the usual package manager upgrade. On Mac replace the whole app bundle in Applications. For portable Windows or Linux extract to a new folder and keep the old folder until your projects reopen. Avoid mixing program files. Launch Studio, inspect the existing draft and local checkpoints before loading a different song, then reopen a saved copy and restart once. A different profile or computer may have no previous draft.

**If an update stops**, leave the old files and backups intact. If Windows Setup stopped while copying, reinstall a complete version before opening Studio. Use the [independent recovery checklist](../desktop/install_check.md) if the launcher is damaged. Save new work separately. **To roll back**, use the matching [previous stable 2.35 release](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.35.0) with a separate account or browser profile and pre-upgrade copies. For portable packages use a separate folder. A program downgrade alone does not restore a profile. Never overwrite your only copy. Controller lanes, the backup envelope and instrument records retain the 2.2 formats. Keep exported [mapping presets](automation.md) and [history lists](../recovery/archive_history.md) for Studio 2.5 or later. Keep [SYNC worksheets](../recovery/tribe_sync.md) with multiple cycles and routing plans for 2.7 or later. Save the preferred automation lane before closing the dialog. Keep local checkpoints and exported files separately.

## Build and test boundaries

The desktop app runs the same bundled editor with background timer throttling disabled to support switching to a DAW. This can increase CPU and battery use. A close warning protects unsaved work. Sleep and resume request a transport stop and MIDI disconnect. Save projects and recordings before closing or sleeping. Physical power transitions and receiver behavior still need hardware checks.

[Monotribe SYNC worksheets](../recovery/tribe_sync.md) with global ACTIVE STEP lights require 2.29. Use 2.30 for a selected part and [recording comparisons](guide-2.30.md). Use 2.31 for [recording timelines](guide-2.31.md). Use 2.32 for save and startup annotations and [2.33 for saves in progress](guide-2.33.md). [2.34](guide-2.34.md#event-order) groups events by source without changing stored observations. [2.35](guide-2.35.md#continuous-footage) separates footage across cuts with optional segment names. [2.36](guide-2.36.md#save-evidence) adds record readiness in timeline format 5. Opening earlier worksheets does not import current observations into the older snapshot. Keep the source file if sharing with older versions.

The [upgrade rehearsal](../desktop/install_check.md) uses the previous public 2.35 package. After a clean installation check, a disposable user profile is saved with the application closed. A controlled interruption after the new app first closes is followed by a return to 2.35, verification of the restored draft, three samples, checkpoint and separate Project MIDI, and a fresh upgrade. No process kills the installer mid-write. Power failure, interactive prompts and migration of personal profiles remain untested. Each package is downloaded onto a separate runner from the build machine. Windows checks the default per-user installer and Start menu entry. Both Mac jobs launch the copy in Applications after ejecting the DMG. Ubuntu registers the Debian package and checks the launcher. Windows and Linux also test their portable archives. Each test compares the installed editor to source and rechecks a saved Project MIDI file after removal. These hosted checks do not reproduce an end user's first download, browser quarantine, publisher reputation or automatic discovery of an existing personal profile.

The 2.51 launch check opens Librarian on a clean profile and checks seven instruments. It creates a temporary in-memory backup, checks the digest and three comparison sections, then runs all 13 virtual trials and ten interruption and rollback tests. It checks the FM performance panel, controller editor, 16 restore choices and a separate authenticated round trip. It also verifies passphrase migration, a controller-only MIDI import, six instrument comparisons, encrypted inspection, offline file histories, controller presets, take comparison controls and timing matches. Intel Mac runs four sustained timing pairs in each application, alternating Live and Balanced first. Reversing a generated FM bank must flag the 16 changed voice links. The draft must stay unchanged and MIDI access disabled. The editor also aborts one generated checkpoint transaction, verifies its earlier state and checks a clean retry.

The launch check also verifies all thirteen output profiles are present and renders Prism Circuit after a Project MIDI round trip. Each launch compares Live and Balanced with four reference pairs and two dense pairs, plus two dense Balanced and Stage pairs and one [sustained](load.md) Live and Balanced pair. It runs an FM2 note pair, a Bridge pitch message and the Live and Balanced timing modes against simulated ports. It also renders a four-step loop across 3/4 and 7/8 twice. It requires an audible signal in 26,460 stereo frames at full speed and 52,920 at half speed. It checks the beat crossing into bar 2, opens Evening set through the main file handler, checks its CSV including the *Cloud Atlas* row, reopens a set with four bar cues and checks an XY pad pitch.

From the repository root, run `python -m desktop.release` to check the download tables. With the checked-in companion pages, run `python -m workstation.bundle` then `python -m workstation.package`. The [portable builder](package.py) writes the ZIP and a single-archive checksum under `build/releases/studio-2.51/<ZIP SHA-256>/`. It uses a fixed file list and checks the generated page before packaging.

The [manual workflow](../.github/workflows/studio.yml) targets Windows 2025 x64, macOS 15 Intel, macOS 26 or 15 on Apple Silicon and Ubuntu 22.04 x64. The [desktop builder](../desktop/pack.py) checks Electron 45.7.0 against pinned SHA-256 digests. It launches the extracted Windows ZIP, mounted macOS image and both extracted Linux packages. On the disposable GitHub Windows runner it also installs, launches and removes a per-user copy. The optional [verification step](../desktop/stage.py) requires matching browser ZIP digests from all four runners and checks the desktop asset list before preparing one checksum list and a linked table for all platforms.

The [desktop launch test](../desktop/main.cjs) checks renderer isolation, 23 parts, a Project MIDI round trip across 3/4 and 7/8 with a tempo change within a step, Type 0 export at 960 PPQ, a non-silent WAV, a six-instrument session ZIP and the 32-message local loopback. It also checks range merging controls, roll timing, route review, a plain and encrypted comparison and a synthetic SYNC handoff. It runs muted with device access disabled. **Physical MIDI ports and hardware timing remain untested.** MIDI files work offline. [Live Web MIDI](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/requestMIDIAccess) depends on runtime support, a secure context and permission. No package includes a firmware updater.
