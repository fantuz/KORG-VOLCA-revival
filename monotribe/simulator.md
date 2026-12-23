# Dual Monotribe firmware simulator

**[Play in a browser](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html)** · [Standalone HTML](../docs/monotribe.html) · [Flux, sound, patterns and MIDI sync](performance.md) · [Compare two saves](../recovery/monotribe_performance.md)

This experiment runs a new sequencer for two virtual instruments. Open the page, choose **Link** and press **Play**. The first loop takes four seconds at 120 BPM. For offline use, download the HTML file and open it locally. The page needs no external libraries or samples. [Note input, output and clock](live.md) each require an explicit selection. Save your work before closing the tab.

## Hear what a skipped pad changes

1. Choose **Unit B**. Select the hat’s striped eighth pad. **Audition** plays its saved contents in isolation, including two strikes in each half.
2. Select position **16** in the sequence trace. B has reached the eighth position of its turn, but its seven active hats have already wrapped to pad 1. Expand **Show tick events** to inspect the six snare hits at ticks 0, 4, 8, 12, 16 and 20.
3. Click **Skipped** in the editor to restore hat 8. The trace at position 16 now shows hat 8. Restoring the stored hits shortens the full A/B phase cycle from 560 to 80 positions. Use **Undo** to compare.
4. Select position **17**. A is back on kick 1 and synth pad 4. The synth has advanced eight times through a five-pad phrase. On the unedited demo, B returns to hat 2 at position 25.

| Control | What it changes |
| --- | --- |
| A or B under Playback | Play just that unit |
| Link | Alternate eight global positions per unit, preserving the resting unit’s place |
| Both | Advance both instruments on every position |
| Unit A or Unit B | Select the panel for editing independently of playback |
| Active Step | Toggle pads directly on the grid. Each part must keep at least one active pad |
| Clear pad | Silence both halves while retaining the pad’s position and active state |
| Wave, Envelope, Filter cutoff | Shape the chosen unit’s synth preview |
| Sequence trace | Select a position, step through a handoff or inspect another 32-position window |

The two marks on a pad show its opening and midpoint. The white strips mark the current physical pad of each part on the selected unit. The miniature bars below the panel show event density in four six-tick intervals. Expand the trace for exact tick positions, pitches and levels. Tildes mark continued notes. Pitch zero is a playable note.

**With Chain off, playback loops the displayed 32 positions.** It does not advance to the next window by itself. An edit stops playback. The transport’s return button moves to the first position of the window. The left and right arrows beside its range select earlier or later windows. A new window starts without any previously held sound. The last window can extend into the following cycle. For a performance spanning all 560 demo positions, export the full cycle as MIDI.

## Keep a project or take it to a DAW

