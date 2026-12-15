# Verify a virtual restore and roll back

[Open Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) · [Standalone rehearsal](https://fantuz.github.io/KORG-VOLCA-revival/restore.html) · [Backup formats](rehearsal.md)

Save your song and private records first. Keep the archive and its original SHA-256 in separate trusted locations. The undo checkpoint lives only in memory. Closing or reloading the page loses it. Backups can contain names, notes, samples and FM performance records in plain text.

Studio 2.1 adds [optional checkpoints](crash.md) for recovery after a restart. The one-step undo described here still lasts only in memory.

## In Studio

1. Stop playback and finish recording. Open **Librarian → Backups**, select a checked backup and review **Preview changes**.
2. Choose **Test rollback** to exercise disposable copies. The selected backup, draft and previous restore point stay separate from that exercise.
3. **Restore in Studio** prepares a private checkpoint of the current song, virtual set and records, including unsaved edits. This copy must fit the 4 MiB archive limit. Review the warning before confirming.
4. To reverse the change, open **Librarian → Backups → Undo restore**. The checkpoint is separate from recent backups. Save any later edits first. Confirming replaces them with the earlier workspace and consumes the checkpoint. Each new confirmed restore replaces the previous checkpoint.

The checkpoint covers musical data and records. Keep your own copies of recordings, set lists and MIDI routing details. A project replacement resets the transport and editing history.

## Try it with two different songs

1. In the standalone rehearsal, leave **Night Transit** selected. Change the FM assignment for slot 1 to voice 32. This is the earlier state you want to get back.
2. Under **Reopen a saved backup**, enter the original digest and load a backup containing a different song. The page keeps a checkpoint of Night Transit and your edits. A failed check leaves the current workspace alone.
3. Open **Interruptions and rollback** and choose **Test interruptions**. Expect ten interruptions, ten verified rollbacks and a successful retry. This exercise uses a disposable set. It leaves the earlier checkpoint and selected backup untouched.
4. Choose **Clear virtual rig**, then **Clean copy** and **Restore and verify**. Check the restored song title. Use **Save restored project** to keep a separate copy with the original song bytes.
5. Choose **Return to previous edits**. Confirm Night Transit and FM slot 1 with voice 32. The page rechecks the earlier checkpoint before returning to editing. Choosing **Edit restored copy** instead starts a fresh editing session and discards that checkpoint.

You can also create a backup from your own edits and run the interruption tests immediately. In that case, the earlier state and backup contain the same music.

## What the ten trials test

The [transaction code](transaction.js) opens the selected archive with its separate digest, validates its structure and starts an empty destination. Each trial begins with a separately sealed example set whose Bass clock differs from the selected backup. This makes an accidental swap between the two detectable, even with an unedited demo.

| Stop after | Interrupted trials | Required result |
| --- | ---: | --- |
| Each of Bass, Keys, Beats, Kick, FM, Monotribe A and Monotribe B | 7 | The incomplete copy stays separate from the active set. |
| Studio song | 1 | The previous song and instrument set stay together. |
| Private records step | 1 | The destination is still pending. Version 1 archives omit this data. |
| Activation, before the final check | 1 | The new set is active. Restore the previous set and verify it again. |

At every stop, the test discards unfinished work and rebuilds the previous set from its own checkpoint. It rereads that active set against the earlier archive. After all ten stops, a clean retry must reproduce the selected backup. The [13 corruption and content trials](restore_previews.md) remain a separate check.

## What counts as verified

The destination reader serializes the reconstructed set independently, compares all seven units, the original project text and any private records, and checks its own SHA-256 against the trusted digest. It repeats this read after activation. A missing voice, changed FM assignment, swapped unit, altered note or even a change in project file line endings fails this test.

The Studio editor works with decoded values. Its additional workspace check compares the song, instrument state and private records, allowing object key order to vary. A version 1 import retains the previous private records. Version 2 restores the archived records, including FM takes when present.

These tests simulate interruptions between operations in one running process. They cannot demonstrate recovery after a browser crash, power loss, interrupted device update or physical memory failure. No MIDI, SYNC or firmware access is involved. [Hardware evidence remains open](assessment.md).

Run the generated-data tests from the repository root with Node 24.

```sh
node --test recovery/test_transaction.cjs
node recovery/test_restore_ui.cjs
```

The second command uses Playwright and Chromium with the bundled page in `docs/restore.html`.
