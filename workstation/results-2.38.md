# Studio 2.38 · What the checks show

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Field guide](guide-2.38.md) · [Measurements](observations-2.38.json) · [Reproduce](../DEVELOPMENT.md#studio-238) · [Implementation](https://github.com/fantuz/KORG-VOLCA-revival/pull/304)

The [web build](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037260673) is on 2.38. The [complete release](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.36.0) stays at 2.36. Both Apple runner types remain on hold. No Mac run, partial release or draft was requested.

## Seven independent instruments

[See the example in Studio](rehearsal-2.38.png) · [Run the local test](test_practice238_ui.cjs)

The example covers Bass, Keys, Beats, Kick, original FM and two MONOTRIBEs. Each unit was tested separately, selecting both virtual music and that unit's records. All seven runs verified ten rollbacks and an uninterrupted retry. The virtual rig has 58 sequence slots. The report separates recorded, partial, conflicting and unknown slots, including unresolved working state. A recorded entry is an observation, never proof of full device coverage.

In Chromium, both the local editor and the published site opened a synthetic backup, checked all 13 trials, selected Bass data and MONOTRIBE B records and downloaded the report. The conflict stayed with B. The song and checkpoint display stayed unchanged and no MIDI access was requested. A separate legacy-file test kept newer records. The example shows why a camera cut on A and an unknown page and changed multiplier on B cannot justify a common conclusion.

The extended browser test also verified the exported file against its digest, **applied the selection** in a disposable profile, then ran the example again with a real undo point present. After Undo, the exported workspace matched the original bytes on both the published site and local editor.

The [new third-party audio description](https://github.com/rikardrapp-art/acidtribe/blob/5a66544e2c813bf5c0acc3c8ded719f91b0b3c4a/README.md#L51-L76) explicitly lacks a hardware test. The [offline case](../recovery/research.md) leaves four gaps even when startup and the second component have evidence. Repeating the Bass comparison matched only the last 8,192 decoded bytes of 65,536. A complete WAV match and an independent hardware restore remain unverified. No hardware was accessed.

## MONOTRIBE MIDI

[Reproduce the receiver trial](../monotribe/scene_receiver_ui.cjs) · [Incoming clock issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/289) · [Recovery tests](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037262576)

The sender lost its incoming clock during a two-second main-thread stall. The table measures the last simulated Note Off on a separate worker, relative to the last pulse. Each cell has three runs on Windows Chromium. The queue reading comes from the worker at the start of the stall.

| State at loss | Queue remaining | Local delivery | Pages delivery |
| --- | ---: | ---: | ---: |
| Held note with cancellation, pulse 215 | 249.8–250.0 ms | 253.2–262.2 ms | 253.3–261.1 ms |
| Final hit with cancellation, pulse 239 | 249.6–249.9 ms | 252.0–262.7 ms | 251.4–260.5 ms |
| Held note without cancellation, pulse 215 | Empty | 2,006.1–2,006.6 ms | 2,006.3–2,006.9 ms |
| Final hit without cancellation, pulse 239 | 15.8–16.1 ms | 17.3–23.4 ms | 17.4–21.8 ms |

The final hit already had a release scheduled. A sustained note without cancellation had none. It remained exposed for the whole stall, even though the local audio stop was around 250–254 ms. A deliberate Stop is a separate test. Worker delivery cannot prove physical MIDI receipt.

In a separate sending-clock test, each queue target ran three times at each of 0, 3, 6, 9 and 12 ms after a scheduling pass, at 192 BPM with a 65 ms pause. All 30 edits survived export. Each worker finished with matching attack and release counts, no pending messages and no notes held.

| Target | Median queue at pause | Clock resynchronizations | Median interval spanning stall | Longest worker delay after a requested release |
| --- | ---: | ---: | ---: | ---: |
| 25 ms | 15.682 ms | 15/15 | 78.016 ms | 6.483 ms |
| 50 ms | 37.866 ms | 13/15 | 77.829 ms | 18.875 ms |

Both uninterrupted trials occurred at the zero offset with about 48 ms already queued. More lookahead did little for the other offsets and the largest worker delay was higher. Keep the existing output policy until more evidence is available.

## Archived Intel stalls

[Muted renderer](render_stalls238.cjs) · [Original traces](timing-2.36.json) · [Stall investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/57)

These are 48 kHz offline renders in Chromium using three sequences of Intel Mac poll readings. The control withholds the early-read candidate on the same editor. Each run creates real synthetic voices and a separate one-sample marker for the final voice. Times below are marker displacement from sample 24,000. A marker measures dispatch in the model. It is independent of the mixed channel's limiter delay.

| Step | Control marker delay | Late voices in control | Early marker delay | Late voices with early read |
| --- | ---: | ---: | ---: | ---: |
| 3 | 3,315 samples | 7/7 | 0 | 0/7 |
| 47 | 1,873 samples | 1/9 | 0 | 0/9 |
| 53 | 2,665 samples | 9/10 | 0 | 0/10 |

Step 47 still had 114.822 ms at the final poll. To model the archived 39.010 ms miss, the test charges 153.832 ms to the last setup. That placement is hypothetical. At step 3 the control raised a restart request. The isolated renderer still dispatched the late chord to measure the exposure, so this is not a full transport replay.

In twelve additional renders with separate healthy callbacks, replacement at 5 or 6 ms left the old hit intact. At 7 or 12 ms the mixer retired the original and queued the replacement. No click was simulated inside a blocked callback. All 18 local results matched the deployed editor.

## Local paired starts

Windows x64 Chromium 151, fresh muted profiles, two observations per cell in opposite version orders. Times are median milliseconds from Play to the measured software signal. The fixed lead is a test hook. The normal prepared condition keeps the regular instrument order.

| Version | Cold, drum late, 44 ms | Cold, drum early, 44 ms | Prepared, late, 44 ms | Prepared, early, 44 ms | Prepared, normal 36 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2.37 | 192.092 | 201.742 | 51.792 | 51.842 | 44.042 |
| 2.38 | 191.942 | 195.442 | 51.842 | 53.292 | 43.942 |

All 240 opening voices in the completed study were on time. An earlier attempt stopped at a file identity check when the checkout changed during the run. Its nine completed starts are retained separately and excluded from the balanced comparison. The sample is too small to choose a new order or infer an Intel Mac improvement.

The four dense minutes ran in 2.37, 2.38, 2.38, 2.37 order. Each delivered 160/160 markers without late voices or restarts. The longest callback gaps were 41.3, 41.0, 39.3 and 45.2 ms. The longest gaps with an unchanged audio clock reading were 9.1, 9.1, 9.0 and 9.2 ms. The trace keeps neighboring readings. No physical round-trip latency was measured.

## Windows locks

[Windows preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037287874) · [Tracking issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/171)

An independent reader held the previous executable open through launch, reopen, reopen and launch. Each exit produced 21 code 32 reads and remained refused. A new check after the reader closed saw all three files clear. Separate portable and Setup runs refused a reacquired reader and verified an independent retry. Both cross-drive restores matched snapshot digests, preserved the interrupted copy and reopened with the expected project, draft, checkpoint and three samples.

The controlled late reader targeted 6,890 ms. The last sharing violation at 6,859 ms and first available read at 6,890 ms bracket the transition within 31 ms. The new 25 ms sampling target applies only to failed sharing checks between 6.5 and 7.25 seconds. The two-second gate remains unchanged. This reader was deliberately introduced. The owner of the earlier [2.37 refusals](results-2.37.md) is still unknown.

The regular 2.36 to 2.38 Setup job tested the same launch, reopen, reopen, launch order. It saw all three monitored files available on the first read at each of twelve exits. No unexpected sharing refusal occurred during this run.

## Validation builds

The [Windows and Linux run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037285248) exercised 667 JavaScript and 107 Python tests on each host. Eleven additional local checks covered published evidence and record comparisons. All four packages passed installation, launch, an interruption after first close, restart, rollback to 2.36, retry, a second restart and removal. These trials preserve a synthetic project, draft, checkpoint and three samples. The interruption is a controlled application exit. It cannot model a loss of power midway through a disk write.

| Host | Short Electron and Chromium markers | Chromium minute | Longest short / minute callback gap | Late voices / restarts |
| --- | ---: | ---: | ---: | ---: |
| [Linux x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037285248/job/164227954891) | 408/408 | 160/160 | 28.7 / 31.4 ms | 0 / 0 |
| [Windows x64](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037285248/job/164227955050) | 408/408 | 160/160 | 24.8 / 30.4 ms | 0 / 0 |

The largest absolute alignment residual in those trials was 0.295 ms. Local Windows Chromium and Firefox each also delivered 24/24 reference markers across two runs with opposite playback mode order. These results measure internal synthetic signals.

The [hosted web check](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037290739) passed its deployed-site checks in Chromium, Firefox and WebKit on Linux. Its separate Firefox timing observation timed out in both Live and Balanced with zero probes. Exclude those two observations from all timing comparisons. Its Chromium renderer matched all 18 local results and its twelve incoming-clock trials reproduced the delayed sustained releases without cancellation.

The [build and install run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037285248), [web check](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037290739), [Windows preflight](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037287874), [recovery run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037262576) and [initial Pages deployment](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/53037260673) together ran 15 jobs on Ubuntu or Windows. The release staging job was skipped. Neither Mac architecture entered the matrix.

The four desktop packages matched their installation digests. The offline ZIP reproduced byte for byte and all 211 internal checksums matched. The editor and simulator embedded in the Windows portable ZIP, Linux DEB and tar.gz matched Pages. The offline simulator substitutes four local navigation links. Setup was checked by installing it on the Windows runner. The editor, simulator and restore lab on Pages matched the merged sources by SHA-256.

Run `node workstation/check_release238.cjs` at this evidence revision to check the recorded counts, rollback receipts and file identities. [Next priorities](../ROADMAP.md#proposed-studio-239-priorities) focus on a complete show through interruptions.
