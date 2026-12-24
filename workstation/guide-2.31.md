# MONOTRIBE · Follow a setting across recordings

Open [Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian), then **Inventory → Monotribe SYNC → Recording timeline → Try three clips**. This example works offline in Studio 2.31. It leaves the song, main worksheet and instrument records untouched.

![Timeline showing the unknown middle Hat observation and one required change between the outer clips](ranges-2.31.png)

## Read the three clips

| Selection | What the observations support |
| --- | --- |
| **Unit A · 3** | In the first clip a mixed light with three active parts implies a skipped Hat. The second clip leaves the Hat unknown. In the third clip the individual Hat light is lit. At least one change occurred. The exact transition is unknown. |
| **Unit A · 2** | Four settings fit all three clips. A change is possible. The minimum is zero. |
| **Unit B · 3** | At least one part changed. The observations cannot identify which part. |

Try moving the last clip earlier. The ranges from the same camera now run backwards, and Studio asks you to review their order. Put it back, then change the first end time to 28000 and choose **Apply range**. A3 now shows a warning because incompatible observations cover the same interval. Returning to 5000 restores the comparison. You can also load the [example file](ranges-2.31.json) with **Open timeline**.

## Work with your own material

1. Identify physical A and B and use those labels consistently. Split existing footage into intervals with a stable display, selection and sequence. Use separate [worksheets](guide-2.30.md) for each observation. Retain the original clips.
2. Choose **Add files** for one or more worksheets with lights or saved pairs. A pair contributes its earlier and later worksheets in that order. **Add current worksheet** takes a copy of the main worksheet including any recorded light states. Later changes in the main worksheet do not update the copy.
3. Check the order with **Earlier** and **Later**. Select each clip number. Give time ranges from the same video the same recording name, then enter whole milliseconds from its beginning. Choose **Apply range**. Leave both times blank if uncertain. Ranges may touch at an endpoint. The maximum end is 24 hours.
4. Select A or B and one of the eight steps. The grid counts the fewest changes to the four-part setting needed to explain the ordered observations. A jump involving multiple parts can count as one change. Totals for individual parts are separate lower bounds. A zero leaves hidden changes possible.
5. Choose **Save timeline** and keep the unencrypted JSON private. Reopen with **Open timeline**. The file preserves up to 16 complete worksheets, in order, with original references, unknowns, unit roles and optional ranges. It contains no video. **Save worksheet** and **Save comparison** still export their older formats separately.

## When a step shows !

Review the source before drawing conclusions. An impossible light, a mix of Saved and Live on the selected unit or reversed times from the same recording can block the result. Repeated nonempty references or overlapping ranges trigger a warning. When they cannot describe a single setting, the affected step is blocked. Give each observation a distinct original reference when collecting it. Correct a mistaken transcript in the original worksheet and replace its copy in the timeline.

A partially obscured light stays unknown. Studio cannot determine the physical identity of A and B, infer a save operation, recover a sound or verify firmware from this evidence. See [the research notes](../recovery/research.md) for the assumptions and checks.
