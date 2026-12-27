# Studio 2.35 · Starting a set and reconnecting MIDI

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.35.0) · [Release tracking](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)

## Starting a set

For the shortest wait on stage, open the MIDI panel, find the playback test and use **Warm up** before Play. Compare a fresh launch with the same song prepared. Keep the output, timing mode and first chord the same. A prepared result excludes the time spent warming up.

On a fresh Live start with eight or more attacks, Studio can stop waiting after 24 ms of audio time when two consecutive polls track the running clock and the voice reserve is ready. The 44 ms scheduling lead stays intact. A late or flat poll breaks the streak. Record and routed MIDI do not use the shortcut.

The [paired test](../desktop/mac235.cjs) alternates the order of the two editors and spreads two and four measurement inputs across the run. Compare prepared chords at the same actual 36 or 44 ms lead. The dry signal and output have independent thresholds. The extra inputs observe the compressor and meter. For each tap count, the [observer](../desktop/signal235.cjs) compares the next [audio frame](https://www.w3.org/TR/webaudio-1.0/#dom-audioworkletglobalscope-currentframe) with the previous block end. Its report includes the count, maximum absolute difference, first eight discrepancies and how many came after the dry crossing. A quiet input, missing channel and counter jump are separate observations. A long delay before the first block cannot appear as a jump between blocks.

Minute studies keep the first and last four scheduler polls, biggest callback gap and both extremes of divergence between elapsed time and audio progress. Zero progress counts only intervals of positive elapsed time. These observations measure software clocks. Use a physical loopback for end-to-end latency.

## Scene changes

Chain two different busy scenes, let them play and edit a step near the start of the second scene. Review timing and edit history. A count of early reads shows how often Studio scheduled extra steps. The adjacent count shows edits deferred on those steps. One edit can be deferred because the step was too close or could no longer be replaced. The counts alone cannot show that waiting longer would have made the edit succeed.

* Live can read the third busy step up to 288 ms ahead during a dense passage.
* Balanced can extend its 512 ms window up to 640 ms for that step after a 40 to 112 ms callback interval with four or more future steps. It also allows 112 ms on sparse steps 9 to 16 when the queue is empty and the previous callback was at least 16 ms ago.
* A queued launch, loop boundary, external route, armed writing or Stop cancels the extra scene allowance. Edit as early as possible. Stop still silences scheduled local voices.

## Reconnect MIDI

In MONOTRIBE Live, **reconnect** beside a name means a port with the same identifier, name and manufacturer has returned and the displayed name is unique. Treat that as a hint. Verify your interface and channels before choosing it again. Matching labels cannot identify the instrument behind an adapter.

1. Check the receiving instrument for held notes. If its output disappeared, delivery of releases is unknown. Use its own note reset if needed.
2. Select the output again. Check latency trim and re-enable outgoing CC or clock only when required. Use Panic on the intended receiver if appropriate. An adapter without queue cancellation can still play earlier scheduled events.
3. For a shared note and clock input, select each route separately. Re-arm CC capture if needed. Following an external clock keeps clock output off.
4. Restart explicitly with Play or a fresh Start from the clock source. Check the last overdub before saving.

[Web MIDI](https://www.w3.org/TR/webmidi/) exposes connection and device changes separately. A late opening, replaced port or pending connection cannot resume playback. The [browser checks](../monotribe/test_reconnect235_ui.cjs) use simulated ports. They cannot confirm hardware receipt.

## Continuous footage

Open the MONOTRIBE recording timeline. Give each uninterrupted portion of a recording a distinct **Continuous segment** name. Use the identical spelling, including case, for clips from one portion. Apply the edit before switching clips. If a source has a cut, label both sides. Unlabelled ranges are grouped by recording with continuity unknown. Untimed evidence stays outside the order. Keep A and B separate.

Segment labels select timeline format 4. Keep your original file for older versions. Removing the last label returns to the earliest format covering the remaining observations. A segment is a researcher's annotation. Studio cannot verify that the footage is unedited. See the [REC evidence guide](../recovery/research.md).

## Windows file locks

Save your project outside the installation folder. Close Studio and wait for it to exit before updating. If Setup refuses the update, keep your files, close any known file viewers and retry after access returns. The [installation rehearsal](../desktop/install_check.md) now links the final exit read with a separate read immediately before rollback or retry and the installer's own decision. A successful read has no guarantee beyond its instant. The diagnostic grants no permission to overwrite a busy file.
