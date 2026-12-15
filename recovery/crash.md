# Recover a Studio workspace after a crash

[Open Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Independent file backups](librarian.md) · [Undo restore](transaction.md) · [Recovery evidence](rollback_evidence.md)

## Save the set before rehearsal

Stop playback and recording. Open **Librarian → Backups → Crash recovery**. On a private device choose **Save checkpoint** and confirm. Wait for **Checkpoint saved and verified**. Studio retains the two most recent distinct workspaces. Saving the same content twice keeps the earlier distinct copy.

Each checkpoint includes the current Studio song with its samples, the virtual seven-unit rig, FM takes and private observations. It uses the same 4 MiB per-copy limit as a full backup. Keep set lists, live WAV takes, source recordings, controller routes and original evidence separately. A failed save leaves the previous transaction available if the storage itself is healthy.

**Auto-save checkpoints in this tab** is optional. Enabling it starts a save. Subsequent edits wait for about 1.8 seconds of inactivity. Studio defers these writes while playing, recording or working on a Librarian operation. Wait for confirmation before closing. A crash can lose edits after the last successful commit. The option resets when the page reopens. Ordinary song autosave is separate.

**Privacy.** The copies and their SHA-256 values are unencrypted. Anyone with access to this profile or code running under the same web origin could access them. Use a trusted personal profile. Select **Delete checkpoints** to remove both copies from this profile and turn off automatic checkpoints in this tab. This leaves exported files, the current workspace, recent in-memory copies and the ordinary draft alone.

## Recover after reopening

1. Use the same profile and Studio location. The web editor, offline HTML and installed app can use different stores. A dot on Librarian indicates saved checkpoints. Studio never replaces the current song on startup.
2. Stop playback. Open **Librarian → Backups → Crash recovery**. Choose **Refresh** after working in another tab. A stale tab pauses saving if the other tab changed the stored copies.
3. Choose **Review** beside the latest verified copy. Check the date, song, virtual set, instrument records and [FM takes](fm_takes.md). If verification failed, try the earlier copy or a separate backup. You can save the verified song or export the archive and its digest here.
4. Save current work separately. Choose **Restore in Studio** and confirm. Studio checks the installed state before autosave. The in-memory **Undo restore** command can reverse one restore while this tab remains open.

The five **Recent backups** and the single undo point remain in memory. Either may disappear when a window closes. A durable local checkpoint can disappear with cleared storage, profile removal, quota pressure, private browsing or a changed file origin. Always export a backup file and keep its original digest independently.

## What the tests establish

| Failure | Observation | Limit |
| --- | --- | --- |
| Interrupted database write | **Test interruption** commits a generated set, aborts a replacement after the write request succeeds, checks the old set and verifies a clean retry. It uses a temporary key. | This exercises an aborted transaction. Power loss can fail differently. |
| Editor failure | The [Chromium test](../workstation/test_checkpoints_ui.cjs) ends an isolated renderer with two checkpoints saved, restarts the browser on that test profile and checks the sampled song and private note. | The most recent unsaved edit is deliberately absent. Other browsers and operating systems can differ. |
| Damaged latest copy | The test changes one archived byte, rejects that copy and restores the older verified one. | An attacker or error changing the digest as well as the file can defeat this local comparison. |
| Unavailable storage or competing tab | The test denies storage access and verifies that another tab cannot overwrite a newer generation. | Keep a separately saved archive. Each profile has a shared two-copy limit. |

## Research notes · 15 December 2026

[IndexedDB transaction semantics](https://www.w3.org/TR/IndexedDB-3/#transaction-lifetime) require atomic commit. The [implementation](../workstation/checkpoints.js) replaces both copies in one transaction, requests [strict durability](https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/transaction) and verifies the saved state through a fresh read. Durability is a browser hint. Both copies remain in the same storage domain. [MDN's storage guidance](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) describes eviction at the origin level. An independent file and a separately held digest protect against failures that can remove both local copies together.

For the two Monotribes, [KORG's Link Sequence description](https://www.korg.com/us/products/dj/monotribe/page_1.php) gives a concrete counterexample to judging recovery from a single pattern. A handoff after step eight depends on which instrument plays next. Two intact step masks alone leave that order unresolved. Preserve each unit's role, partner and clock observations and retain the original recording. The [instrument record guide](instrument_records.md) also separates the Kick chain from the current edit and Beats part lanes from Stutter behavior.

These tests exercise a software model. They provide no new evidence of board access, flash contents, calibration, firmware installation or a return to service without SYNC. Keep the [independent recovery assessment](assessment.md) open.
