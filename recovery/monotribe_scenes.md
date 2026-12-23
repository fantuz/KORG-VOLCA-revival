# Recover a MONOTRIBE scene take

A scene take records where playback went within the saved chain. A saved Live set contains the patterns and chain. If you need the performed jumps, keep the take file as well.

1. In [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html#scenes), choose **Replay take** to hear the example. Use **Save take** to download it.
2. Use **Open** in another Live window to load the downloaded take and save a second copy. Leave the first file untouched.
3. From a checkout of this project, use Node to compare the two local files. Substitute your filenames.

```console
node recovery/monotribe_scenes.cjs original.json reopened.json
```

The [checker](monotribe_scenes.cjs) accepts two scene take JSON files up to 4 MiB each. It rejects invalid UTF-8, duplicate keys, unexpected fields and impossible launches. It walks the saved order, wraps at its end and resets to the requested slot at every recorded boundary. It compares this walk to Live's position calculation. For each pattern it also checks the virtual Thumb sequencer against the JavaScript sequencer. The program comes from the checked-in simulator. The input files supply musical data only.

| Field | How to interpret it |
| --- | --- |
| `sameSet` and `sameOrder` | The first compares all saved fields, including inactive sounds. The second compares only the original order. |
| `sameClock` and `sameEnding` | Clock source and reason for stopping, including a lost clock or disconnected input. |
| `sameLaunches` | All applied boundaries, grids and destination slots agree. A launch can change without changing any notes. |
| `firstRouteChange` | First position with a different slot, pattern or step within a pattern. |
| `firstFrameChange` | First position with different sequencer events, including both units in Both mode. Equal events can still sound different after a patch edit. |

Positions in the report start at one. A null position means no difference in that comparison. An extra step counts as a difference. The comparison exits with 0 for verified content, 1 for different content and 2 for invalid or unreadable input. Comparing a file with itself tests internal consistency. Only a separately kept reference can establish whether the source has changed.

## Recover the set without replacing a file

```console
node recovery/monotribe_scenes.cjs --extract-set take.json recovered-set.json
```

This command writes the complete embedded set, including the original order, to a **new** file. It refuses existing destinations. Open the new file in Live. It plays the original order. Reopen the take to hear the performed launches. The saved set reflects completed edits at capture time. Keep an earlier copy if you need the sound before overdubbing.

## Why route evidence matters

On a 1 → 2 → 1 chain, slots one and three can sound identical. In the [replay fixture](test_monotribe_scenes.cjs), changing a launch at displayed step 33 from slot three to slot one leaves all sequencer events unchanged because another launch follows eight steps later. The checker still locates the route difference at 33. Another fixture checks the full 4,096 steps with 511 launches, including a change at step 4,089.

## What a physical recording could establish

KORG's [owner’s manual, pp. 15–16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=15) distinguishes disabled steps from empty sounds and describes the saved sequence and startup selection. [KORG's version notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) describe independent Active Step choices per part, the linked eight-position handoff and Half Tempo with external sync. The simulator's 32-step chain slots are an arrangement convention.

For each of the two instruments, preserve any existing unedited recording along with separately observed timing, part masks, startup choice and link role. Match the source unit and direction of a link handoff before interpreting a missing note. A short drum cycle, a skipped step and a change of slot can put the same hit on the same beat. A scene take cannot reconstruct wall-clock jitter, the external tempo history, hardware memory or a firmware image. Use the [paired SYNC worksheet](tribe_sync.md) to keep physical evidence separate. No device needs to be connected for this comparison.
