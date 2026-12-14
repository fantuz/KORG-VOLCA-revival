# Compare repeated Studio renders

Use [render_compare.cjs](render_compare.cjs) to answer two questions. Does the same Studio edition produce identical samples on a second export? Does a different edition change the sound of the same score? For playback deadlines and Live timing, use the separate [real-time comparison](benchmark.md).

## Run the test

Start in the repository root with Node, Playwright and the chosen browser installed. The optional `--stems` pass uses Python 3 with its standard ZIP reader. Set `PYTHON` to the interpreter path if needed. Use trusted, local, standalone Studio HTML files. Supply each as `label=path`, listing the baseline first. To check only the current build, omit the named files.

```console
node workstation/render_compare.cjs --browser=chromium --runs=3 --stems --json=build/renders.json 1.5=build/versions18/1.5.html 1.6=build/versions18/1.6.html 1.7=build/versions18/1.7.html current=studio.html
```

Use a new JSON filename on every run. Other browser choices are `chrome`, `msedge`, `firefox` and `webkit`. The browser must support offline Web Audio. Each pass opens a fresh temporary context, blocks HTTP requests and rejects MIDI access. The report contains edition labels, platform and browser versions, hashes and measurements. Use public labels. The tool does not save project or audio files.

## Read the results

Each run renders the [six-note Bass phrase](benchmark.js) at 44.1 kHz in stereo. The tool checks that every edition uses the same generated score and detects all six attacks. An attack crosses 0.002 of full scale on either channel after at least 100 ms below threshold or at the start of the recording.

| Field | Meaning |
| --- | --- |
| `vsFirst` | Compares a repeat with its own edition’s first render. |
| `vsBaseline` | Compares a later edition’s first render with the first listed edition’s first render. |
| `pcmHash` and `stemsHash` | SHA-256 of the Bass audio bytes and, when requested, all stem audio bytes in part order. File headers and session metadata are excluded. |
| `changed`, `peak`, `rms` | Count of different interleaved samples, maximum absolute error and root mean square error. The last two use signed 16-bit sample units. Left and right are counted separately. |
| `maxAttackShiftFrames` | Largest absolute change in the six detected attack positions, in stereo frames. One frame is about 0.023 ms. |
| `changedStems` | Only the stems with different samples. Part numbers start at one. The two first nonzero frame positions use zero-based indexing, with −1 for silence. |

The optional pass repeats the [Night Transit DAW fixture](hosts.md), bars 2–4. It checks 23 stereo stems of 251,370 frames each, including three silent parts. It compares the original audio at the same frame positions, without rescaling or alignment. A length change stops the test. A different hash alone cannot establish a timing change.

For [issue #36](https://github.com/fantuz/KORG-VOLCA-revival/issues/36), compare reports from different hosts with the same HTML hash, score hash, browser build and options. A matching run establishes repeatability only for those trials. Continue checking each DAW against its own exported stems and retain the original WAVs for exact reproduction.
