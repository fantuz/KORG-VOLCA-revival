# Studio 2.39 · Whole show rehearsal

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Field guide](guide-2.39.md) · [Recorded results](observations-2.39.json) · [Reproduce](../DEVELOPMENT.md#studio-239) · [Implementation](https://github.com/fantuz/KORG-VOLCA-revival/pull/306)

[Pages](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044257719) runs 2.39. Windows, Linux and the offline ZIP are [temporary validation downloads](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044267756). Both Mac architectures stayed on hold. The [complete distribution](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.36.0) remains 2.36. Windows and Linux validation files are unsigned.

### Validation downloads

Sign in to GitHub for the Actions downloads. Extract the outer artifact first. [Compare the five SHA-256 values](SHA256SUMS-2.39.txt) against the files inside. The checksum file bundled with the browser ZIP covers the offline editor. Use the linked list here for the Windows and Linux packages too.

| Artifact | Files to check | Scheduled expiry (UTC) |
| --- | --- | --- |
| [Offline editor](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044267756/artifacts/18363006240) | Portable browser ZIP | 14 January 2027 |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044267756/artifacts/18360929987) | Setup EXE and portable ZIP | 7 January 2027 |
| [Linux amd64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044267756/artifacts/18362432539) | Debian package and portable tar.gz | 7 January 2027 |

## Two passes of three songs

![Set lists with an 18-bar demonstration and the saved rehearsal report available](show-2.39.png)

The picture shows a shortened interface test. It loaded a three-song set, rejected damage in song two and finished 18 bars with a title filter active. The test verified that pause, resume, cancellation by freeze and closing the panel preserve the set and the draft. The report omitted private text. The browser made zero MIDI access requests.

The [longer study](show.js) ran for 115 seconds of music. It repeated a dense, a lighter and another dense arrangement. Each song had 16 bars per pass. It applied one controller edit per song per pass to private copies, suspended the audio context for 160 ms near the midpoint and resumed. The controller sink was local. The [browser test](test_show239_ui.cjs) and [desktop smoke test](../desktop/main.cjs) invoked the same study.

All six runs received 96 bar markers in the expected order. Each scheduled 896 steps, 60 scene changes, 4,936 voices, 198 controller events and six edits. All detected a mix signal. The audio clock held still during deliberate suspension. No individual voices were late relative to their scheduled time. Edge shifted the schedule itself.

| Host and editor | Rate | Longest callback gap | Largest marker error | Shift of later steps |
| --- | ---: | ---: | ---: | ---: |
| Windows Chromium 151 on Pages | 48 kHz | 73.3 ms | 0 frames | 0 ms |
| Windows Chromium 151 offline | 48 kHz | 53.1 ms | 0 frames | 0 ms |
| Windows Firefox 153 offline | 48 kHz | 25 ms | 0 frames | 0 ms |
| Windows Edge 159 offline | 48 kHz | 558.8 ms | 0 frames | 393.833 ms |
| [Windows desktop ZIP](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044267756/job/164250941316) | 44.1 kHz | 48.9 ms | 1 frame | 0 ms |
| [Linux desktop tar.gz](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044267756/job/164250941751) | 44.1 kHz | 54.3 ms | 1 frame | 0 ms |

The error column compares each marker with its **scheduled** frame. The shift column compares the running schedule with the original score. In Edge the second downbeat arrived 1,393.833 ms after the first instead of 1,000 ms. The remaining bars preserved that displacement. The first build also shifted once in Edge, by 332.5 ms. These are individual muted software runs on different hosts. They do not rank browsers or measure physical audio latency.

Each hosted build also passed 109 Python and 672 Node tests. The separate short timing suite delivered 408 of 408 expected attacks across 54 observations on each host. Each continuous-minute Chromium run delivered all 160 markers without a restart or late voice.

### Edge startup

The [shorter follow-up](test_open239_ui.cjs) started eight fresh Edge processes on Windows and played the same opening four bars. We alternated which condition went first within each pair. Each of the four immediate starts needed one timing reset. The four delayed starts needed none.

| Time after page load | Longest scheduling gap across trials | Shift of remaining steps |
| --- | ---: | ---: |
| Start immediately | 315.9–527.0 ms | 131.833–294.5 ms |
| Wait 1.5 seconds | 30.4–40.4 ms | 0 ms |

On this machine it helped to open the editor before the performance and give the page time to settle. Check the number of timing resets during a muted rehearsal. This small headless sample cannot establish a universal delay, a cause or the behavior of visible Edge with a real audio interface.

### Firefox marker correction

