# Monotribe A and B · What survived a performance restore?

[Open the simulator](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Panel and export guide](../monotribe/simulator.md) · [Compare saved and live observations](record_compare.md) · [Paired SYNC worksheet](tribe_sync.md)

The checker accepts [all three set versions](../monotribe/live.md#save-the-performance). It compares [controller points and per-drum settings](../monotribe/motion.md) in every pattern. For comparison only, earlier saves receive defaults for missing fields. These include sample and hold, the Classic kit, zero tuning, 100% level and decay, and empty controller lanes. Changing a dormant setting still counts. Compare simulator saves here, keep the [Studio original](../monotribe/studio.md) separately and use the [log inspector](monotribe_log.md) for MIDI evidence. [Compare exact Flux takes](monotribe_flux.md) between a simulator set and a Studio save.

An unchanged recording can hide an edit. A disabled pad can contain a fill for later use, a muted Flux lane can hold an entire ribbon take, and an unused pattern can be missing from the running order. Compare the editable project first. Check the musical rendering and the two physical instrument records separately.

## Try a recovery rehearsal

1. Save a simulator project. Retain this original in a separate location. Open a copy of it, save it again, then compare the files with the [local checker](monotribe_performance.cjs) from the repository root using Node 24.
2. For a deliberate difference, open the copy, select a skipped pad and change its stored pitch or roll without activating it. Save to another file. The checker should identify the unit, pattern, part and pad with `skippedBoth` true. A render of that loop could still sound identical.
3. For a linked performance, optionally compare two saved [Studio SYNC worksheets](tribe_sync.md) from the same setup. Retain the original timing evidence alongside them. The checker reads existing files only. It never requests a MIDI port or edits either project.

```console
node recovery/monotribe_performance.cjs original.json reopened.json
node recovery/monotribe_performance.cjs original.json edited.json
node recovery/monotribe_performance.cjs original.json reopened.json first-sync.json second-sync.json
node --test recovery/test_monotribe_performance.cjs
```

**Exit 0** means the normalized projects match and any supplied worksheets match. **Exit 1** means at least one content difference. **Exit 2** means invalid input or a read error. No worksheet gives `sync: null`. Physical recovery always remains unverified. A missing measurement in two identical worksheets stays missing.

| Finding | Interpretation |
| --- | --- |
| `sameProjectBytes` differs from `sameProject` | Formatting or conversion can change the bytes. The reader expands an old `monotribe-panel/1` save into one pattern with default settings before comparing it with a `monotribe-set/1` file. Keep both originals. A default inferred during migration cannot document an old physical setting. |
| `patterns` | Each entry identifies a changed, removed or added slot. Comparison follows stored slot numbers, including slots absent from the chain. Changed pads retain their physical number and list the changed fields. |
| `flux` | The enabled flag and stored events are separate. The report counts both event lists and gives the earliest start tick of the first differing event, even if only its gate or tie changed. Tick zero is the first tick of a local eight-position gesture. |
| `tone` and `analog` | The field names distinguish an oscillator or envelope change from filter, drive or sample-and-hold settings. A changed seed can matter on a later edit even when the current modulation depth is zero. |
| `changedOrderPositions`, `chainChanged`, `selectionChanged` | A repeated entry or a different selection can change playback without changing the patterns. Slot, pad, order and cycle numbers in the report start at one. |
| `sync` | Compare each unit’s live or saved source, startup choice, role, edge settings and Half Tempo. Each direction counts valid, missing and reversed observations separately. A changed first cycle can also mean a changed expected interval. Check `example` before interpreting a worksheet as an observation. |

The checker rejects malformed UTF-8, duplicate JSON keys, invalid disabled data, and unmatched worksheet pairs. It accepts up to 4 MiB per project and 24 KiB per worksheet. The report omits raw pitches, worksheet references and file paths. Keep the report private with the source files. A matching report cannot authenticate a file’s origin or confirm that the A and B labels identify the intended instruments.

## What evidence to retain for each instrument

**Ribbon range and Flux are separate controls.** KORG’s [owner’s manual, pp. 11–12](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=11) distinguishes chromatic Key mode from continuous Narrow and Wide operation. Wide ignores the octave selector. [Pages 14–15](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=14) describe continuous synth data with Flux and separately recorded gate lengths. Preserve the range switch, pitch path, gate boundaries, volume and original timing. Two similar note lists can describe different gestures.

**Check modulation separately from the sequence.** The [version 2.1 overview](https://www.korg.com/us/products/dj/monotribe/page_1.php) describes noise as the source for sample and hold, and volume automation while Flux is active. Record LFO target, rate, intensity and mode alongside filter and envelope settings. Save several passages of audio if available. A simulator seed makes a software performance repeatable. It provides no evidence of the random values produced by an analog instrument.

**Check the exact MIDI modification before interpreting a log.** For one particular retrofit, the [Amazing Machines MIDITRIBE I/O manual v1.0, PDF p. 18](https://amazingmachines.com.br/manuals/MIDITRIBE%20IO%20Manual%2020120218.pdf#page=18) describes rhythm triggers on channel 10, snare note 40, and a case where disabling an internal synth step could still leave an outgoing note. The maker’s [later OS 2.1 note](https://amazingmachines.com.br/products_miditribe.html) reports changed MIDI mute behavior. The simulator’s DAW mapping uses snare 38. The kits on these two units have not been identified. Preserve the actual messages, firmware evidence and adapter model for each one. Keep a mute separate from an Active Step skip. A missing outgoing note alone cannot establish either.

**Retain more than one clock record.** Preserve any available incoming MIDI clock and transport timestamps, separate physical SYNC observations and the audio take on a common timebase. Identify direction and clock source. KORG describes the eighth-position handoff and external Half Tempo in its [version notes](https://www.korg.com/us/products/dj/monotribe/page_1.php). A simulator chain order, a MIDI tempo event and a measured SYNC transition answer different questions. A worksheet records observations, without automatically binding them to a simulator project.

## Where recovery evidence ends

KORG’s [manual, p. 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) distinguishes the stored sequence from the sequence heard at startup. Keep live edits, saved state and startup evidence separate for A and B. Preserve what is already known before any recall or power change.

The [official 2.11 listing](https://www.korg.com/us/support/download/software/0/310/1473/) describes an OS updater. The [public schematic](https://www.korg.com/download/global/monotribe_schematic/monotribe_sch.pdf) covers the rhythm section. Neither establishes a full readback or an independent recovery path for either particular board. A project, MIDI file, performance WAV, trace or matching worksheet cannot replace unit-specific code, nonvolatile settings, calibration and user-data evidence. Keep the [hardware assessment](hardware.md) and [updater package discrepancies](analog.md#monotribe) open. All checks here used generated data.
