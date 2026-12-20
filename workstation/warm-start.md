# Play after a preview

Select **Live** in MIDI timing, with internal clock, no MIDI routes and Overdub off. Preview a sound, wait a moment, then press Play on a pattern that opens with at least eight audible attacks. Check the start lead in Timing.

| First step | Minimum audio clock age | Scheduling lead |
| --- | ---: | ---: |
| Dense local Play on a new clock | 40 ms | 44 ms |
| Dense local Play on a clock already running for at least 60 ms when clicked | Already met | 24 ms |
| Dense local Record on first start | 40 ms | 44 ms |
| Ordinary first Live start | 60 ms | 24 ms |
| Next Live start on the same clock | 60 ms | 12 ms |

Studio checks the running clock before Play starts preparing audio. If the clock changes, the original qualification expires. A suspended clock does not qualify. On a fresh clock both first-start budgets still add to 84 ms. A preview can save 20 ms compared with 2.15, at the cost of 20 ms less preparation time. Heavy voice setup can still consume that margin. Keyboard response, external clock, Balanced and Stage keep their existing behavior.

For the comparison use the [first-audio test](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/test_first_audio_ui.cjs). It samples audio inside the application. Sound card buffers, speakers, external MIDI and the time from a physical key press to the click handler are outside this measurement.

## When a step runs late

In the [2.15 Mac tests](https://github.com/fantuz/KORG-VOLCA-revival/blob/main/workstation/results-2.15.md), one Intel roll began with about 205 ms to spare but ran over budget. After a timer gap of at least 208 ms during Live playback, Studio can now prepare busy local steps up to 400 ms ahead for one second. It checks for eight audible attacks and skips pending scene changes, MIDI routes and armed Overdub. The next severe gap renews the interval. Sparse steps keep their previous timing rules.

A longer queue can mean [edits have to wait](edit-feedback.md). A warning cannot restore a deadline already missed. The timing report keeps the original gap, late voices and re-timings. A synthetic replay can show what an earlier warning would buy. It cannot tell us whether the original machine would have had that warning in time.

## Read a missed probe

Run the short timing test and compare the first two probe readings to the recorded WAV. A signal in a window may come from the previous sound. Check for a separate onset, timing alignment and discontinuities in the captured frames. A missing or uncertain reading is a reason to repeat the trial. Even all expected attacks can coexist with weak alignment or a clock problem. Save the report before switching devices. The test uses generated audio and sends no MIDI.