Firefox rendered the mix and scheduled all 4,936 voices in the [first build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53042958250) but reported **0 of 96 markers**. A three-bar test reproduced the failure at seven buffer lengths from 1 to 256 samples. The source was receiving its buffer before the marker was written. [PR #307](https://github.com/fantuz/KORG-VOLCA-revival/pull/307) populates the sample before assigning it. The same seven tests then returned all three markers. A [regression test](test_show239.cjs) takes a copy at assignment to protect that order. Use the corrected build linked above. The evidence file retains the initial failure separately.

The [web compatibility run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044273804) passed its deployed-site checks in Chromium, Firefox and WebKit. The separate hosted Firefox recording probe returned **unavailable** with zero observations in both modes. Local Windows Firefox and Chromium each recorded six of six attacks in Live and Balanced in both orders. The full show and the recording probe exercise different paths.

## Scene changes after a stall

[Transport replay](transport239.cjs) · [Source traces](timing-2.36.json) · [Timer investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/57)

The scheduler started at each archived Intel cursor, replayed the wake times and then continued with 12 ms callbacks through two scene changes. We tracked the cursor after each step and rendered the mix, original drum and replacement drum separately in a 48 kHz offline context. Step 47 uses a modeled 153.832 ms cost. Its position within the original callback is unknown.

| Preserved step | Control with early reads disabled | Early reads enabled |
| --- | --- | --- |
| 3 | One restart moved the target from 500 ms to 581.044 ms | Original target, no restart |
| 47 | Nine late voices with the delay first, three spread out, one with the delay last | Zero late voices in all three placements |
| 53 | Nine late voices | Zero late voices |

Each placement included a control, an early read and edits 5, 6, 7 and 12 ms before the hit. The first two edits kept only the original drum. The latter two played only the replacement. A tap on the mixed channel alone could not have distinguished these cases. These replays use software clocks. They establish behavior under the injected conditions and cannot establish a change in Mac timing.

## MONOTRIBE reconnection

[Receiver model](../monotribe/restart239.cjs) · [Browser reconnect test](../monotribe/test_reconnect235_ui.cjs) · [Open clock issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/289)

At pulses 215 and 239 we compared clock loss, deliberate Stop and cable removal on ports with and without cancellation. For removal, the model either retained the queued messages or discarded them. Two controls started a fresh note of the same pitch immediately, ignoring the deadline. Both new notes were cut short. In 16 guarded cases the new note sustained for the full test window. Three needed a 17 ms wait. One deliberate Stop sent a safety release before an uncancellable release already in the queue. Both releases were counted.

**Seven simulated unplug cases required a manual release at the receiver.** A disconnected port cannot confirm whether the old note ended. The guard recognizes the same port ID in the same session. It cannot identify a renamed port by its hardware or confirm driver behavior. Reconnect stays manual. Four browser cases covered internal and external clock with each cancellation option. Reselecting a port sent nothing before a new start.

During a separate two-second browser stall on Pages, an open gate at pulse 215 on a port without cancellation remained active for 2,005.61 to 2,009.11 ms after the last pulse. A release already queued at pulse 239 on that type of port arrived after 16.895 to 21.295 ms. With queue cancellation available the simulated watchdog acted after about 252 to 274 ms. These 12 observations come from a simulated receiver. The pending-gate problem remains open.

## Windows recovery

[Windows preflight and recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044270750) · [Fixture](../desktop/recovery_fixture.py) · [Lock investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)

One controlled reader kept the previous Setup executable busy through launch, project reopen, reopen and launch. Each run recorded 21 sharing errors and refused at the two-second limit. After the reader closed, the fixture repeated the same four visits on fresh profiles. Each gave three clear reads. A new controlled reader produced sharing error 32 on the next check in all four visits, followed by three more clear reads when it closed. All prior refusals, the executable and project stayed intact. The separate late-reader test narrowed one release to 6,891–6,906 ms after the first check. The original refusal still stands.

Both portable and Setup recovery tests used distinct volumes. They rejected reuse of partial files and interrupted profile copies, kept the working files and snapshots and verified the restored digest. Both reopened the saved project, draft, checkpoint and three samples. The controlled reader explains these tests only. It does not identify the owner of earlier intermittent locks.

### Three independent Setup trials

The [original Windows Setup job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044267756/job/164254137827) refused to continue after the previous 2.36 executable exited. The first independent recheck hit the same restriction earlier, during an ordinary project reopen without a deliberate reader. Clean installation passed before the upgrade checks. All three runs used the same 2.39 installer and revision.

| Windows runner | Stage | Outcome |
| --- | --- | --- |
| [Original](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044267756/job/164254137827) | Reopen after the busy-destination control | Refused. Last busy at 6,734 ms, first clear at 6,765 ms. |
| [First recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53045600491/job/164255388438) | Repeated project reopen | Refused. Last busy at 6,719 ms, first clear at 6,750 ms. |
| [Second recheck](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53045938616/job/164256536131) | All twelve exits | Passed on fresh installation, interrupted upgrade, rollback, retry and removal. |

Both refusals recorded 21 sharing errors on the executable. The editor and metadata were immediately readable. During both conflicts the Windows resource query counted one console application outside the verified test set. The count returned to zero once the executable was available. This correlation does not identify the lock owner. Both failures remain in the evidence and the two-second limit is unchanged. The Windows portable, Linux DEB and Linux tar.gz checks passed on their original jobs.

The three successful installation receipts cover four desktop files. The [verification script](check_release239.cjs) also checks the offline ZIP. Its 212 internal checksums matched and it rebuilt byte for byte on Windows and Linux. The Studio editor in each inspected archive matched Pages. MONOTRIBE matched the published file in the desktop archives. The offline ZIP replaces four navigation links with local paths.

## Instrument preservation

[Recovery and replay](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53044259507) · [Synthetic tests](test_show239.cjs) · [Research](../recovery/research.md)

The saved three-song show round-tripped byte for byte. Ten interrupted restores per song rolled back before a clean retry. The virtual Bass, Keys, Beats, Kick, original FM and both MONOTRIBEs retained their independent records. In disposable profiles on Pages and locally, the selective backup trial applied Bass data and MONOTRIBE B records, ran again with an undo point present and recovered the original archive bytes.

The MEMORY sections of KORG’s [Keys](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) and [Bass](https://cdn.korg.com/us/support/download/files/c8dc45a2465c108921a3bfbcf71e6386.pdf#page=1) manuals separate working sequences and eight saved slots. The original [MONOTRIBE manual, p. 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) lists three startup choices under Global step 5. An unlit indicator selects initial data, blinking selects the saved sequence and steady selects the demo. Check the revision before using this interpretation. A familiar power-on pattern cannot by itself establish the saved state. Physical backups, controller contents and hardware restoration remain unverified.
