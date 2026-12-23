# Studio 2.27 · Replay Mac timing outliers

Open **MIDI → Timing** after playing a local arrangement. Studio can now show how many busy steps received extra time after costly rolls, or how often a recent loss of audio clock time widened the queue. An earlier read can delay an edit until the following pass. The score tempo, first-note leads and the maximum 400 ms lookahead are unchanged. These checks use the software audio clock. They do not measure an external instrument or the time between a speaker and a microphone.

## Which deadline slipped?

The [2.26 Intel job](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675498) recorded both the longest gap between scheduler calls and the margin left after each group of voices. These measurements describe different parts of the performance. The [selected records](mac-stalls-2.26.json) contain the short Chromium trials. The [minute reports](timing-2.26.json) include the Apple silicon clock readings.

| Reading | What it establishes |
| --- | --- |
| Intel Balanced, reference trial 4 | The first Bass entered with 35 ms in hand and finished 75.295 ms late. The 116.2 ms maximum gap came later, with 206.4 ms still available for step 3. |
| Intel Live, sustained trial 2 | Step 41 entered 182.900 ms early and its worst voice finished 231.125 ms late. Together these give a lower bound of 414.025 ms for setup. Eight voices were late. |
| Same trial, step 42 | The scheduler entered 150.694 ms late and queued the step 162.694 ms after the original deadline. Eleven voices were late. The reported callback gap at restart was 54.4 ms. |
| Same trial, step 44 | The 571.8 ms maximum gap still left 207.208 ms before this step. Using that gap as the cause of the earlier miss would point to the wrong fix. |
| [Apple silicon, Chromium reference minute](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/51270128727/job/158372675072) | Step 107 entered 3 ms late and the note finished setup 157.667 ms late. A 242.4 ms callback gap and a further 154.667 ms of work contributed to the miss. |

## How playback responds

- **An isolated opening Bass.** Live and Balanced can allocate two oscillators, a filter and three gain nodes during the existing cold wait. The reserve is available to the first local step only. Balanced keeps its 35 ms lead and Live keeps its 24 ms lead. The log does not establish how much of the original 110.295 ms went into allocation.
- **A costly roll in Live.** After setting up at least 16 voices in 50 ms or more, Studio watches the following eight steps for at most 1.6 seconds. Only busy local steps already eligible for at least 208 ms can receive 400 ms. Quiet steps keep their previous setting. A pending manual launch, restart, MIDI connection or note entry cancels the protection.
- **Intermittent clock loss in Balanced.** After the first 16 steps, two measured intervals within eight seconds in which audio falls at least 125 ms behind wall time can activate a 400 ms queue for two seconds. This also protects isolated notes. Sustained drift keeps its [existing warning](clock-stability.md). A restart, clock discontinuity or MIDI route clears the new protection. The scheduler never speeds up the audio clock to follow wall time.

## Reproduce the comparison

Run `node --test workstation/test_mac227.cjs`. The tests use local fixtures and require no browser or MIDI hardware.

The Intel replay keeps the 56-step arrangement, 688 voices, real attack offsets, four-step scheduling budget and 8 ms Live polling period. It models work at the measured lower bounds for rolls 27–28, 34–35 and 41–42. Step 42 uses its shifted deadline. Unmeasured work takes 2 ms. The setup delay at step 41 is placed before its final eight attacks. The job recorded aggregate margins, so the exact placement is unknown.

| Intel replay, per run | Previous protection | With recent roll cost |
| --- | ---: | ---: |
| Late voices | 19 | 2 |
| Restarts | 1 | 0 |
| Steps read more than 112 ms ahead | 47 | 48 |

All eight millisecond polling phases agreed. Two voices still missed their deadlines because 414.025 ms exceeds the queue ceiling. A 700 ms stress case still restarted. These are modeled results. A different interruption position can change the outcome.

The Apple silicon replay uses 14 measured clock intervals before the miss and places a 242.4 ms callback delay so that the next wake is 3 ms late. With measured setup duration and otherwise regular polls, the new queue covered the attack at each of 20 starting phases. Actual callback placement between clock samples remains unknown. Neither simulation demonstrates that a physical Mac’s audio clock has become more accurate.
