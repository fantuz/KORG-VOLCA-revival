# Monotribe SYNC worksheet

Open [Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) and select **Inventory → Monotribe SYNC**. No MIDI permission, instrument, recording or cable is needed. The worksheet sends no pulses. It documents a possible two-unit Link Sequence, separately from playback in the Studio song.

## Try the example

Choose **Try example**. Two strips of eight positions show A first, B following, then the return to A. These are the main positions even if a pattern has notes between them. All times below are synthetic.

| Transition | Last position starts | Next unit starts | Observed interval | Reference | Difference |
| --- | ---: | ---: | ---: | ---: | ---: |
| A8 → B1 | 875 ms | 1000 ms | 125 ms | 125 ms | 0 ms |
| B8 → A1 | 1875 ms | 2003 ms | 128 ms | 125 ms | +3 ms |

Change the B1 start to 998.5 ms. The first difference becomes −1.5 ms. The second row stays unchanged. Editing or reopening an example keeps its example label.

## Work with two real records

1. Keep [separate records](record_compare.md) for A and B under **Inventory → My notes**, including each one's role, startup and SYNC settings. The worksheet opens on both saved positions. Select Saved or Live independently, then choose **Read records**. This replaces the worksheet. The cards identify the positions actually copied.
2. Look for one First and one Following. Missing, conflicting and unlinked roles leave the order unresolved. For A → B check A's OUT against B's IN, and reverse the comparison for B → A. Opposite edges warrant review. Agreement alone cannot establish phase or reception.
3. Enter Half Tempo independently if known. For each direction use two step starts measured on the same clock, in milliseconds. Supply the expected gap only if independently known, already accounting for the selected clock mode. Studio never doubles or halves your measurements. A reversed pair needs review. Blank inputs stay unknown.
4. Add a short reference to the source recording or log. **Save worksheet** writes a separate, unencrypted private JSON file. Keep that file and your original evidence. **Open worksheet** reads the snapshot as saved, independently of today's records. The worksheet is outside project, MIDI and backup files. It contains no recordings, aliases, freeform instrument notes or song data.

The comparison calculates next start minus previous start, then subtracts the expected gap. It cannot infer the gap from a pulse width, a drum sound or the song tempo. A quiet position, a skipped step or a roll may make the transition ambiguous. See [recovery research](research.md) and [KORG's description of Link Sequence and Half Tempo](https://www.korg.com/us/products/dj/monotribe/page_1.php).

## Compare several cycles

Choose **Add cycle** after noting the two directions. Use **Observation** to revisit any cycle. **Remove cycle** asks before deleting it. Each direction shares its own expected gap across the worksheet. Changing that reference recalculates all its cycles. Record up to 32 cycles for one setup and choose a new worksheet for a change in tempo, direction roles, polarity or clock mode.

Try the example, then add a cycle and enter 2875 and 3004 ms for A8 and B1. The two intervals are 125 and 129 ms. Their mean is 127 ms, the width of the range is 4 ms and the largest absolute difference from the 125 ms reference is 4 ms. B → A still has only one complete interval. Missing or reversed pairs are counted separately. The range needs two valid intervals. No expected gap means no reference-based differences.

One cycle retains the original version 1 format. Two or more cycles use version 2. Keep Studio 2.7 or later to reopen these private worksheets. A saved example remains marked synthetic.
