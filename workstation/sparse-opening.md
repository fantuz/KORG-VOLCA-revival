# When the first probe is silent

## Studio 2.19 protects one shifted attack

In Live, an automatic restart on the second step can now keep the first attack if it moved onto the exact clock reading used to stop queued notes. Studio keeps the **existing** local synthesized voice for up to 12 ms, including the normal fade, then cuts it by the new second-step deadline. It never schedules a replacement attack or changes the revised tempo. This can preserve an audible attack while shortening the note.

This applies only to one late opening voice with no offset, followed by a rest in the same scene. A chord, another strike, a queued scene change, a new bar, a sample, Overdub or a MIDI route excludes this protection. Explicit Stop and Pause still cancel the attack. A clock that has already advanced keeps the usual release behavior.

When the check finds a shifted opening source, **MIDI → Timing** shows its start, the automatic stop and the decision on the audio clock. The benchmark’s short-take JSON saves the same values under `openingRestart`. Compare `startMs` and `stopMs` with each other. They use the audio context clock, while marker deadlines use the recorder origin.

| Decision | Meaning |
| --- | --- |
| `kept` | Studio allowed the single attack to reach the next step’s deadline. A later manual stop can still silence it. |
| `started` | The clock had already passed the source start. Studio applied the usual fade. |
| `discarded` | A queued attack was canceled, for example because the next step was another note. |

The [paired sparse replay](sparse-probe-2.19.json) detected 6/6 notes in both same-clock cases in 2.19, up from 5/6 in 2.18. Both editions still recorded the restart and the late setup. The [separate production replay](opening-restart-2.19.json) used the editor transport with an offline graph and synthetic MIDI. A second strike at the same pitch produced only the newly scheduled note. Stop, Pause, Overdub, scene changes and MIDI retained their prior behavior. The simulated clocks cannot establish how often a device will encounter this race.

To reproduce with the [2.18 standalone editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v2.18.0/studio.html) saved as `previous.html` and Playwright Chromium installed, run the following commands from the repository root.

```sh
node workstation/test_sparse_probe218_ui.cjs previous.html studio.html
node workstation/test_opening_restart_ui.cjs previous.html studio.html
node --test workstation/test_sound.cjs
```

## Original Studio 2.18 observation

One [Intel desktop run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50665851177/job/156338723168) captured **five of six** reference notes in Live. Find job 156338723168, Electron, reference, run 2 in the [2.18 release data](../docs/studio-2.18/Hosted-2.17-vs-2.18.json). The first probe had a complete window and zero peak both at the upstream meter and in the WAV. The [earlier second-probe misses](probe-spacing.md) had measurable sound under the missing marker.

## Reconstruct the timeline

The first step was due 24 ms into the recording. The scheduler entered with 12.390 ms left. By the time the voice was ready, it was 237.224 ms late. The scheduler shifted the note to 261.224 ms. That is already 99.724 ms past the second step’s 161.5 ms deadline.

A delay greater than 60 ms triggers a restart. If the audio clock still reads 261.224 ms, the stop routine treats the shifted note as pending because its start equals the current time. It can therefore cancel it before sound begins. A 12 ms restart lead and 150 ms step interval put the next probe at 423.224 ms, exactly the stored deadline. The first detected attack was at 429.637 ms.

The trace lacks the exact stop time. It also contains nine recorder clock jumps, even though both the worklet and WAV counted 92,928 frames. This reconstruction explains a possible loss. It cannot establish the cause on the original host.

## Original controls for 2.17 and 2.18

Run `node workstation/test_sparse_probe218_ui.cjs previous.html studio.html` with the [2.17 editor](https://github.com/fantuz/KORG-VOLCA-revival/blob/bf9ed9ced70123feee92b22c8f17496db50d06bf/studio.html), the 2.18 editor and Playwright Chromium. The test drives the editor’s benchmark pump with simulated clock readings, then renders the connected graph offline. It compares an interruption before choosing the voice start with one during oscillator construction. Only the latter exercises the voice retry.

| Controlled change | Attacks in 2.17 | Attacks in 2.18 |
| --- | --- | --- |
| No extra delay | 6/6 | 6/6 |
| Same-clock restart, either interruption | 5/6 | 5/6 |
| Advance the clock by 128 frames before restarting | 6/6 | 6/6 |
| Keep the shifted note in a test-only control | 6/6 | 6/6 |

The [14 observations](sparse-probe-2.18.json) retain the first two marker windows. The controls change neither the editor nor the original recording. They test a mechanism in isolation. Before preserving any attack across an automatic restart, check for doubled notes and keep explicit Stop, retrigger, scene change and MIDI cancellation separate. [Follow the timing investigation](https://github.com/fantuz/KORG-VOLCA-revival/issues/203).
