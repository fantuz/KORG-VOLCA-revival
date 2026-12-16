# Repeat a timing comparison

Use **MIDI → Timing** to compare two scheduling modes without changing your song or the **Response** setting. Stop playback and recording, disconnect MIDI and keep Studio in the foreground.

1. Choose **Reference** for six isolated notes or **Dense** for the same notes alongside a 23-part arrangement. Choose [Sustained](load.md) for 20 markers across four bars. [How the reference is measured](benchmark.md).
2. Under **Compare**, choose **Balanced vs Live** or **Balanced vs Stage**. Choose **4 pairs** under **Repetitions** to test each order twice.
3. Press **Compare timing**. Allow about 24 seconds for eight short takes or 68 seconds for eight sustained takes. Balanced starts pairs 1 and 3. The other mode starts pairs 2 and 4. The shorter **3 pairs** check ends after the third pair.
4. Use **Save results** before starting another test. Expand **Compare saved timing**, choose **Use latest as A** and open [Repeats by order](timing_compare.md) to find the peak in each order. Repeat with another workload on the same machine and audio output.

Each mode has its own line. Check how many recordings completed first. **Worst deviation** is the largest distance of a measured note from its take’s median offset, across complete takes. It measures timing consistency within the recording. It does not measure how quickly a key press reaches the speakers.

**Late steps** and **restarts** total every available scheduler count, including an incomplete recording if its scheduler counters survived. A restart can shift several notes even if every marker is audible. An unavailable recording has no measured timing. Studio shows the reason and keeps the result in the export.

The default **1 pair** saves one report in `Studio-timing.json`. Repeated runs save an ordered array in `Studio-timing-3.json` or `Studio-timing-4.json`. Each report includes the Studio edition, workload, first mode and both sets of measurements. Repeated runs also include the pair number. The files contain no song, samples or device names. **Cancel** or closing MIDI stops the current comparison and discards the unfinished batch.
