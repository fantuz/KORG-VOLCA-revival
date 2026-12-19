# Preserving a performance

Studio 2.7 adds [position-level backup comparisons](recovery/archive_compare.md#inspect-changed-instruments) and [several Monotribe cycles](recovery/tribe_sync.md#compare-several-cycles). Keep routing plans and private worksheets separately from project files.

Studio 2.6 can [compare two verified backups](recovery/archive_compare.md) without loading them and [document handoffs between two Monotribes](recovery/tribe_sync.md). The SYNC worksheet is a separate private file.

[Studio 2.5 backup histories](recovery/archive_history.md) help you verify copied files and check that earlier entries are unchanged. [Compare each Monotribe](recovery/record_compare.md) against its own earlier records. See [the evidence limits](recovery/research.md).

[Inspect a backup in Studio 2.4](recovery/inspection.md) without restoring it or changing recent history. Check manual coverage separately from virtual slots. [Compare Kick and Beats records](recovery/record_compare.md) by step or lane, including gaps in the observations.

[Studio 2.3](recovery/migration.md) changes a passphrase on a separate copy and verifies the downloaded file. [Bass and Keys comparison](recovery/record_compare.md) keeps differences and gaps separate. [Independent recovery notes](recovery/research.md) cover evidence, retention and the remaining physical limits.

[Studio 2.2 backups](recovery/protected.md) support passphrase protection and selective restore. [Bass and Keys records](recovery/bass_keys_records.md) preserve separate step observations and Live edits. [Research notes](recovery/research.md) distinguish archive verification from physical recovery.

[Studio 2.1 crash recovery](recovery/crash.md) covers interrupted transactions, recovery after a restart and the limits of local copies. Compare [each instrument’s working and saved observations](recovery/instrument_records.md) separately.

[Studio 2.0 recovery review](recovery/rollback_evidence.md) separates file integrity, virtual rollback and evidence for resuming a performance.

In [Studio 1.9](https://fantuz.github.io/KORG-VOLCA-revival/#librarian), compare the [current workspace and a verified backup](recovery/restore_previews.md). If the original FM slots match but a performance differs, examine [Warp, tempo ratio and expression](recovery/preservation_review.md) in the saved evidence.

Use [Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) to keep [personal observations](recovery/coverage_map.md) alongside a private song and a virtual rig. A numbered phrase can select another voice after a bank edit. [Compare both inventories](recovery/librarian.md#original-fm-in-studio) and keep the original recordings and full evidence outside the archive.

[Try a full virtual restore](https://fantuz.github.io/KORG-VOLCA-revival/restore.html). Reopen a private Studio project byte for byte and compare 58 example sequences, seven live edits and a separate FM voice bank. [What survives](recovery/restore_evidence.md) explains where the simulation ends. [Check the FM links](recovery/fm_slots.md) using private fingerprints.

[Independent research](recovery/research.md) covers KORG release histories, author notes, forums, retrocomputing references and repeatable checks. [Replay lab](firmware/replay.md) now separates the recorded MIDI output from two virtual scores.

Research notes, 13 December 2026. The aim is to make a musical result reproducible years later, even if a particular instrument or editor stops working. A firmware version alone cannot tell us how a phrase sounded.

## What to keep

| Record | Contents | What it can establish |
| --- | --- | --- |
| Instrument | Private alias, exact model and revision, main and panel versions, MIDI modification, global clock and sync settings | Which instrument produced a result |
| Music | Original personal programs and sequences where export is supported, pattern grid, active steps, knob photos, motion, ties and slides | How to recreate a phrase and what a file export omits |
| Performance | Short audio reference, tempo, clock source, start position and any observed MIDI events | What changed in sound, timing or note order |
| Software | Manufacturer page, region, version, date observed, local digest, tool version and result | Whether two files match and which procedure was tested |

Start with a private copy of the [instrument log](recovery/inventory.csv). Record unknown fields explicitly. Separate a listening reference, a data export and a complete restore. An audio example cannot prove that a pattern will survive a restart. Keep original personal material separate from conversions. Share only observations you have permission to share, with identifying information removed.

## Reopen a sketch before relying on it

The [offline librarian](librarian/README.md) can keep different versions of a working phrase and a saved slot. Use its coverage report to find unchecked memories and conflicting observations on each instrument. Check the stored fingerprints against the original audio, incoming MIDI, modified MIDI OUT and panel records. Then listen to the reopened transcription. A matching recording hash and a convincing transcription answer different questions.

The [recall research](recovery/recall.md) identifies controller values that panel photos miss. In the [listening example](librarian/studio.html) the two Monotribes differ by a single rest. Keep their unit aliases separate even when kick and snare are identical.

## Projects worth comparing

| Project | Evidence | What to try here |
| --- | --- | --- |
| [BEATROOTS](https://github.com/pauloricca/beatroots#expected-sha-256-values) | The author's published stock Beats 1.04 WAV digest matches [our catalog](recovery/catalog.json) in full. The project changes the PCM parts and specifies when knob values take effect. | Record the exact stock file and controller versions behind each result. Check that a suppressed hit leaves later PCM motion and Stutter intact. Matching input files provide no evidence that two modifications can be combined. |
| [mpasserini's Bass work](https://github.com/mpasserini/volca-bass-custom-firmware) | The author reports velocity and slide behavior for modified MIDI OUT and marks the project unmaintained. | Preserve tiny, repeatable event traces alongside the [Bass emulator tests](bass/test_firmware.py) so another maintainer can compare results. |
| [Pajen's Volca FM decoder](https://github.com/pajen/volcafmpatchdecoder) | Converts compatible recordings of programs to SysEx. | Keep the original program export, a named conversion and a separate sequence record. The [original FM manual](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=3) distinguishes these banks. Never count a converted patch as proof of a sequence restore. |
| [Clonotribe](https://github.com/Cumbiambero/clonotribe) | A VCV Rack reinterpretation of the Monotribe using a software sequencer. | Compare a seven-step hat against an eight-step drum loop for 56 steps. Keep two real Monotribes' observations distinct. A model is a way to test a musical idea. |
| [Hacktribe](https://github.com/bangcorrupt/hacktribe) | The Electribe project separates feature notes, recovery information and bug reports. | Separate musical examples from service procedures. No Electribe recovery technique should be assumed to apply to a Volca. |
| [Deluge Community](https://delugecommunity.com/downloads/) | The project discusses compatibility of saved songs when moving between versions. | Track reopening old work, preserving new work and returning to stock as separate tests. |
| [The Usual Suspects](https://theusualsuspects.io/docs/installation-guide) | The emulators and required manufacturer files are obtained separately. | Make the public listening experience independent of vendor files. Keep any authorized local software private. |

These projects are references. No third-party firmware was installed or tested for compatibility here.

## MIDI positioning without another button

[KORG's September 2019 release history](https://www.korg.com/us/news/2019/0910/) mentions MIDI Song Position Pointer for Bass 1.02, Keys 1.03, Beats 1.03 and [Kick 1.05](https://www.korg.com/us/support/download/software/0/726/3497/). The [Beats 1.04 notes](https://www.korg.com/us/support/download/software/0/141/1474/) also flag a motion-recording speed problem in 1.03. Include both issues in future regression tests.

Start with a four-pass phrase and locate a DAW partway through it. [MIDI Song Position Pointer](https://midi.org/summary-of-midi-1-0-messages) measures groups of six MIDI clocks. This test uses one sixteenth per position, all 16 steps active, no swing and a straight clock. The [drum tests](rhythm/test_midi.py) now exercise the following positions. [Test firmware 02](firmware/midi.md) handles incoming MIDI bytes on both Bass and Keys.

| Starting position followed by Continue | Expected next event in the model |
| ---: | --- |
| 0 | Pass 1, step 1 |
| 47 | Pass 3, step 16. Kick stays single. |
| 48 | Pass 4, step 1. The fill is due later in this pass. |
| 61 | Pass 4, step 14. The Beats snare fill begins. |
| 63 | Pass 4, step 16. The final snare and Kick Roll coincide. |
| 64 | Pass 5, step 1. The next four-pass cycle starts. |

A fresh Start from stopped resets the example to pass 1. On the shortened loop with pads 2, 5 and 16 active, position 11 reaches the fourth-pass snare and Roll on 16. Position 12 returns to pad 2 of pass five. The [ARM tests](firmware/test_midi.py) also check slides, ties and Stop. The active-step mapping is a project assumption. Analog SYNC and MIDI positioning are separate questions.

For eventual service comparisons, preserve [unsaved changes and pattern details](recovery/performance.md) and compare [clock and note timing](recovery/timing.md) alongside the hardware readback.

## What the listening preview preserves

**[Listening Preview 01](CHANGELOG.md)** gives musicians a dated comparison. The preview number is independent of the Bass profile versions and their common experimental 1.03 tag. The listening ZIP contains synthesized music, illustrated controls, listening notes, file hashes and a link to the tagged source. The field notes distinguish the two emulated Bass profiles, the isolated Keys selector and the two drum models. Hardware recovery remains unverified.

The [MIT license](LICENSE) covers the project's original contributions. See [the credits and scope](NOTICE.md). [GitHub automatically links source archives](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) in addition to custom assets. The [KORG software agreement](https://www.korg.com/us/support/download/software/0/140/4365/) includes restrictions on modification, redistribution and backups. Review the applicable terms for any separate manufacturer files.

Keep the evidence dated. The [Bass](https://www.korg.com/us/support/download/product/0/140/) and [Keys](https://www.korg.com/us/support/download/product/0/138/) listings show owner manuals dated March 2026 alongside 2019 updaters. Record document revisions separately from firmware dates. The age of a download alone does not establish that support has ended.
