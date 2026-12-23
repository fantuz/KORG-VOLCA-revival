# Recover and audition a MONOTRIBE Live original

[Listen to Ribbon Relay](https://fantuz.github.io/KORG-VOLCA-revival/#ribbon) · [Open Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Project exchange](../monotribe/studio.md)

## Keep two versions of a performance

1. In Live, open **VOLCA Studio**. Leave **Keep exact Flux** and **Include a full Live original** checked, then choose **New Studio project**. Review the conversion before saving. The original includes both units, the chain, selection, sound settings and unused patterns. It excludes device identities, local calibration, temporary launch requests and unsaved input.
2. Open that project in Studio. Edit the grid or a CC curve, then stop playback and choose **Monotribes → Live original**. Use the audio player to compare the stored performance with your edits. Pick an individual pattern to check a less obvious part. The preview runs locally with the simulator’s synth and drums at the original tempo. It sends no MIDI.
3. **Save Live set** exports the complete source. **Save WAV** renders the chosen performance as mono 44.1 kHz PCM. Studio playback, stems and ordinary WAV export still use Studio’s own arrangement and voices.
4. On import into Live choose **Open original Live set** to recover the archived musical data. Choose **Import both units** for the current Studio grids and takes. **Update a copy** leaves any earlier original unchanged. To store a new original, create a new project.

Project JSON and **Project MIDI** retain the complete set, including inaudible material. Sequence-only MIDI cannot restore it. To share without that copy, use **Remove original**, then save a new file. Undo can bring it back. The editable notes, controllers and other takes still travel with the song. Keep your original files separately.

For Studio 2.26, clear **Include a full Live original** in a new export. For 2.25 and earlier, also clear **Keep exact Flux**. Projects remain subject to the 4 MiB interchange limit.

## Verify an exported copy

From the repository root, compare the original simulator JSON with a Studio download. Both commands read local files without opening any ports.

```sh
node recovery/monotribe_original.cjs before.json after.volca.json
node recovery/monotribe_original.cjs before.json after.mid
```

The report checks every saved field and every pattern, including inactive sounds and controls. It compares the virtual Thumb sequencer trace with a separate JavaScript replay, then renders both with the same Live audio engine. It compares floating-point audio for each pattern and the saved playback order. An unused pattern can change while playback remains identical. The report identifies affected sections without printing notes, file paths or patch values.

Exit 0 requires exact musical data, frames and audio. Exit 1 indicates missing original data or a difference. Exit 2 indicates invalid input, plain MIDI or unreadable data. Keep both files when a check fails. Reopen the original in Live and inspect the [Flux](monotribe_flux.md), [drums](monotribe_drums.md) and [motion](monotribe_motion.md) separately.

## Physical evidence still needed

[KORG’s version notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) describe using noise for sample and hold and passing a linked sequence to the next unit after the eighth step. The simulator saves a reproducible random seed. Exact repeatability in software gives no evidence that a physical noise source should repeat sample for sample. For existing hardware captures, compare held intervals, the timing of the handoff, and gate and level changes for each unit separately. Keep raw captures unchanged.

[The owner’s manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) distinguishes startup choices from saved sequences. Keep a record of the startup selection alongside any existing sequence evidence. These checks validate simulator records only. Neither instrument’s memory, retrofit or independent hardware restore has been verified.
