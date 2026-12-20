# When the Mac clock slows down

Play a short local piece, open **MIDI → Timing** and inspect **Audio clock**.
A reading of 100% means that about one second of rendered audio advanced
in one second on the computer. A reading of 50% means it took twice as long.
The last sample covers about a second. Run a [one-minute rehearsal](long-rehearsal.md)
for a block-by-block comparison with and without the backing parts.

## What Studio does

Studio 2.12 compares the two clocks during local transport. Two consecutive
samples below 80% or two above 120% produce a warning. For a busy step with
at least eight audible events, Studio can then prepare up to 208 ms ahead
in Live or 400 ms in Balanced. These are **audio** milliseconds. On a slow
device, the corresponding wall time can be longer. Prefer Live if you make
late edits. Changes to already prepared sounds can wait for a repeat.

A healthy sample clears this protection. So do stopping and starting again,
arming note entry or using external MIDI. Stage keeps its fixed window.
Existing safeguards for timer gaps, dense rolls and first chords still apply.
Studio keeps the score tempo and event times intact. This helps with
setup deadlines. It cannot speed up a slow output device or guarantee a
performance in real time. A [stopped device](audio-recovery.md) needs
separate recovery.

On macOS the desktop app requests
[prevent-app-suspension](https://www.electronjs.org/docs/latest/api/power-save-blocker)
while Electron reports [audible output](https://www.electronjs.org/docs/latest/api/web-contents#event-audio-state-changed).
It releases that request on silence, system suspension, renderer loss or
window destruction. The display can still sleep. The desktop packaging test
holds the same request explicitly for its muted timing runs. The browser
and the interactive silent rehearsal have no such request.

## Check a physical Mac

Use the same connected output, sample rate and song in Studio and Chromium.
Compare a foreground window with playback while a DAW is in front. Record
elapsed time, audio time, maximum wake gap and late voices separately.
Repeat after sleep using Restore audio and a manual restart. A clean capture
can still have slow playback. A large timer gap with matching elapsed and
audio times points to a different scheduling issue.

Before relying on a live setup, investigate a persistent warning with
another output or audio session. [Issue #170](https://github.com/fantuz/KORG-VOLCA-revival/issues/170)
tracks the hosted Mac observations and remaining physical comparisons.
