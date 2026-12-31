# Studio 2.40 · MONOTRIBE Solo and three sets on stage

[Play Solo](https://fantuz.github.io/KORG-VOLCA-revival/solo.html) · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Playing guide](guide-2.40.md) · [Measurements](observations-2.40.json) · [Reproduce](../DEVELOPMENT.md#studio-240)

**2.40 is available on the web.** The Windows, Linux and offline editions below are temporary validation builds. Both Mac runner types stayed paused. [2.36](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.36.0) remains the latest complete distribution. Hardware MIDI delivery, speaker latency, sound matching and physical restoration are unverified.

## Validation downloads

Sign in to GitHub, extract the outer artifact and [verify the five inner files](SHA256SUMS-2.40.txt). The desktop builds are unsigned. Keep the existing installation and project backups until any upgrade has been verified.

| Download | Contents | Scheduled expiry in UTC |
| --- | --- | --- |
| [Offline web edition](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050587350/artifacts/18364144210) | Portable ZIP with Studio, MONOTRIBE Live and Solo. Extract it and open `solo.html` to play. | 14 January 2027 |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050587350/artifacts/18364718139) | Installer and portable ZIP | 7 January 2027 |
| [Linux amd64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050587350/artifacts/18363709919) | Debian package and portable tar.gz | 7 January 2027 |

