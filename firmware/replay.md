# Replay lab for Bass and Keys

[Open the synthetic session](https://fantuz.github.io/KORG-VOLCA-revival/replay.html) · [Local copy](../docs/replay.html) · [Transport comparison](../recovery/tracecompare.md) · [KORG version notes](../recovery/manufacturer.md)

What happens when the MIDI clock vanishes in the middle of a chord? Press **Play**, choose **½ speed**, then jump to **Longest interval**. Listen first with **A · Hold**. Press **B · Release at 80 ms**, jump back and listen again. Mute the orange MIDI OUT lane to hear only the virtual instruments. Tap any event to inspect the clock index just after that command. Tap a lane label to mute or enable it. The horizontal position is time. Each lane scales its pitch range separately.

Two original [Test firmware 03 programs](performance.md) ran on virtual Cortex-M3 processors to generate the page. The browser plays simple synthesized tones. The page has no hardware access, connection to Studio projects, MIDI output or updater audio. Delay and cutoff show the virtual motion values for inspection only. Restarting the preview, changing speed and switching runs restart audible envelopes. The player is for listening, with no latency measurement implied.

## Example results

The downloadable CSV contains invented input and an independently written MIDI OUT line. The first section is approximately 120 BPM and the second is 100 BPM. A Stop, Position 3 and Continue precede the clock gap. The next clock index just after that position is 18. The second Continue matters only if the receiver has stopped.

| Synthetic observation over 192 clocks | A · Hold | B · 80 ms timeout |
| --- | ---: | ---: |
| Longest clock interval | 405 ms | 405 ms |
| Virtual timeout from log start | None | 3.017976 s |
| Bass VCO 1 / 2 / 3 attacks | 24 / 21 / 19 | 23 / 21 / 19 |
| Keys attacks, counting voices | 48 | 45 |
| Independent OUT attacks | 16 | 16 |
| Next clock index at final Stop | 138 | 129 |
| Still open / unmatched releases | 0 / 0 | 0 / 0 |

The nine incoming clocks between the gap and Continue advance A. In B they arrive while stopped. This is an illustrative policy choice. The log contains no measured instrument timeout. At slower tempos a short timeout can interrupt normal playing.

## Listen to a private log offline

Use Python 3.12 and the pinned [assembler and emulator](../bass/requirements.txt) from the project root. Start with an existing [normalized MIDI byte log](../recovery/midilog.md). Keep recordings, pattern libraries, screenshots, reports and derived pages private. Use a separate log per unit.

```console
python -m pip install -r bass/requirements.txt
python -m firmware.replay demo
python -m firmware.replay demo --csv
python -m firmware.replay run recovery/records/take.csv --page recovery/records/take.private.html
python -m firmware.replay run recovery/records/take.csv --timeout-us 120000 --library recovery/records/show.vlib --bass bass-a --keys keys-a --page recovery/records/show.private.html
```

Open the new file locally. The optional page must be new, end in `.private.html` and live outside `docs/`. Without `--page` only a JSON summary goes to stdout. The page includes relative timing, positions, note pitches, velocities, OUT channels and virtual motion. It omits raw private bytes, paths, record titles and unit aliases. The musical content itself may identify a performance. The public generator accepts no capture path or library.

By default both models use the example scores. A [sealed librarian index](../librarian/README.md) can supply one or both complete pattern IDs. Each selected record must have the right model and no listed gaps. Check the lane labels for **Library** or **Example**. The loader validates the index checksum and references without reading linked media. Validate the actual media separately. Neither a plausible score nor a checksum can authenticate an original performance.

## Compare motion on your own phrase

The [Keys motion example](https://fantuz.github.io/KORG-VOLCA-revival/keys.html) illustrates all three behaviors with synthetic sound. To inspect your own score, include a stopped seek or a Stop and Continue inside a step with smooth cutoff or delay motion.

```console
python -m firmware.replay run recovery/records/take.csv --library recovery/records/show.vlib --keys keys-a --compare-glide --page recovery/records/motion.private.html
```

Use `--compare-glide` for [Phase, Hold and Glide](keys_variant.md) or the existing `--compare-keys` for Phase and Hold only. The three-run JSON groups changes under `motion.hold` and `motion.glide`, both relative to Phase. Each run uses the same clock policy, with the timeout disabled unless you supply `--timeout-us`. The command checks shared note spans, transport, Bass steps and motion timing and reports the changed sample count and first changed time. Use **First change** if available, then switch between the available modes to read cutoff and delay values at the same instant. No change is expected for uninterrupted playback from Start. Private replay uses simple tones for the shared notes. Only the public Keys example applies its illustrative filter and echo.

## Reading the evidence

- Choose a complete passage up to 8,192 bytes and 120 seconds. Include an incoming Start or Continue and at least two strictly increasing incoming clocks. Time zero is the first byte. Continue without an earlier position starts with the virtual default of zero. Start from a known boundary to make a comparison meaningful. System Reset on input and SysEx are outside the replay model.
- Only IN bytes reach the processors. Channel messages do not program the scores. A completed Song Position Pointer is shown even when ignored while running. The virtual position changes only on a valid stopped seek. No clocks, Stop or final silence are invented.
- The optional deadline is evaluated before any byte at the same time. OUT events can show that time has passed but cannot refresh the clock. The second run waits for Start or Continue after timeout. The first run has no deadline.
- The virtual Keys processor computes up to four subdivisions at a clock. For listening they are spaced within the interval bounded by the following clock, Stop, enabled timeout or log end, whichever comes first. This interpolation is an estimate. Exact command times and captured OUT note completion times come from the byte log.
- Releases match the earliest open attack of the same track, channel and pitch. Open notes end only in the preview. The report lists them separately from unmatched releases. The five-element arrays follow the order printed in the summary. Zero-duration notes remain in the data. Very dense input can exceed the preview voice limit.
- To compare two observations, run [tracecompare](../recovery/tracecompare.md) on the original normalized logs. The five listening lanes are separate performances. No claim is made that a modified MIDI output mirrors every internal voice or that firmware or memories were restored.

## Reproduce the public page

```console
python -m firmware.replay publish-demo
python -m unittest firmware.test_replay
node firmware/test_replay_ui.cjs
```

The page test uses Playwright with muted Chromium. It checks that audio scheduling starts only on request, transport navigation, timeout, switching, mute, the CSV download, four widths and absence of network subrequests.
