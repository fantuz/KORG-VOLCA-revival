# Check one session across DAWs

**13 December 2026.** The [Ubuntu 24.04 run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49162888552) used Chrome 158 to generate the example. LMMS 1.2.2 at 1× matched the reference sum in every section and the final tail with a zero-frame offset. The [default oversampling run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49162812544) exceeded the waveform tolerance in the first section. Ardour 8.4's reader matched all 46 channels.

## Results in the loaded applications

The [combined run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49166484731) used one generated ZIP on Ubuntu 24.04 x86-64. The [saved REAPER report](reaper-7.86.txt) includes every track peak and the final second of each take. A second comparison on Windows used the downloaded ZIP and the two Linux renders.

| Application | What passed | Limits |
|---|---|---|
| REAPER 7.86 | Opened the original RPP without relinking. All 23 stereo sources resolved beside the project at normal speed and zero offset. All three scene markers, four instantaneous timing points and the final beat position matched. | One Linux evaluation using a virtual display. A copy with only output settings added rendered exactly 251,370 stereo frames. Every 16-bit sample matched the manual sum. |
| LMMS 1.2.2 | The mix at 1× started at frame zero. Largest difference was one 16-bit unit. | Fixed grid. The additional 66,070 frames after the release were silent. |
| Ardour 8.4 | Matched lengths, peaks and position-weighted sample sums for 46 channels. | Audio reader only. The arrangement editor and mixdown were outside this test. |

**Startup matters.** In the [first timing check](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49166188175), REAPER's immediate query returned 4/4 at 120 BPM. The next run recorded that same default, then let the application process events for one second before measuring the same unmodified project. The loaded map matched the table below. The export needed no correction.

## What to expect

The [Night Transit fixture](host.cjs) uses the public demo, no private song and no live ports. It exports bars 2–4 of `AABC`. It turns the levels down for an unclipped sum, pans the first Bass oscillator left, pans Keys right and mutes the second Bass oscillator. All **23 stereo WAVs** start at zero. Twenty contain audio. Bass VCO 2, Clap and Crash are silent.

| Source bar | Scene | Seconds | Stereo frame | Quarter notes from start | Meter | BPM |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| 2 | A | 0 | 0 | 0 | 3/4 | 100 |
| 2, halfway through beat one | A | 0.3 | 13,230 | 0.5 | 3/4 | 150 |
| 3 | B | 1.3 | 57,330 | 3 | 7/8 | 150 |
| 4 | C | 2.7 | 119,070 | 6.5 | 4/4 | 120 |
| End of sequence | | 4.7 | 207,270 | 10.5 | | |
| End of WAVs | | 5.7 | 251,370 | | | |

The starting tempo comes from *before* the selection. On import, look for a change halfway through the first quarter note, three scene markers, 251 note attacks and a release beyond the final bar. The sounding notes end at different times. Compare the clip lengths and the release, including the Monotribe A synth.

## Make a fresh example

From the repository root use Python 3.10+, Node 24, Chrome or Edge and `playwright-core` 1.62.1 available to Node. The [Ubuntu workflow](../.github/workflows/interchange.yml) checks the driver checksum and uses the runner's Chrome. Windows defaults to Edge. Set `STUDIO_BROWSER` to choose another installed Chromium channel.

```sh
node workstation/host.cjs build/hosts
python -m workstation.host build/hosts
```

Use a **new directory** each time. The first command runs Studio's offline synthesis and downloads the ZIP in a muted browser. The second extracts the generated ZIP, reads the MIDI independently and checks the cues, manifest, REAPER media references, WAV lengths, silent parts and tail. Use this command only with the generated example.

## Compare a DAW render

Extracted WAVs play at their original rate. Import all at time zero with stretching, automatic fades, normalization, effects and dither off. Keep pans centered and faders at unity. Leave the MIDI instruments silent. Export 44,100 Hz stereo, signed 16-bit PCM through at least 5.7 seconds. Compare using the last command below.

```sh
(cd build/hosts && xvfb-run -a lmms --render session.mmp -o rendered.wav -f wav -s 44100 -x 1)
python -m workstation.host build/hosts --render build/hosts/rendered.wav
```

For a sample comparison, keep LMMS at **1× oversampling** with `-x 1`. [LMMS 1.2.2 defaults to 2×](https://github.com/LMMS/lmms/blob/v1.2.2/src/core/main.cpp#L166-L168). Specifying only the output rate still allows the mixer to [resample the source](https://github.com/LMMS/lmms/blob/v1.2.2/src/core/SampleBuffer.cpp#L656-L717) and [convert the mix back](https://github.com/LMMS/lmms/blob/v1.2.2/src/core/audio/AudioDevice.cpp#L93-L105). Those steps can change individual samples.

The [LMMS session](lmms.md) uses the aligned audio on a fixed 4/4 grid at 100 BPM. Its ruler cannot validate the tempo changes. The [comparison](host.py) places the 23 decoded WAVs at zero, sums both channels independently and measures one shared start delay up to 80 ms. Within each timing section and the final tail, the worst sample error must stay within 1% of that channel's peak or four PCM units, whichever is larger. Additional silence after the release is allowed.

## Read all WAVs in Ardour

```sh
python -m workstation.host build/hosts --ardour
```

Run on a fresh Linux runner with Ardour 8's `ardour8-lua`. The [script](host_ardour.lua) creates a disposable session using Ardour's [dummy engine](https://github.com/Ardour/ardour/blob/8.4/luasession/luasession.cc). Its [audio reader](https://github.com/Ardour/ardour/blob/8.4/libs/ardour/readable.cc) loads each stereo source. For each of 46 channels the comparison checks the length, absolute peak and sum of signed PCM samples weighted by their one-based frame positions. This checks decoding and channel order. It does not exercise Ardour's graphical editor, tempo import or mixdown.

## Inspect the loaded REAPER project

Open the generated `session.rpp` in REAPER with its sibling media, ZIP and cue sheet still together. Record any missing-media or relinking prompt. Run [host_reaper.lua](host_reaper.lua) as a [ReaScript](https://www.reaper.fm/sdk/reascript/reascripthelp.html) on this active project. Read `host-reaper-<timestamp>.txt` beside the session. The script inspects the running host's timeline and media without starting playback or saving the project.

Look for the host version and final `PASS` line. The check covers scene markers, tempo, meter, quarter-note positions, 23 sibling file paths, zero item positions and take offsets, playback rates, source lengths, three silent parts and a release tail. Check the mixdown independently as above. A text inspection of the RPP alone cannot establish how REAPER loads it.

The optional **Studio interoperability** workflow input `reaper` defaults to off. Enable it only when authorized under the [REAPER evaluation terms](https://www.reaper.fm/download.php). The workflow checks the [published archive hash](https://www.reaper.fm/download.php?hashes=1#linux) and runs [the inspection and render](host_reaper.py) on a disposable Linux runner. No REAPER binaries go into Studio or its artifacts. The render copy adds a 44.1 kHz, 16-bit stereo destination with dither off. To check that mix without allowing latency, extra samples or rounding differences, run this after extracting the generated example.

```sh
python -m workstation.host build/hosts --render build/hosts/reaper-mix/studio.wav --exact
```

Report host versions, operating system, whether relinking was required and the first discrepancy in [#24](https://github.com/fantuz/KORG-VOLCA-revival/issues/24). Keep personal files, absolute paths, device names and private audio out of the report.