**Save project** stores both units, including disabled material, tone controls, tempo and playback mode. **Open** validates legacy `monotribe-panel/1` files and all three [set versions](live.md#save-the-performance) before replacing the project. [Studio projects](studio.md) open with a conversion preview. It does not restore the playback cursor, selected pad or undo history. Keep these local files separate from Studio projects and hardware backups.

| Export | Contents |
| --- | --- |
| Loop audio | A mono 44.1 kHz, 16-bit PCM WAV with the simulated synth and drum sounds |
| Loop sequence | The displayed 32 positions, rebased to MIDI tick zero |
| Full cycle | One complete phase cycle from position 1, including silent turns |
| Loop event trace | Absolute zero-based frame indices and local positions, one-based physical pad numbers, gates, ties, drum strikes and synth levels |

[Chain exports](performance.md#arrange-and-export) follow the saved order and include separate audio, MIDI and trace options. All MIDI exports use Standard MIDI File format 1 with 96 ticks per quarter, tempo, 4/4 time, named tracks and CC11 for synth expression. Consecutive tied pad segments form one held MIDI note. Flux slides use pitch bends and can reattack on very large jumps. The synth normally uses velocity 96 for a main attack and 86 for a midpoint. [Recorded CC11](motion.md#keep-the-right-files) takes over expression for that turn, with pad level folded into attack velocity. Drum notes last one tick. Assign each drum track to a kit listening across its channels. Channel 10 remains available to Studio’s Beats lane.

| Unit | Synth | Kick (36) | Snare (38) | Hat (42) |
| --- | ---: | ---: | ---: | ---: |
| A | 5 | 6 | 7 | 8 |
| B | 9 | 11 | 12 | 13 |

Studio’s MIDI importer recognizes the instrument labels and channels. Its eight-pad lanes can simplify rolls, expression, long sequences and handoffs. Reopen saved panel JSON to continue editing the exact pad layout. No export contains SYNC data or an installer.

## What the virtual firmware does

The [314-byte Thumb-2 program](../firmware/tribe.s) reads a four-byte header and two 256-byte banks of pad records. It selects the instrument, computes each active pad’s physical number, checks whether a gate can carry, clips gates at a midpoint and distributes drum strikes. Each playing unit emits an 88-byte frame per position. Synth pitch 255 is the internal rest marker. Zero drum level is silence. The CPU receives raw pad settings, with no precomputed performance or timing decision.

The browser’s [small instruction interpreter](cpu.js) runs the bundled program for each visible loop. It checks every decoded frame against the [browser sequencer](panel.js). The page builder also embeds the unedited demo trace from [Unicorn](../firmware/tribe.py), checked against the [Python model](panel.py). The 32-step demo takes 16,584 interpreted instructions. This number describes the virtual program’s work, not the device’s clock speed. Audio synthesis, solo pad audition and full-cycle MIDI rendering are separate software functions.

A second [ribbon program](../firmware/ribbon.s) produces tick-level pitch and gate traces for Flux. [Verify a set or chain](performance.md#verify-a-set) using the same dependencies below.

The pad code SHA-256 is `c80e2fbcadca6099711a112f011312d4a970ac64dfde2d74a5b2fdf7d088eda2`. The instruction interpreter supports only forms used in the two programs. No project can supply executable code.

## Verify your own loop

Use Python 3.12 and the repository’s pinned assembler and CPU emulator. Save the panel JSON and loop event trace to a private directory. From the repository root, substitute those file paths. Use the first displayed position minus one as the start. For positions 33–64, for example, use `--start 32`.

```console
python -m pip install -r bass/requirements.txt
python -m firmware.tribe Monotribe-panel.json --count 32 --start 0
python -m monotribe.panel Monotribe-panel.json --count 32 --start 0
```

To check the entire exported trace, run this in Python from the same directory.

```python
from pathlib import Path
import json
from firmware.tribe import check

project = json.loads(Path("Monotribe-panel.json").read_text(encoding="utf-8"))
trace = json.loads(Path("Monotribe-trace.json").read_text(encoding="utf-8"))
assert check(project, 32, trace[0]["index"]) == trace
```

To regenerate the self-contained page and repeat the automated comparisons, use Node 24 and Playwright with Chromium for the last check.

```console
python -m monotribe.page
python -m unittest monotribe.test_sequence monotribe.test_synth monotribe.test_linked monotribe.test_panel monotribe.test_page monotribe.test_flux firmware.test_tribe
node --test monotribe/test_cpu.cjs monotribe/test_audio.cjs monotribe/test_midi.cjs monotribe/test_performance.cjs monotribe/test_clock.cjs recovery/test_monotribe_performance.cjs
node --test monotribe/test_dub.cjs monotribe/test_ports.cjs monotribe/test_studio.cjs recovery/test_monotribe_flux.cjs
python -m unittest recovery.test_midilog recovery.test_monotribe_log recovery.test_monotribe_offset
node monotribe/test_panel_ui.cjs
node monotribe/test_clock_ui.cjs
node monotribe/test_performance_ui.cjs
node monotribe/test_ports_ui.cjs
node monotribe/test_live_ui.cjs
node monotribe/test_clock_out_ui.cjs
node monotribe/test_calibration_ui.cjs
node monotribe/test_overdub_ui.cjs
node --test workstation/test_native.cjs recovery/test_monotribe_drums.cjs
node workstation/test_native_ui.cjs
```

The CPU tests exercise skipped pads, rests, roll collisions, zero pitch, all 24 gate lengths, handoffs, the final 16-bit position and the program’s memory limits. Forty generated edits compare both interpreters with both reference models. The browser checks cover legacy and extended saves, invalid imports, mouse and keyboard recording, chained playback, fake MIDI inputs, clock loss, downloads and unwanted requests.

## Evidence and assumptions

KORG’s [sequencer overview](https://www.korg.com/us/products/dj/monotribe/page_3.php) describes the eight buttons and Active Step. Its [version 2.1 overview](https://www.korg.com/us/products/dj/monotribe/page_1.php) documents intermediate events, individual part lengths, synth volume recording, adjustable drum rolls and linked turns. The [owner’s manual](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=14) describes step and gate behavior.

This project chooses a sixteenth-note grid of 24 ticks per pad, 12 ticks per half, 1–4 evenly spaced strikes per nonzero half and one synth volume value per pad. The audio model keeps the oscillator and envelope going on a valid tie and smooths level changes. A linked handoff cuts the outgoing unit’s tails. Eight-position turns and local phase retention with different part lengths remain hypotheses for the physical instruments.

The experiment uses original code. Its ribbon sampling, analog sound, pattern chaining and MIDI clock follower are software models. KORG firmware, chip interrupts, physical SYNC signals and retrofit circuitry are outside the simulation. It cannot back up, recover or update a device. Keep any eventual observations for A and B separate in the [SYNC worksheet](../recovery/tribe_sync.md). The [physical validation tracker](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) remains open.
