# Studio 2.48 checks

[Try the instruments](guide-2.48.md) · [Release workflow](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml) · [Package checks](../desktop/install_check.md)

## Playing

The Windows development run passed 727 Node tests. [Source tests](test_solo248.cjs) cover eight FM placements, four simultaneous stored sources per Keys and BEATS instrument, collision rejection, independent curves, MIDI metadata, note stealing, input loss, grid fallback and incomplete monitor coverage.

[Chromium, Firefox and Edge](test_solo248_ui.cjs) played the muted FM model with simulated MIDI. They preserved key-up separately from pedal release, stopped on a disconnect, exported and reopened the original, refused a collision and placed a second take. The browser test also selects and removes Keys sources, then sends mapped, wrong-channel and unassigned controllers to the individual Solo pages. The test uses a software port. No Roland interface or instrument was connected.

## Render lead-in

At 120 BPM the fixture held a changing Keys chord across a block boundary. We compared bar 5 with the corresponding suffix of bars 1–5, including each format's normal tail. Values below are maximum absolute differences in 16-bit PCM units. All three local browsers returned the same figures.

| Export | Selected frames per channel | From the start | Fresh seek |
| --- | ---: | ---: | ---: |
| Stereo Keys WAV | 176,400 | 0 | 7,825 |
| Dry Keys group in ZIP | 132,300 | 0 | Not measured |

The test processes 352,800 preceding stereo frames. These results apply to this deterministic fixture. Shorter lead-ins can miss earlier state. Clock and meter changes may round to different samples at a selection boundary.

## Timing

The three release startup commands passed all 16 local trials. The sustained Live trace now includes queued steps and time before each of steps 49–56, callback work, remaining scheduling margin, context readiness, base latency and the first recorder signal. The latter includes the scheduled delay. Separately, completed rehearsals save their requested audio buffer. Apple silicon compares Interactive with Playback in the same mode on both Chromium and the packaged renderer. The comparison leaves the user preference unchanged.

Check the [Mac clock thread](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) and [Live results](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) for hosted measurements. A scheduler gap, audio-clock drift, and missed probes measure different things. None measures physical MIDI or analog output latency.

## Recovery

The [Windows retry observer](../desktop/setup_steps.py) waits for a ready interface before a controlled reader opens the disposable installed editor. It holds the handle through project verification and closes it before the audio check. The before, held and after exclusive-read results stay separate. Four local trials using a disposable file, a real Windows handle and a Node child returned 0 before, 32 while held and 0 after release. The driver exited each time. This checks the observer separately from installation. [Windows evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/171) tracks native results.

A synthetic comparison distinguishes a cycle outside the monitor interval, a 40 ms space between logged passes, unknown clock activity, a quiet pass, an unmeasured interval and a measured one. See [the hardware research](../recovery/research.md). Physical recovery without SYNC remains unverified.
