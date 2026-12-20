# When the first probe is silent

One [Intel desktop run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665851177/job/156338723168) captured **five of six** reference notes in Live. Find job 156338723168, Electron, reference, run 2 in the [2.18 release data](../docs/studio-2.18/Hosted-2.17-vs-2.18.json). The first probe had a complete window and zero peak both at the upstream meter and in the WAV. The [earlier second-probe misses](probe-spacing.md) had measurable sound under the missing marker.

## Reconstruct the timeline

The first step was due 24 ms into the recording. The scheduler entered with 12.390 ms left. By the time the voice was ready, it was 237.224 ms late. The scheduler shifted the note to 261.224 ms. That is already 99.724 ms past the second step’s 161.5 ms deadline.

A delay greater than 60 ms triggers a restart. If the audio clock still reads 261.224 ms, the stop routine treats the shifted note as pending because its start equals the current time. It can therefore cancel it before sound begins. A 12 ms restart lead and 150 ms step interval put the next probe at 423.224 ms, exactly the stored deadline. The first detected attack was at 429.637 ms.

The trace lacks the exact stop time. It also contains nine recorder clock jumps, even though both the worklet and WAV counted 92,928 frames. This reconstruction explains a possible loss. It cannot establish the cause on the original host.

## Run the controls

Run `node workstation/test_sparse_probe218_ui.cjs previous.html studio.html` with the [2.17 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/bf9ed9ced70123feee92b22c8f17496db50d06bf/studio.html), the 2.18 editor and Playwright Chromium. The test drives the editor’s benchmark pump with simulated clock readings, then renders the connected graph offline. It compares an interruption before choosing the voice start with one during oscillator construction. Only the latter exercises the voice retry.

| Controlled change | Attacks in 2.17 | Attacks in 2.18 |
| --- | --- | --- |
| No extra delay | 6/6 | 6/6 |
| Same-clock restart, either interruption | 5/6 | 5/6 |
| Advance the clock by 128 frames before restarting | 6/6 | 6/6 |
| Keep the shifted note in a test-only control | 6/6 | 6/6 |

The [14 observations](sparse-probe-2.18.json) retain the first two marker windows. The controls change neither the editor nor the original recording. They test a mechanism in isolation. Before preserving any attack across an automatic restart, check for doubled notes and keep explicit Stop, retrigger, scene change and MIDI cancellation separate. [Follow the timing investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/203).
