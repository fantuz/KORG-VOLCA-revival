# Studio 2.30 · Compare two MONOTRIBE recordings

Open [Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian). Choose **Inventory → Monotribe SYNC → Compare two clips**. The example uses synthetic notes, calls for no MIDI permission and leaves the song and inventory alone.

![Unit A step 3 shows a blinking global light in the earlier clip and a lit Hat in the current clip. The original Hat observation stays unknown.](compare-2.30.png)

## Three steps to try

| Select | What we can tell |
| --- | --- |
| **Unit A · 3** | In the earlier clip three active parts and a blinking global light imply a skipped hat. In the current clip the hat is active. The setting differs, and the original question marks are preserved. |
| **Unit A · 2** | The display changed from All parts to Hat. Four assignments still fit both clips. A change to the sequence is unproven. |
| **Unit B · 3** | The two global observations cannot describe the same four settings. At least one part changed. Which one is unknown. |

Choose the number in the upper grid to read or correct a light. Choose the number in the bottom row to inspect a comparison. Both grids follow the same position. Changing **Recorded view** applies to all eight lights for that unit in the current recording. Try **Unknown** on A at step 3. The previously detected change becomes uncertain.

## Compare your own clips

1. Work from two existing recordings. Identify physical units A and B consistently. Keep a separate time range for each display state. Use the same Saved or Live position in each clip.
2. Copy the appropriate part notes into a worksheet with **Read records** and **Add light observations**. Unknown notes can stay unknown. See the [single worksheet guide](guide-2.29.md).
3. Choose **All parts** for ACTIVE STEP alone. Choose a single part when you can confirm the corresponding PART button was held with ACTIVE STEP. Choose **Unknown** if you cannot tell. A still image can miss a blink.
4. Enter only the lights you can support. Add the recording name and time range under **Reference for this session**. Save a worksheet for the earlier recording, then repeat for the later recording. Keep separate files.
5. Open the later file with **Open worksheet**. Under **Compare recordings**, choose **Choose earlier worksheet**. Match A to A and B to B. A mismatch between Saved and Live blocks the comparison for that unit.
6. **Save comparison** keeps both worksheets, including the references and original observations, in one unencrypted JSON file. Reopen it with **Open worksheet**. **Save worksheet** saves the current one alone. **Remove earlier** clears the comparison in the editor. The source files and My notes stay intact.

## Reading the symbols

| Mark | Meaning |
| --- | --- |
| Δ | No four-part setting fits both observations. The result names a part only if it must have changed. |
| = | Each recording admits just one assignment and both agree. Musical notes, gate times and drum strikes may still differ. |
| ? | At least one setting fits both, and another is possible. |
| ! | A light conflicts with the recorded view or part notes. Recheck the footage before inferring a difference. |
| – | Saved and Live refer to different sources. |

The comparison requires two worksheets with lights. Private and example data stay separate. Global-only worksheets remain compatible with 2.29. Individual or unknown views and comparison files require Studio 2.30. This editor cannot read firmware, restore hardware or reconstruct a complete sequence from visible lights.

[Research and sources](../recovery/research.md) · [Handoff worksheet](../recovery/tribe_sync.md) · [Dense timing](mac-timing-2.30.md)
