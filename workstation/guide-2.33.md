# Studio 2.33 · First notes, clock gaps and save evidence

[Play Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Release checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)

## Try a prepared chord

Choose **Live** timing, then **MIDI → Timing → Warm up Play**. Wait for Ready, close the dialog and press **Play**. Use **Release audio** to cancel. Preparation is optional and can take longer than the time saved on Play.

On the first local start with eight or more opening attacks, Studio can use a 36 ms lead when it has reserved voices and observed three consecutive steady clock advances. Look for **Prepared chord · steady audio clock** in the timing report. The 44 ms lead remains available if the readings become stale or uneven. A sparse prepared start still gets 24 ms. Recording, external sync and connected MIDI routes do not use this shortcut.

The [Intel comparison](../desktop/mac233.cjs) alternates 2.32 and 2.33 in fresh profiles. Each of two runner jobs compares four prepared dense pairs, two prepared sparse pairs and two cold dense pairs per runtime. The app readiness time, preparation, click to arm, first observed clock advance after arming, pre-limiter and post-limiter sample frames, and message receipt are separate observations. The timer gives an upper bound on the first observed advance and may miss it. A silent block and ordered frames are required for a valid tap. Late and uncertain trials stay in the record.

Click to signal combines the time to arm with the number of rendered frames from the arm position through the first post-limiter signal. An audio clock can advance unevenly against the wall clock. A message arriving sooner or later than this estimate does not measure speaker or MIDI latency.

## Watch Balanced after a stall

An unusually long callback can leave several steps already queued. If the next callback is short and the local queue is still deep, Balanced can schedule one additional step within 640 ms. This can commit a note earlier. It keeps the existing four-step limit per callback. A pending scene launch, loop boundary, count-in click or MIDI route blocks the extension. Check the timing report for extra steps and any actual restarts.

In a [replay of the saved Intel timings](test_timing233.cjs), this covers step 319. The 1,459.3 ms pause still forces a restart at step 320, with 636.365 ms of displacement. The test supplies recorded queue windows and margins. It cannot recover missing audio or predict a future host stall.

## Check an overdub

Start an internal overdub from stopped playback with **Send clock** on. Choose **Outgoing clock history → Read timing** after Stop. Read the tempo and output offset next to the resynchronization count. A positive output offset can leave enough queued material to span a gap longer than a sixteenth. Studio checks the remaining queue and the next pulse before continuing. Pending edits, a tempo change or an exhausted queue still require a rejoin.

The 50 ms queue applies only to a cancellable internal overdub launch. Ordinary playback and ports without cancellation use 25 ms. A negative offset needs extra launch time. Keep the offset you measured for the device. Changing it to mask CPU stalls will move the instrument out of time.

With incoming clock, **MIDI release pending** means the output cannot retract a message and Studio still needs another callback to release the gate. A blocked browser can hold the note until it resumes. Check [receiver tests](../monotribe/scene_receiver_ui.cjs) and use a dedicated, cancellable output when possible.

## Compare two MONOTRIBEs

1. In [Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) open **Inventory → Monotribe SYNC → Recording timeline**. Choose **Try three clips** or load your worksheets.
2. Keep unit A and B consistent. Only mark **Still saving** if the recording clearly shows REC blinking during a sequence save. Select **Save confirmed** for visible completion. A dark LED in isolation leaves the save unknown. Keep the Global startup choice separate.
3. Choose **Apply clip**. Compare the same unit across overlapping ranges from one source or clips with a repeated reference. Studio flags conflicting known save or startup observations. An overlap can contain a genuine transition. Review the recording and split the ranges if appropriate. Unknown choices remain unknown.
4. **Save timeline** preserves the original worksheets and observations in a private, unencrypted JSON file. Reopen the file and check both units. Files with **Still saving** use timeline format 3. Other annotated files keep format 2, and unannotated files keep format 1. Retain the original before removing annotations for an older editor.

See the [KORG manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16). This research uses existing recordings only. No observation proves a complete firmware backup or a successful hardware restore.

## Windows upgrade checks

Save your work and close Studio before running Setup. If Setup encounters a busy file, use the [recovery checklist](../desktop/install_check.md). The two-second test still fails on a busy executable. In the hosted diagnostics, a comparison requires the same file role, two denials around the query and a later successful read. Empty or unavailable results cannot identify a lock holder or authorize a retry.
