# Studio 2.47 · Place a performance and play FM Solo

[Play FM Solo](https://fantuz.github.io/KORG-VOLCA-revival/?fm-solo) · [Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [Capture a take](guide-2.44.md#capture-a-take) · [Individual point edits](guide-2.46.md#edit-a-curve)

## Play FM Solo

Open **FM Solo** in Studio. Offline, open `studio.html` first. Stop playback and disconnect any Studio MIDI input before starting. Turn the monitor volume down for your first notes.

1. Start with **Arc light**. Click the keys or hold **A**, **D** and **G** together. Three notes can sound at once. A fourth steals the oldest. Change **Octave** for a different range.
2. Try **Two stacks**. OP 1 and OP 4 send sound to the output. The arrows on the other operators show which operator each one modulates. Change one level and play the chord again. New settings apply on the next attack.
3. Use **Patch ↓** to keep a local six-operator file. **Open patch…** reads Studio FM Solo JSON. A patch stores its routing and operator settings. It leaves the keyboard range, playing velocity and MIDI device local to this session.
4. Select a melodic **Track** and choose **Use sound in Studio**. This replaces the sound across all scenes and leaves notes and MIDI routes intact. Try a spare Bass oscillator if Keys is playing a Solo take. Use the track patch editor for operator ratios and envelopes. **Read track** brings those six operators back into FM Solo.
5. Close the panel, write notes in the grid and press **Play**. The track follows its own mixer, polyphony and automation. The three-note limit belongs to the Solo keyboard. Use Studio Undo to reverse a track assignment.

For a controller, use a current desktop Chromium browser or Studio desktop. Disconnect Studio routes, select **Enable MIDI**, choose an input and optionally limit it to one channel. CC 41 sets the fixed playing velocity. **Follow MIDI velocity** and CC 64 sustain are software options. Use **All notes off** if needed. A disconnected input must be selected again. Hiding the page releases the notes and disconnects the Solo input.

FM Solo is an original software instrument with four programs and four algorithms. It has no hardware output, SysEx transfer, DX7 import or take recorder. Use Studio's regular MIDI recording after applying the patch. Existing four-operator Studio programs still work.

## Place bars

To keep your current project and tempo, stop and choose **Add Solo…**, or use **Compare take → Add take…**. Choose a Keys or BEATS take. The regular **Open** command starts a separate project from a take.

| Control | Example | Result |
| --- | --- | --- |
| Start scene | C | A and B keep their rows. |
| From bar | 2 | Start with the second recorded bar. |
| Bars | 2 | Use bars 2 and 3. |
| Passes | 2 | C and E play bar 2. D and F play bar 3. |

Read the highlighted letters before confirming. Each destination replaces one Keys row or all ten BEATS rows, including their grid edits and locks. **Cancel** leaves the project alone. **Append missing scenes** adds missing letters at the end and keeps any existing order or repeats. Check the arrangement if you want a different order.

**Compare take → Place bars…** copies another selection from the same source. Each copy shares the source controls. The comparison shows the first grid copy of each bar. A grid edit can switch that row to grid timing. Unmapped rows use the grid. When you start partway through a chord, Studio restores held keys and the latest settings it can reconstruct. Earlier drum transients are skipped.

One project holds one source per instrument. **Replace take…** swaps that instrument's original and clears its curve edits. Its old rows outside your selection remain on the grid and lose the previous source timing. Save a copy first if you need to hear both versions. Undo and Redo include placement.

## Edit a range

Select the instrument and parameter in **Compare take**. Expand **Edit a range** and set **First** and **Last** to the inclusive point numbers. For example, shift points 1–2 by one beat, choose **1/16** and tick **Keep original points** to make a copy.

The amber preview uses the take's original tempo. Shift is applied before snapping. Set **Snap** to **Off** for an unsnapped shift. An overlap or a point outside the source stops the edit. **Apply range** commits one undoable change. **Reset curve** restores that recorded lane. The original take remains available.

## Keep or export the result

Save the project or **Project MIDI** to retain the originals, placement maps, edited curves and FM sound. Plain MIDI carries playable events without the Studio instruments. Use version 2.47 or newer to reopen these features and keep an earlier project copy for older clients.

For aligned stems with the full effect history, render from the beginning and trim in the DAW. A fresh mid-song start can rebuild notes and control values but cannot recover the exact oscillator phase or earlier delay and filter history.
