# Build a live set

Open **Set lists** to collect songs in performance order. Each row is a snapshot. Editing the active project later leaves the row unchanged. The list stays available while you work in this tab. Use **Save set** before reloading or closing Studio.

## Try Evening set

[Open the example online](https://fantuz.github.io/KORG-VOLCA-revival/#evening) or choose **Try Evening set** in an empty list, even offline. You should see *Night Transit*, *Cloud Atlas* and *Velvet Drive* with a total of **0:42.5 per pass**. Opening a set keeps your draft and leaves playback under your control. Save any edits before you choose **Load**. Confirm and press **Play**. Stop and reopen **Set lists → Load next** to move on.

If you already have [Evening.set.json](https://fantuz.github.io/KORG-VOLCA-revival/Evening.set.json), use **Open** or **Set lists → Open set**. In Studio 1.1 Beta 1 use **Set lists → Open set** to avoid an “Invalid or unsupported project” message. Both buttons accept the original file from 1.1 Beta 2 onward.

## Make your own set

1. Give the set a name. Choose **Add current** to copy the draft or **Add files…** to select several Studio `.volca.json` projects at once. Repeating a song is fine. Importing a batch leaves the draft alone. If one file fails validation, Studio adds none of that batch.
2. Use **↑** and **↓** to change the order. **×** removes one snapshot after confirmation. **New set** clears the list and keeps your draft.
3. Search by part of a title or enter a whole BPM used anywhere in the song. The BPM filter rounds each actual tempo to the nearest integer. A song jumping from 100 to 150 will match 100 or 150, and skip 125. Clear the filters before reordering.
4. Expand a song’s tempo to see the bar cues. Choose **Print sheet** for a copy of the entire running order, including filtered-out songs. You can save a PDF through your system print dialog if supported. Turn off browser headers and footers to exclude the page address or local file path.
5. Stop playback and finish any recording. Choose **Load**, confirm replacing the draft and press **Play** when ready. As with **Open**, loading a song clears undo history and disconnects live MIDI routes. Save any edits first. Reopen **Set lists** after stopping and choose **Load next** to move down the list. Each transition requires confirmation.

![Three songs in an evening set with the middle song's bar cues expanded](setlist.png)

## Reading times and cues

The duration beside each song covers one pass at its internal tempo. **Chain** on plays the entire arrangement, including repeated scenes. **Chain** off plays one bar of the selected scene. The total is the sum of these passes, excluding repeats of the whole song, external clock changes, transitions and release tails.

Times use minutes, seconds and tenths from the start of each song. A cue such as **Bar 1 · A · 0:00.0 · 3/4 · 100 BPM / +48 ticks → 150 BPM** starts in scene A. The tempo jumps at tick 48, halfway through the first quarter note. All offsets count from the bar start at 96 ticks per quarter. [Tempo and meter](timing.md) explains the timeline.

## Export a running order

Choose **Export CSV** beside **Print sheet**. Studio downloads a local spreadsheet file with one row per song in the full running order. Filters leave the export unchanged. Repeated songs have separate positions. Use **Save set** as well to keep editable projects.

| Column | Meaning |
| --- | --- |
| Position, Title | Song number starting at 1 and the snapshot title |
| Start (s), Duration (s) | Cumulative start and one pass in seconds at the project tempo, before display rounding. No gaps, repeated passes or rehearsal speed adjustments. |
| Min BPM, Max BPM | Lowest and highest tempo, including changes within bars, rounded to two decimal places |
| Meters | Every change in order. A single meter reads `4/4 time`, for example, to distinguish it from a date. |
| Scenes, Bars | One letter per bar, including repeats. With **Chain** off, only the selected scene plays. |

Try filtering Evening set to **Cloud Atlas** and exporting. The CSV still includes all three songs. The second starts at 16 seconds, runs for 4.7 seconds and uses **ABB** in **3/4 → 7/8 → 4/4**. *Velvet Drive* starts at 20.7 seconds.

For spreadsheet import, choose UTF-8, comma separators, double quotes, a decimal point and **Text** for the title column. Files include a UTF-8 byte order mark and CRLF line endings. Studio quotes text, doubles embedded quotes and replaces Unicode line breaks with spaces. It adds a visible `Title · ` before formula-like titles such as `=1+2` in this export only. [Spreadsheet readers can handle formulas differently](https://owasp.org/www-community/attacks/CSV_Injection).

The CSV omits artist, project notes, file paths and MIDI ports even when **Include artist and project notes** is checked. Review the titles and filename before sharing.

We checked the three example songs and two extra titles in Excel 16.0 for Windows with explicit comma and decimal settings. All nine columns imported. The mixed meters, 4.7-second duration, quoted Unicode title and text-only formula example survived. Automatic detection may differ with your system's regional settings.

## Save and reopen safely

**Save set** downloads a `.set.json` file with every row in order, including all patterns, hidden steps, mixer settings, automation, titles and arrangements. Artist and project notes are blank by default. To keep them in a private archive, select **Include artist and project notes in the set file** before saving. The option resets when opening a set or reopening the panel. The original draft and snapshots retain their details. Printed sheets always omit these fields. Check the titles before sharing.

Use **Open** or **Set lists → Open set** to restore the order. Studio checks all songs before asking to replace an existing list. Cancel to keep your list. If an individual song fails validation, the error gives its position. **Add files…** accepts individual projects only. The saved file contains copies of the projects, independent of their original files. Audio takes and live port settings are separate. Download any takes as WAVs.

The file format is `volca-revival/set-1` with a `title` and a `projects` array. Each set supports up to 32 songs. Individual project files can be up to 4 MiB and set files up to 32 MiB. Use [MIDI import](midi.md) or open a library draft in Studio before adding it with **Add current**.
