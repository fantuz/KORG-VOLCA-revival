# Studio 2.26 · Synth motion and timing results

[Play Ribbon Relay](https://fantuz.github.io/KORG-VOLCA-revival/#ribbon) · [Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Download Studio 2.26](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.26.0) · [Timing data](timing-2.26.json)

Choose **Load**, then **Play**. Stop and choose **Monotribes → Synth motion**. Select B, lower one volume pad, and draw a CC 74 curve. Close the panel and listen for the change. **Undo** reverses a single drag. [The motion guide](native.md#edit-synth-motion) explains how arrangement automation takes priority and when an edited grid disables an original take.

![Ribbon Relay showing eight pad levels and a 24-point brightness curve in the Studio motion editor](synth-motion-2.26.png)

## What survived the round trip

A saved Ribbon Relay project retained four Flux takes, twelve drum rows and four motion rows. The embedded Project MIDI reopened exactly, with 310 note events in the music tracks. A separate [full-capacity check](../recovery/test_monotribe_motion.cjs) retained 12,288 controller points on 16 rows. Changing the last point isolated scene H, unit B, CC 74 and step 8. [Compare your own copies](../recovery/monotribe_motion.md) before discarding anything.

[Input calibration](../monotribe/calibration.md) in Live shifts the recorded time of notes, bends and CCs independently from output correction. Neither offset changes the incoming clock. The browser tests used simulated ports with duplicate names and replacements. No physical latency correction can be inferred from them.

## Linked playback under load

Two [local 40-loop runs](../monotribe/rehearsal.md) and a third on the published site completed **480 turns** without a wrong unit, missed audio block or echoed clock. Internal playback includes a Flux overdub. External playback changes tempo, records CC 11 and loses clock during another take. Continue starts on B with a cached 180 BPM buffer while the worker prepares 192 BPM. On Pages, the first requested MIDI attack after Continue was 4.3 ms from the target.

| Published site | Turns | Audio handoff p95 / peak, ms | MIDI attack p95 / peak, ms | Longest near-silence, ms |
| --- | ---: | ---: | ---: | ---: |
| Internal | 64 | 0.417 / 0.792 | 5.029 / 5.220 | 0.042 |
| External | 64 | 12.833 / 14.063 | 8.792 / 10.167 | 0.042 |
| Continue | 32 | 6.229 / 7.021 | 7.521 / 9.054 | 0.042 |

The simulated external source itself delivered some pulses up to 14.097 ms late. These values include browser scheduling. They describe simulated MIDI and the audio graph. They cannot measure an interface, a speaker, an instrument or the wiring of either retrofit.

## Studio on the four build hosts

The 192 short trials recorded all 1,600 expected attacks. They compare the packaged desktop engine and Chromium on the same hosted machine. Each trial uses one scheduling mode. The counts combine Live, Balanced and Stage. Windows and Linux ran both package formats. Each row’s final column uses **Live only** and estimates time from action to first audio in the recording. Different engines and run order can affect the result.

| Runner and log | Trials | Attacks / expected | Late voices | Restarts | Peak residual, ms | Live median to audio, ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Apple silicon · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675072) | 18 | 136 / 136 | 0 | 0 | 0.289 | 213.45 |
| [Apple silicon · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675072) | 18 | 136 / 136 | 0 | 0 | 0.289 | 204.41 |
| [Intel Mac · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675498) | 24 | 256 / 256 | 0 | 0 | 0.295 | 178.01 |
| [Intel Mac · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675498) | 24 | 256 / 256 | 20 | 1 | 160.907 | 165.2 |
| [Windows · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675486) | 36 | 272 / 272 | 0 | 0 | 0.295 | 69.45 |
| [Windows · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675486) | 18 | 136 / 136 | 0 | 0 | 0.295 | 72.05 |
| [Linux · Desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675698) | 36 | 272 / 272 | 0 | 0 | 0.295 | 67.1 |
| [Linux · Chromium](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675698) | 18 | 136 / 136 | 0 | 0 | 0.295 | 68.05 |

**Intel Mac** had one late Balanced voice in a reference trial. A sustained Live trial had 19 late voices and a restart in Chromium. The packaged desktop app met the voice deadlines in its short trials. A single hosted comparison cannot predict performance on a physical Mac.

**Correction after reviewing the original job log.** The longest Live callback gap (571.8 ms) came after the overrun and still left 207.208 ms for step 44. Step 41 had already lost at least 414.025 ms during voice setup and step 42 entered late. The Balanced miss was the first Bass attack. See the [source readings](mac-stalls-2.26.json) and [2.27 replay](mac-timing-2.27.md).

### One-minute runs

The dense arrangement contains 5,504 voices. Each Mac browser also ran a lighter reference arrangement. The final column subtracts elapsed audio time from elapsed wall time. A positive difference means the audio clock advanced more slowly. Even when all markers are present, that difference can matter for sync.

| Host | App | Load | Attacks / expected | Late voices | Restarts | Largest gap, ms | Peak residual, ms | Wall minus audio, ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Apple silicon | Electron | dense | 160 / 160 | 0 | 0 | 112.2 | 0.285 | 524.9 |
| Apple silicon | Chromium | dense | 160 / 160 | 0 | 0 | 106.3 | 0.285 | 370.9 |
| Apple silicon | Chromium | reference | 160 / 160 | 1 | 0 | 242.4 | 157.515 | 1459.3 |
| Intel Mac | Electron | dense | 160 / 160 | 0 | 0 | 317 | 0.295 | 1806.6 |
| Intel Mac | Chromium | dense | 160 / 160 | 0 | 0 | 611.8 | 0.295 | 1726.7 |
| Intel Mac | Chromium | reference | 160 / 160 | 0 | 0 | 365.7 | 0.249 | 1483.7 |
| Windows | Chromium | dense | 160 / 160 | 0 | 0 | 41.1 | 0.295 | 8.4 |
| Linux | Chromium | dense | 160 / 160 | 0 | 0 | 39.2 | 0.295 | -0.7 |

The Apple silicon Chromium reference run had a 242.4 ms gap and a late probe at step 107. The two Intel Mac dense runs finished more than 1.7 s behind wall time despite capturing every marker. Track [clock drift](https://github.com/fantuz/KORG-VOLCA-revival/issues/170#issuecomment-7983262228) and [scheduler gaps](https://github.com/fantuz/KORG-VOLCA-revival/issues/57#issuecomment-7983214580) separately. Repeat on your own audio path before a live set.

## Build and installation evidence

[Build sources](https://github.com/fantuz/KORG-VOLCA-revival/commit/02ca7b37d406f9946ebf263dbc25e851bb24462f) · [Builds and installation checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727) · [Extra Apple silicon check](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51273491738) · [Installation receipts](installations-2.26.json) · [Web compatibility](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270996879) · [Recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270997035)

Each build host ran 79 Python and 515 Node tests. The first web comparison expected a 2.25 page title. The [version correction](https://github.com/fantuz/KORG-VOLCA-revival/commit/8912599a8acceb533b17c4bfdce2ba2796e21f35) keeps historical checks intact and requests 2.26 for the new comparisons. It changes tests and recovery notes only. The standalone editor and Pages passed the stable web suite in Chromium 151, Firefox 153 and WebKit 26.5. Checks included the Evening set, mobile layout, editing, undo and redo, reload, MIDI and a stereo WAV with non-silent samples. The deployed Studio, restore rehearsal and MONOTRIBE Live pages matched local SHA-256 values. Twelve targeted workflows also passed on the published site. The extracted 188-file ZIP passed the motion editor, input calibration and project exchange checks after the test was corrected to open the local studio.html file explicitly.

The macOS 26 runner built and launched the Apple silicon app. GitHub left the separate installation request queued for nearly twelve minutes. A fresh **macOS 15 Apple silicon** runner [verified the original disk image](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51273491738/job/158383692694) against SHA-256 and checked out the exact build source. No package was rebuilt. The independent receipt records the workflow revision separately from the tested revision. The original [macOS 26 installation](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158378163369) then completed too. Both operating systems passed. The Mac clock tests above used macOS 26 on Apple silicon and macOS 15 on Intel. The provisional fallback was cancelled before any draft was created. The [first staging attempt](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158385905109) verified all packages but GitHub denied the release request. The release tag points directly to the tested source. [Retrying staging](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158386494975) reverified all six packages but received the same HTTP 403 when creating the draft. The workflow shows a failed release step. The maintainer CLI handled publication after local verification of the unchanged artifacts, installation checks and browser ZIP.

The installer checks use temporary projects. They cover clean launch, upgrading from 2.25, interrupting the test driver after closing the application, rolling back, retrying, restarting and removing the package. They check the project, recovery draft, checkpoint and sample data. They do not reproduce a power failure during a filesystem write.

Keep a separate copy of the original simulator set and project. [Windows and Linux packages lack publisher signatures. Mac builds use ad hoc signing without notarization.](distribution.md) Use the browser edition if your system declines a package. No firmware was installed and [independent instrument recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) remains unverified.
