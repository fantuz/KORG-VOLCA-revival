# Studio 2.37 · Delayed chords, MIDI Stop and overlapping recordings

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Complete downloads](https://github.com/fantuz/KORG-VOLCA-revival/releases/latest) · [Measurements and follow-up](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)

## Timing activity

Start in **Live** with a dense local arrangement. Open the timing activity display after playing. A new counter shows chords the scheduler read early after delayed callbacks. If you change a note once that step is committed, check the edit feedback before expecting to hear it. Early scheduling can reduce last-minute editing time.

| Trigger | Maximum time to the next step |
| --- | --- |
| Third step with six or more attacks, no future step queued and a 20 to under 40 ms callback gap | 112 ms with a 75 ms window |
| After sixteen steps, eight or more attacks, two future steps and consecutive delayed callbacks | 384 ms with a 208 ms window |

Only one matching local step can use each preview. The second case requires a prior gap of at least 24 ms and a current gap from 28 to under 64 ms. Recording, routing to MIDI, pending launches and loop edges cancel that opportunity. **Stage** can prepare disconnected voices for a dense opening during the usual 400 ms wait. It retains the 100 ms lead. A fresh dense Live opening retains 44 ms, and a prepared start on a steady clock can still use 36 ms.

For gaps of 24 ms or more, compare the longest interval with an unchanged audio reading to the longest interval where audio moved. Each pair shows elapsed milliseconds followed by audio milliseconds. Brackets mark the selected interval. Up to two readings on either side show whether audio caught up. The readings depend on browser clock precision. They cannot establish an audible dropout. The controlled drum-order comparison uses a fixed 44 ms lead in the test driver only.

## Stopping MONOTRIBE Live

If a port cannot cancel future MIDI messages, positive trim can leave a Note On in transit at Stop. Live now queues a matching release at the same timestamp for the last outstanding attack on that key. A press already paired with a scheduled release keeps it. A failed clear or an unplug can still leave messages outside the sender's control. Check the receiver before playing again. Reconnect the intended port explicitly.

Read the clock history after a stall. Each retained restart shows the counts of pending and queued releases just before rejoining. A count describes the sender. Only a separate receiver can confirm delivery.

## Recording overlaps

Try the [four-clip example and screenshot](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/overlap-2.37.md). A shares a quarter second of conflicting save evidence. B has a different startup question.

Load a MONOTRIBE recording timeline, choose **A** or **B**, and open **Review overlapping events** when it appears. Select a clip to inspect the relevant save or startup control. Confirm or discard pending changes first. Choosing a clip leaves the saved file unchanged.

The review compares known labels over shared time in the same source and segment. Start times are inclusive and end times exclusive. For example, 100–400 and 300–500 share 300–400 ms. A third clip starting at 400 ms cannot contradict the first from time overlap alone. Missing times, unknown labels, other segments and the other instrument stay independent. A conflict can reflect a real change inside a broad interval. Check the original footage, then narrow the ranges or leave an event unknown. Timeline formats 1 through 5 remain readable.

In KORG's [Global menu instructions](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=17), REC commits settings and FLUX discards them. A startup selection seen before leaving this menu may never take effect. Keep the [sequence save](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) separate.

## Windows file locks

Before upgrading, export your set and save the project outside the installation. A reader can reopen files after Studio exits. If Setup reports a busy file, leave the original installation in place, close the reader if known and retry as a fresh operation when access returns. Keep the original backup. The portable and Setup rehearsals test this case on disposable Windows hosts. The two-second acceptance window stays unchanged.

Windows packages are unsigned. Mac packages from the previous release are ad hoc signed without notarization. This work uses synthetic data. No instrument firmware, hardware write or physical restore is involved.
