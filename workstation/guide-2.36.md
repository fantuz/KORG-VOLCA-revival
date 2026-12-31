# Studio 2.36 · From the first chord to a safe restart

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Open MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.36.0) · [Results and follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)

## Starting a set

For a live set, open the MIDI panel and choose **Warm up** under the playback test. Wait for the ready message. In **Live**, try a dense chord and compare the first and last setup margins under timing activity. A negative margin means the voice finished setting up after its deadline. Repeat from a fresh load to include opening the audio device.

Studio computes the drive curve before Play and skips a second mixer pass when the score already has the correct tempo. The cold dense lead remains 44 ms. A steady prepared start can use 36 ms. Timing tests separate startup, context creation, mixer setup, observer attachment, the first observed audio block and all twelve voice calls. The first message time includes delivery to the page. The frame count is measured on the audio clock. These stages can overlap and should never be added together.

## Scene changes

In **Balanced**, play a chain with a busy fourth step after a scene change. The timing display counts early reads on opening steps, fourth steps and dense rolls. Compare the count with the number of deferred scene edits. An early read can leave less time for a last-minute change.

| Situation | Extra preparation opportunity |
| --- | --- |
| Sparse opening | On step four, after two delayed callbacks, one future step and a 75 ms window, read within 208 ms. |
| Fourth step in a new scene | With at least six attacks and a 75 ms window, a callback at least 16 ms after the last one can read within 144 ms. |
| Dense roll | With at least 16 attacks, three future steps and a 40–79 ms callback interval, allow up to 432 ms instead of 400 ms. |

These checks apply to local playback. Pending launches, loop boundaries, recording and MIDI routes keep their existing behavior. A delay while building voices can still exhaust the available time. The paired study samples elapsed time and audio progress independently, including at the three problem steps from 2.35.

## MIDI releases

On output loss, MONOTRIBE Live stops and reports the last known counts of pending and queued releases. A pending note lacks a scheduled release. A queued release has a future timestamp. Queue cancellation can be requested, unavailable or unsuccessful. None confirms that a device received a release.

Check held notes on the destination. Select the returned route explicitly. Recheck channel, offset, CC and clock choices before restarting. When following a clock, reselect each lost input and wait for transport. Keep scene replay local if the receiving adapter cannot reliably cancel queued notes.

## Save evidence

In **Librarian → Inventory → Monotribe SYNC → Recording timeline**, use **Record ready only** when a stopped tap visibly arms recording. Use **Still saving** for a visible save in progress. A blink alone cannot distinguish them. Leave uncertain saves and times unknown. Keep startup choice and power events separate on units A and B.

The new choice uses timeline format 5. Timelines without it retain their existing format. A repeated reference across a camera change or cut gets a warning. The recordings stay separate. A playing ribbon or ordinary FM2 patch can conceal missing data in some unofficial extensions. See the [evidence review](../recovery/research.md).

## Windows file locks

Save the project, set and audio before upgrading. If Setup reports a busy file, keep your previous installation and profile intact. Close Studio and any open copy of its files, wait for access to return and start Setup again. Avoid deleting an executable or merging profiles to force an upgrade.

The Windows test keeps a refusal separate from a later successful attempt. A second process holds the old executable across two controlled exits. The stock upgrade rehearsal compares the project, checkpoint, draft and sample digest after launch, interruption, rollback, retry and restart. The independent recovery test uses fresh folders on separate drives. See [installation checks](../desktop/install_check.md) and [backup recovery](../desktop/recover_windows.py).

The Windows builds are unsigned. Mac builds use ad hoc signing without notarization. No physical MIDI, instrument firmware or hardware restore is required for these checks.
