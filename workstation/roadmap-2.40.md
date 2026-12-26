# Studio 2.32 to 2.40

[2.33 field guide](guide-2.33.md) · [2.32 measurements](results-2.32.md) · [Tracking issue #283](https://github.com/fantuz/KORG-VOLCA-revival/issues/283) · [Release checklist](../desktop/RELEASE.md) · [2.32 field guide](guide-2.32.md)

These are proposed milestones. Use each release's measurements to decide whether to keep, adjust or revert an experiment. Dates remain open. The web editor and packaged clients share the same application.

| Version | Outcome for the player | Evidence for the decision |
| --- | --- | --- |
| 2.32 | Prepare dense openings, protect notes after rests, inspect overdub clock gaps and record save evidence. | Pair 2.31 and 2.32 on both Mac architectures. Replay both archived stalls, test 25 and 50 ms clock queues, protect old timelines and compare Windows resource counts. |
| [2.33](guide-2.33.md) | See where time went between Play and the first signal. | Investigate the [extra desktop wait](https://github.com/fantuz/KORG-VOLCA-revival/issues/286) and repeat dense starts on independent hosts. Report cold and warm percentiles, uncertain taps, preparation and late voices separately. Recheck [recording](https://github.com/fantuz/KORG-VOLCA-revival/issues/56). |
| 2.34 | Keep the next scene on the beat after a missed callback. | Replay the worst paired traces and sweep scene, loop and edit boundaries. Count missing and duplicate attacks, maximum displacement and [clock loss](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) independently. |
| 2.35 | Diagnose clock interruptions across an entire set. | Exercise [overdub revisions](https://github.com/fantuz/KORG-VOLCA-revival/issues/280), restart, Stop, port loss and reconnect in both clock directions. Compare cancellable and ordinary ports and keep diagnostics anonymous. |
| 2.36 | Recover work after a blocked upgrade. | Repeat the [Windows lock checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) across installations. Retain failed receipts, use a clean retry and compare project, sample and checkpoint digests after rollback. |
| 2.37 | Compare evidence across MONOTRIBE recordings. | Flag conflicting event labels at overlapping ranges, retain independent A/B uncertainty and verify old, mixed and reordered timelines. Keep original sources private. |
| 2.38 | Review preservation coverage across the instrument collection. | Rehearse export, selective restore and rollback with synthetic Bass, Keys, FM, Beats, Kick and both MONOTRIBE records. Explicitly list missing regions and unverified hardware assumptions in [recovery research](../recovery/research.md). |
| 2.39 | Rehearse an entire show through interruptions. | Run longer set lists under load with automation, scene changes, MIDI removal and audio suspension. Compare Pages, offline and desktop on the same fixtures. Publish raw counts and failures. |
| 2.40 | Decide readiness for live performance and preservation. | Compare with 2.32 and the previous release in both orders. Require matching editors, seven downloads with checksums, six desktop install and rollback checks, old project imports and documented timing limits. Identify any hardware claims still awaiting physical tests. |

For every round, compare the same project and engine on the same machine before pooling runs. Show all attempts and sample counts. If a measurement cannot distinguish host noise from a regression, repeat it on another host and record the uncertainty. A missed marker cannot be offset by a faster median. Hardware loopback, independent flash readback and restoration require separate evidence. Nothing on this roadmap authorizes writing to an instrument.