The [build and installation run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050587350) used [7085d7a](https://github.com/fantuz/KORG-VOLCA-revival/commit/7085d7afbcc4d5b9180584035d8fa9ddb5fad0f4). The three HTML files matched Pages in all three desktop archives. The offline ZIP uses local navigation links in both instruments. All 214 member hashes matched and the ZIP rebuilt byte for byte. The installer digest matched its installation receipt. Each platform passed 109 Python and 677 Node tests. The [earlier build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53049845019) predates the Solo input fix. Its measurements are kept separately.

## MONOTRIBE Solo

[![Solo with Amber bass selected and the A2 key held](solo-2.40.png)](https://fantuz.github.io/KORG-VOLCA-revival/solo.html)

Select **Amber bass**, hold **A** and turn down **Cutoff**. Slowly raise **Peak**. The [sound model and measurements](../monotribe/solo.md) cover the filter, glide, envelopes, modulation and differences from an MS-20. This standalone instrument works without starting a transport. It accepts input only. The sequencer and MIDI output controls remain in [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html).

The interface tests used synthetic ports, played a key and ribbon, checked pedal, pitch bend and drums, changed the input ID, saved and reloaded a patch and rejected damaged data. Chromium and Firefox produced audio at a muted destination. Five viewport widths from 320 to 1,160 pixels fit. A first attempt could select an input while the voice was still starting. [#311](https://github.com/fantuz/KORG-VOLCA-revival/pull/311) orders those steps.

Each [timing test](../monotribe/test_solo_timing_ui.cjs) injected 16 isolated Note On and release pairs at 48 kHz. A silent tap measured the first sample above threshold relative to the running context clock, plus a separate return to silence. All tests below captured 16 attacks and 16 releases. At least nine attacks in every test shared the input timestamp's render frame. Clock granularity can hide delays within a block. This excludes controller, operating system and physical output latency.

| Engine | Test | Largest observed onset offset |
| --- | --- | ---: |
| Chromium 151 | Windows, local | 0.042 ms |
| Edge 159 | Windows, local | 0.042 ms |
| Firefox 153 | Windows, local / Pages | 10.708 / 10.667 ms |
| Firefox 153 | Hosted Linux, [isolated job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53051702770/job/164275419152) / [main](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53052246682/job/164277218221) | 0.042 / 21.333 ms |

Preliminary Chromium and Edge probes peaked at 0.042 and 10.667 ms. The first local Firefox probe did not complete. On hosted Linux, Firefox stayed in standby [twice](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050594108) without a sound device. Sharing a silent sink with the rest of the tests then caused the [short recorder timeout](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53051206503) to occur before the clock was ready in two runs. [#313](https://github.com/fantuz/KORG-VOLCA-revival/pull/313) gives Solo's Firefox checks their own Linux machine. The other browsers retain their previous audio setup and timeout assertions.

## Three sets and nine songs

The [older project comparison](test_projects240_ui.cjs) opened all three songs from the 2.32 Evening set in 2.32, 2.39 and 2.40, then reversed the editor order on the same Windows machine. Each time it changed the title and tempo, saved through the UI, changed the draft and reopened the download. All 18 reopened projects matched. Corresponding downloads were byte-identical. The separate set-list UI check finished 27 bars across three lists. The 18-bar case checked cancellation, unchanged project data, private field omission and rejection of damage in song two.

The [long rehearsal](show.js) repeats a three-song fixture in forward, reverse and forward order. It spans 172.5 seconds of music, 1,344 steps, 90 scene changes, 7,404 voices and 297 controller messages. The local receiver saw 99 edited controller values at song and scene boundaries. Each song also had a future edit. The audio clock stayed still during two 160 ms pauses just before markers 2 and 49. No controller messages went to devices.

**All ten runs in the table received all 144 markers in order, with no duplicates, late voices or schedule shifts.** The marker tap also records the offset from its scheduled audio frame. A minus sign means the marker arrived early. Elapsed time includes pauses and setup.

| Rehearsal | Elapsed | Largest timer gap | Largest marker offset |
| --- | ---: | ---: | ---: |
| Windows Chromium, local | 173.442 s | 86.3 ms | 0 |
| Windows Firefox, local | 173.390 s | 46.0 ms | 0 |
| Windows Edge, local | 173.409 s | 396.2 ms | −5.333 ms |
| Chromium, offline ZIP during overlapping tests | 215.208 s | 221.4 ms | −21.333 ms |
| Chromium, Pages during overlapping tests | 211.142 s | 216.8 ms | −2.667 ms |
| Chromium, offline ZIP alone | 173.311 s | 53.9 ms | 0 |
| Chromium, Pages alone | 173.349 s | 56.9 ms | 0 |
| Firefox, separate repeat | 173.297 s | 34.0 ms | 0 |
| [Windows desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050587350/job/164271716948) | 173.088 s | 47.0 ms | −2.902 ms |
| [Linux desktop](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050587350/job/164271716476) | 173.056 s | 62.5 ms | +0.023 ms |

The concurrent runs were incidental load. Their slow wall clocks warrant further testing, even though no markers went missing. In a preliminary Chromium run on an earlier editor, marker 25 arrived 1,280 frames early (26.667 ms). Both earlier desktop runs had a maximum error of one frame. These pilot results remain in the data. On each final build host, the 54 shorter Electron and Chromium tests measured 408/408 attacks and a separate one-minute Chromium test measured 160/160. Neither test replaces a full live session with external gear.

## Edge startup

**Prepare opening** increases the lookahead from 230 to 950 ms for the first second of a fixed rehearsal. It keeps the same 180 ms lead to the first downbeat. Normal live editing retains its existing scheduling window.

The [paired trial](test_edge240_ui.cjs) opened a fresh Edge process per take, alternated order and played four bars across two sets with two scene changes. The table counts runs where Studio moved the remaining score because a deadline had already passed.

| Edge 159 | Short queue | Prepared | Observed shift with short queue |
| --- | ---: | ---: | ---: |
| Windows local, visible | 3/4 | 0/4 | 223.167–562.500 ms on shifted runs |
| Windows local, headless | 4/4 | 0/4 | 393.833–503.167 ms |
| Six hosted Windows jobs, headless | 0/24 | 0/24 | None |

One local headless control also had a 128-frame marker discrepancy. The benefit varied by machine. This test measures scheduling after startup, so it cannot establish faster physical response to a key press. See [#57](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and [#170](https://github.com/fantuz/KORG-VOLCA-revival/issues/170).

### Standard transport still needs work

The separate [recording benchmark](test_benchmark.cjs) bypasses the whole-show queue. On Windows, each of Firefox and Edge recorded 24/24 attacks across Balanced → Live and Live → Balanced. Firefox had no restart. The **first Edge Balanced take restarted once** after a 626.2 ms timer gap before step three. The largest timing residual was 462.091 ms. The remaining three Edge takes had no restart. Use the full-show results only for fixed rehearsals.

The [earlier hosted Firefox recorder](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53051702770/job/164275419352) stopped while waiting for audio to resume, before either mode had measured a probe. That optional result was unavailable even though the web interface suite passed. The workflow now runs the recorder with Solo's isolated silent output and requires captured attacks in both orders.

## MONOTRIBE reconnection

The [simulated receiver](../monotribe/restart239.cjs) tested an outstanding gate or queued release, with and without cancellation, retained or discarded events and a returning output under either the original or a new ID. A successful cancellation request leaves delivery uncertain. The last known deadline follows a lost port even if its replacement has a new name.

| Cases | Truncated new notes | Cases needing manual release |
| --- | ---: | ---: |
| Original 16 guarded cases | 0 | 7 |
| Eight disconnects with same ID | 0 | 5 |
| Eight disconnects with changed ID | 0 | 5 |

The original matrix retained one duplicate release. Nine original and 12 expanded cases waited 17 or 250 ms. All six expanded immediate-restart controls cut the new note short. All four browser route checks passed. A receiver that lost its Note Off can still be holding the old sound after the deadline. Stop, check the instrument, clear held notes there and deliberately reselect the output. Solo's local panic cannot silence external hardware. [#289](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) remains open.

## Windows recovery

The [Setup](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050587350/job/164275077548), [portable](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050587350/job/164275077610) and [Linux](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050587350/job/164275077561) jobs passed clean installation, an interrupted upgrade from 2.36, rollback, retry, reopen and removal across four packages. Snapshots matched after restore. All 12 Setup exit observations reported the executable, editor and metadata available on the first read.

The [separate lock tests](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53050590760) held the 2.36 executable during four exits. Each stopped at the existing two-second limit with 21 sharing errors. A controlled reader produced one anonymous console count in each case. Four ordinary repeats returned zero. An independent reader could still acquire a lock after three clear reads.

| Controlled release target | Last busy | First clear |
| ---: | ---: | ---: |
| 6,735 ms | 6,718 ms | 6,750 ms |
| 6,750 ms | 6,734 ms | 6,765 ms |
| 6,890 ms | 6,860 ms | 6,891 ms |

In both Windows editions a second reader took the lock immediately before staging the application. Recovery reported sharing error 32, kept verified music and the snapshot, and copied no executable. A separate cross-drive restore on fresh destinations reopened the project, draft, checkpoint and three samples. These controlled results do not identify the owner in either [2.39 refusal](results-2.39.md#windows-recovery). [#171](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) remains open.

## Instrument preservation

The [private review](guide-2.40.md#review-records-without-replacing-the-draft) reopened a set with seven instrument records, reported unknown or conflicting coverage and rejected a swapped MONOTRIBE alias. Keep working sequences, saved memories and observed startup behavior separate. The [manual review](../recovery/research.md) adds Kick controls outside motion recall, Beats motion settings and the original FM program bank. [Recovery checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53051189215) used software fixtures only. Keep both units' recordings private. No instrument was read, modified or restored.
