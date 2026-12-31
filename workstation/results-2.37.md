# Studio 2.37 · Timing, MIDI and Windows recovery

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Guide](guide-2.37.md) · [Example and screenshot](overlap-2.37.md) · [Measurements](observations-2.37.json) · [Verification](check_release237.cjs)

**Web and offline revision [70b4ea1](https://github.com/fantuz/KORG-VOLCA-revival/commit/70b4ea118c6730e036cd25db11461eede188333b).** This includes the [initial implementation](https://github.com/fantuz/KORG-VOLCA-revival/pull/301) and [a correction to open a closed observation panel](https://github.com/fantuz/KORG-VOLCA-revival/pull/302). The latter changed one line in the bundled editor and left the timing implementation unchanged.

Both Intel and Apple silicon runners were held back. No current Mac result is available. [2.36 remains the latest complete release](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.36.0). The [Windows and Linux packages](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53032825707) are temporary validation artifacts. Windows binaries lack a publisher signature. No new stable tag or partial release was created.

## Intel stalls and local edit timing

The [trace test](test_studio237.cjs) replays the recorded callback gaps, audio margins and queue depths from [2.36](timing-2.36.json). It reconstructs the prior window and upcoming score. Each new opportunity reads just one chord. The test also invalidates the opportunity at a changed cursor, loop, launch, route, restart, mute or recording.

| Recorded Intel Live step | Window in force | Time remaining at new read | Time remaining at last archived poll |
| --- | --- | --- | --- |
| 3 | 75 ms | 76.080 ms | −69.044 ms |
| 47 | 208 ms | 364.437 ms | 114.822 ms |
| 53 | 208 ms | 269.578 ms | −55.501 ms |

Step 47 reached the original scheduler before the deadline, then late voices appeared during setup. An earlier read gives the mixer additional time. A sufficiently long interruption can still use it all. For a local replacement of an occupied drum hit on each of the three steps, 7 and 12 ms of lead succeeded while 5 and 6 ms were deferred. Those tests exercise the decision and dispatch paths. They cannot measure whether a physical instrument sounded on time. Stage retains the 400 ms wait and 100 ms first lead while preparing dense local starts.

## Moving the drum within the chord

The [paired driver](browser_pair237.cjs) used muted Windows Chromium 151.0.7922.34. At each revision it ran the 2.36 editor against 2.37 in both orders, with a fresh browser process per start. The same drum on lane index 17 was called first or eleventh in a twelve-voice opening. Both versions used the same test hook and a fixed 44 ms lead, including prepared starts. Production can still choose 36 ms after warm-up. These numbers cannot be used to compare the two production leads.

Each cell below is a median of two starts on the corrected revision and its paired baseline. Signal time runs from Play to the first estimated output signal. The last column measures how much time remained when the final voice was set up. All numbers are in milliseconds.

| Start | Drum call | Signal 2.36 / 2.37 | Drum setup 2.36 / 2.37 | Last voice margin 2.36 / 2.37 |
| --- | --- | --- | --- | --- |
| Cold | First | 210.29 / 226.99 | 1.50 / 2.00 | 41.33 / 40.00 |
| Cold | Eleventh | 221.54 / 211.09 | 0.25 / 0.30 | 41.33 / 38.67 |
| Prepared | First | 51.84 / 51.69 | 1.50 / 1.45 | 38.67 / 36.00 |
| Prepared | Eleventh | 51.97 / 51.69 | 0.20 / 0.25 | 37.33 / 33.33 |

All 32 starts across the two studies were measurable. No opening voice was late. No eleventh call exceeded 0.3 ms. Moving the drum forward made its own call longer on this machine. Cold results changed direction between conditions, so there is no basis to reorder the shipping voices or claim improvement on Intel Macs.

## Clock progress and hosted playback

The two paired studies include eight dense Live minutes on Windows Chromium. All 1,280 markers arrived with no late voice, restart or activation of the new early-read condition. The narrowest margin was 1.5 ms in the initial 2.37 study. The final pair of 2.37 minutes had minima of 24.167 and 25.833 ms. The largest unchanged audio reading in the latter two runs lasted 9.2 ms. During the longest advancing interval, 46.1 ms elapsed while audio advanced 48 ms. The [record](observations-2.37.json) retains adjacent polls. Browser clock precision and worklet scheduling affect the measurements.

The [corrected build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53032825707) ran these short reference, dense, Stage and sustained tests. Each operating system had its own hosted machine. The tests cover two desktop package passes and a Chromium pass on each host.

| Host | Engine | Trials | Markers | Worst callback gap | Minimum margin |
| --- | --- | --- | --- | --- | --- |
| Windows | Electron | 36 | 272/272 | 22.5 ms | 21.976 ms |
| Windows | Chromium | 18 | 136/136 | 22.0 ms | 24.000 ms |
| Linux | Electron | 36 | 272/272 | 31.3 ms | 24.000 ms |
| Linux | Chromium | 18 | 136/136 | 22.9 ms | 24.000 ms |

There were no unmatched markers, late steps, late voices or restarts in these 108 trials. Separate dense Chromium minutes delivered 160/160 markers on each host. The short tests in the [initial build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53032340549) also delivered 816/816. That build failed during Windows installation.

[Web compatibility](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53032828883) passed on the deployed site in Chromium, Firefox and WebKit, including Evening set, reload, MIDI file exchange and a non-silent 295,470-frame WAV. Both hosted Linux Firefox timing probes timed out while resuming the audio context, before any marker. Windows Firefox 153.0 and Chromium each delivered 24/24 markers across two alternating reference pairs. Prefer Chromium for rehearsal until real-time playback has been checked on the intended computer. Offline WAV rendering and a successful interface check cannot establish real-time performance.

## MONOTRIBE MIDI and preservation

A [65 ms stall sweep](compare_clock232.cjs) ran in muted Chromium at 192 BPM. The control changes only the queue target. An independent worker observes timestamped messages. Requested delays from the scheduling pass are approximate, so actual queued milliseconds are included. Each row represents one trial per queue. The first and second numbers always correspond to 25 and 50 ms targets.

| Requested offset | Actual queued ms | Resynchronizations | Worst observed Note Off delay in ms |
| --- | --- | --- | --- |
| 0 ms | 20.315 / 42.728 | 1 / 0 | 5.899 / 5.831 |
| 3 ms | 19.140 / 35.742 | 1 / 1 | 5.176 / 6.542 |
| 6 ms | 4.462 / 40.404 | 1 / 1 | 5.919 / 6.367 |
| 9 ms | 16.548 / 44.468 | 1 / 0 | 7.047 / 11.010 |
| 12 ms | 19.177 / 45.373 | 1 / 0 | 5.803 / 10.282 |

All ten injected edits survived export. The worker counted 245 attacks and 245 releases with the shorter queue, 242 of each with the longer queue, zero held notes and zero pending sends at collection. A release delay is measured from its requested timestamp, including worker timer overhead. The longer queue had fewer rejoins and a larger worst release delay. One pair at each offset is insufficient to choose a new default.

The [live Stop tests](../monotribe/test_release237.cjs) cover retained future attacks, already scheduled releases, retriggers, cancellation failure and detach. Incoming-clock loss remains separate. During a two-second pause a simulated output without cancellation and with a pending release waited up to 2,007.41 ms after the last pulse locally. [Hosted trials](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53032796144) measured up to 2,003.71 ms in that case. The guarded trials delivered around 257 ms. Physical ports remain unverified.

Offline and Pages rehearsals each ran 64 master, 64 follower and 32 Continue turns. Neither had missed samples, wrong turns or clock echoes. Each preserved Flux, both controller edits and the partial take at clock loss.

The [four-clip exercise](overlap-2.37.md) passed on Pages and locally, including closed controls, cancelling a pending change and a saved round trip. [Recovery research](../recovery/research.md) covers acidtribe v43 page selection and clock multiplication. A component digest still leaves 57,344 decoded Bass bytes outside the comparison. No hardware was read, written or restored.

## Windows locks and installed applications

| Run | Observation |
| --- | --- |
| [Independent recovery](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53032344393) | 62 controlled preflight cases. A newly opened reader after a clear exit forced both prior 2.36 packages to refuse replacement with Windows error 32. App, profile and project survived. Fresh retries and cross-drive restore checks passed. |
| [Initial Setup](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53032340549/job/164214043922) | The prior executable stayed busy after a repeated reopen. The upgrade stopped. Linux and Windows portable passed. |
| [Same installer on a new Windows host](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53033397988/job/164215184208) | The prior executable stayed busy after the first launch. The upgrade stopped again. |
| [Corrected editor build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53032825707) | Setup, portable ZIP, DEB and tar.gz all passed. The 12 Setup exit checks each saw all three files available on the first read. |

Both unplanned refusals occurred on the prior 2.36 executable. Each recorded 21 sharing violations in the two-second gate. Later sampling saw error 32 at 6,766 ms and success at 7,016 ms, followed by three clear reads. That bounds the observed transition to a 250 ms interval. It does not establish an exact lock duration. A [Restart Manager query](https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/nf-restartmanager-rmgetlist) counted one [console application](https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/ne-restartmanager-rm_app_type) outside the three tracked process identities during both conflicts. Idle and later counts were zero. The query cannot identify the lock owner. Both refusals stand. The one-line panel correction has no known connection to the later successful upgrade.

Each successful final package completed interruption after first close, restart, rollback to 2.36, retry, another restart and removal. The checks verified saved projects, draft, checkpoint, three samples and matching snapshot and restore digests. They do not simulate a power failure during a disk write.

## Reproduce and verify

Run `node workstation/check_release237.cjs` at the evidence revision. See [reproduction commands](../DEVELOPMENT.md#studio-237) for the live experiments. The final hosted build passed 662 JavaScript tests and 105 Python tests. Local Python validation included ten additional preservation checks.

The [deployed editor and simulator](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53032794722) matched the checkout by SHA-256. All five local validation downloads matched the package receipts or offline digest. Independent archive inspection matched both HTML pages inside the Windows ZIP, DEB and tar.gz. The browser ZIP reproduced byte for byte, including all 210 listed entries. Its simulator substitutes four local links for online navigation. The installed Windows Setup contents were checked on the hosted runner.

[Open questions and 2.38 priorities](../ROADMAP.md#proposed-studio-238-priorities) · [Tracking issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)
