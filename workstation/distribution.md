# Shipping Volca Revival Studio 0.7

## One portable package

Extract `Volca-Revival-Studio-0.7-portable.zip` and open **studio.html**. The same HTML runs in a desktop browser on Windows, macOS or Linux. Try a current Chromium-based browser first. Press Play, edit a note and save a project to a writable folder. Keep your projects outside the extracted package.

The ZIP contains the browser edition. It includes no operating-system installer, bundled runtime, device firmware or manufacturer files. The music and controls work offline. Source links in the [handbook](README.md) may open GitHub. The target platforms below describe the test plan. A build on one platform cannot establish compatibility with all three.

**MIDI files and physical ports have separate requirements.** Importing and exporting a MIDI file needs no device permission. [Live Web MIDI](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/requestMIDIAccess) depends on browser support, a secure context and permission. Leave live ports off for a software-only session. [AudioWorklet](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet) recording also requires a secure context. If the browser restricts either feature on local files, keep the editable project and try a supported browser or a trusted local origin. Do not lower browser security settings.

## Build and verify

From a clean public checkout with Python 3.10 or later, run the following commands.

```console
python -m workstation.bundle
python -m workstation.package
```

The [packager](package.py) compares the root [studio.html](../studio.html) with the generated page. It takes a fixed list of public documents and rewrites links for the extracted folder. It never scans user project folders. A different page or edited handbook produces a new candidate under `build/releases/studio-0.7/<ZIP SHA-256>/`. A repeat build checks existing bytes and refuses to replace a different asset.

- The ZIP has one top-level folder. `START-HERE.txt`, the handbook, these notes, the MIT license and credits accompany the page.
- `manifest.json` lists the version, entry point, byte lengths and SHA-256 values of the six payload files. The internal `SHA256SUMS.txt` also covers the manifest.
- The external `SHA256SUMS.txt` covers the ZIP. Compare this digest with the copy supplied through a trusted release channel. A checksum by itself cannot identify the publisher.

Use the candidate folder for the first check and the extracted folder for the second. On Linux run `sha256sum -c SHA256SUMS.txt` in each. On macOS use `shasum -a 256 -c SHA256SUMS.txt`. In PowerShell, run the same block in each folder.

```powershell
Get-Content -LiteralPath .\SHA256SUMS.txt | ForEach-Object {
    $expected, $name = $_ -split '  ', 2
    $actual = (Get-FileHash -LiteralPath $name -Algorithm SHA256).Hash
    if ($actual -ne $expected) { throw "Checksum mismatch for $name" }
}
```

Sorted names, normalized UTF-8 line endings, fixed ZIP metadata and uncompressed entries make the same input reproducible without depending on a compression library. Compare the ZIP hashes across the build matrix before promoting an asset. Keep release binaries under ignored `build/` and attach only reviewed artifacts to the matching release.

## Proposed desktop packages

Keep the portable ZIP as the baseline. For musicians who want a desktop application, pilot a pinned Chromium runtime with Electron using the same public Studio page. This puts one browser engine under test across platforms. It adds download size, third-party notices and an ongoing runtime update commitment. Follow [Electron’s security guidance](https://www.electronjs.org/docs/latest/tutorial/security), keep the renderer isolated and sandboxed, load bundled content only and request MIDI solely on a user action. Verify permission handling on each packaged runtime before advertising live MIDI.

An alternative smaller Rust launcher could embed the page and serve only that page on loopback for the user's installed browser. It would still depend on browser capabilities. Test port cleanup, a second launch and project reopening from disk. Avoid relying on local browser storage across changing origins.

The naming and checks below follow [recordbox](https://github.com/fantuz/recordbox/blob/main/README.md) for per-platform instructions, [prolink](https://github.com/fantuz/prolink/blob/main/README.md) for target-specific archives and [OpenTheremin-Bridge](https://github.com/fantuz/OpenTheremin-Bridge/blob/main/.github/workflows/release.yml) for the installer matrix. These are proposals for future CI jobs. No native packages are produced by the 0.7 packager.

| Target runner | Proposed assets, with VERSION replaced by the release number | Check on that platform |
| --- | --- | --- |
| Windows x64 | `Studio-VERSION-windows-x64.zip` and `Studio-VERSION-windows-x64-setup.exe` | Launch the extracted program, install and uninstall the signed application, retain saved projects |
| macOS Apple Silicon | `Studio-VERSION-macos-arm64.dmg` | Mount, copy the signed and notarized app, launch on Apple Silicon |
| macOS Intel | `Studio-VERSION-macos-x64.dmg` | Repeat on Intel hardware and verify architecture |
| Linux amd64 | `studio_VERSION_amd64.deb` and `Studio-VERSION-linux-amd64.tar.gz` | Check installation and removal on a clean supported Debian-family desktop and launch the portable copy separately |

## Release checks

1. On each runner, check out the same revision and pin the toolchain. Run the [project](test_project.cjs), [sound](test_sound.cjs) and [MIDI](test_midi.cjs) tests, regenerate the portable package and compare hashes.
2. Test the **extracted** page with network access blocked. Pass its path to `node workstation/test_browser.cjs` with Playwright installed. Check playback, repeated and changed scenes, mute, undo, project reopening, MIDI files and nonempty WAV output. Test denied device access and simulated disconnection independently.
3. For future signed builds, launch each actual package from a clean user profile. Repeat the musical checks, reopen a version 1 project and exchange a version 2 project across platforms. Record the CPU, OS, runtime version and any skipped checks. Virtual ports can test routing. Report physical hardware separately.
4. Consolidate platform results and third-party notices, then compute a combined `SHA256SUMS.txt` over the final signed artifacts and portable ZIP. Stage a draft release. Identify untested platforms explicitly and publish only after review.
