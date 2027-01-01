# Studio 2.51 checks

[Playing guide](guide-2.51.md) · [Local commands](../DEVELOPMENT.md#studio-251) · [Release evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)

## Placement

The [browser test](test_rack251_ui.cjs) uses a silent output and simulated input. Chromium, Firefox and Edge placed Keys, Kick and FM in the second A of ABA and Kick alone in the first A. Removal and Undo restored both clips. A project round trip kept the three source parts. At 960 PPQ the MIDI file had 28 tracks with tempo events at ticks 0, 2880 and 7200. Bar 2 stayed silent. The bar 3 stems had signals only in Bass (FM), Keys and Kick. A browser reload recovered the same draft. Tests also cover grouped and merged MIDI files, held notes across range starts and clipped song ends in [the core checks](test_rack251.cjs).

The setup uses 3/4 at 120 BPM, then 7/8 at 100 BPM and a change to 200 BPM one quarter into bar 3. The layer starts by arrangement position even when a scene letter repeats. A software signal is insufficient to establish timing or sound on hardware.

## Panels

A selected FM routing, 2.54 ratio and octave survived their relevant operations. The recorded first note was MIDI 60. The first pad and replay produced local signal. The page requested no MIDI access on load. The split Drum test rejected a collision, opened the saved Rack profile and received six same-pitch notes on channels 1–6 as six parts. Channel 7 was ignored. CC 28 on channel 6 changed only part 6 pitch. Independent observations are tracked in [#334](https://github.com/fantuz/KORG-VOLCA-revival/issues/334).

## Timing

A local 7.5-second Chromium check delivered 20/20 probes without late voices or restarts in each buffer. Wall minus audio time was +1.6 ms for Playback and +5.9 ms for Interactive in that order. A single pair is insufficient to choose a buffer. Mac release checks reverse the 2.50 order, use Interactive first in the long pair and repeat the Intel desktop minute on the same process. See [Intel](https://github.com/fantuz/KORG-VOLCA-revival/issues/57) and [Apple silicon](https://github.com/fantuz/KORG-VOLCA-revival/issues/170). Trial order, operating system load and host can all influence results.

## Recovery

The [virtual restore page test](../recovery/test_restore_ui.cjs) rejected an invalid FM operator level and restored the original project bytes with placed Kick and FM parts intact. It also checked ten interrupted restores.

The [disposable rehearsal](../recovery/partial_rehearsal.py) checks three possible outcomes at each of 69 Drum stopping items, then removes one FM record at a time across 48 saved slots. A missing program can change which sound a preserved sequence recalls. [Sources and limits](../recovery/research.md) distinguish the two models. Windows upgrade and file-reader checks use disposable profiles with the [published 2.50 inventory](installations-2.50.json). Physical writes, restores, MIDI modifications and analog calibration remain untested.
