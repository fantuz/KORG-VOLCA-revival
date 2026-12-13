# Volca Revival roadmap

The milestones below describe an order of work. Their numbers refer to project milestones, independently of KORG's firmware versions. Dates after the listening preview remain open.

| Milestone | Focus | Evidence we want |
| --- | --- | --- |
| [Listening Preview 01](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/listening-preview-01) · 13 December 2026 | Listen and compare | A four-instrument comparison, a Classic Bass example, two illustrated control cards and reproducible offline notes |
| [0.3 · emulated](firmware/midi.md) | MIDI positioning and sync | Bass and Keys passed all 16,384 positions on a three-step loop. Start, Stop, Continue and the first shortened-loop drum fill passed offline. Physical timing remains open. |
| 0.4 | Keys, Beats and Kick | Compare dense chord changes against the Keys selector. Model Stutter and Roll timing, live overrides and mid-loop Active Step changes. |
| 0.5 | Personal music and Monotribe | Prototype a librarian that distinguishes programs, patterns, performance captures and incomplete records. Model seven-step hats over eight-step drums for 56 steps. |
| 0.6 | Independent recovery assessment | Identify exact hardware revisions, account for both controllers where present and document whether an authorized restore preserves personal data when SYNC fails. |
| 1.0 candidate | Hardware validation, one revision at a time | Consider an installable release only for a documented target with demonstrated recovery, preserved settings, physical musical tests and confirmed distribution rights. |

## Design priorities

**13 December 2026 progress.** [Test firmware 02](firmware/midi.md) combines the gate engine with MIDI transport and Keys tempo divisions. The [offline viewer](firmware/transport.html) shows what the code emitted. The [recovery drill](recovery/evidence.md) checks changed flash blocks. A new [performance comparison](recovery/timing.md) checks timing separately. Milestone 0.6 remains open pending physical evidence for both controllers and [service confirmation](recovery/bench.md) for each revision.

**Next for MIDI.** Compare a lost clock with a real Stop and evaluate an optional timeout against slow tempos and intentional pauses. Investigate separate Bass VCO timelines and Keys motion on a seek. Check the modified MIDI OUT paths independently when real captures become available.

**Preserve the panel.** Keep useful defaults, ordinary recall and save, and the printed control meanings. Give each new performance behavior an audible example and a test for leaving that behavior. Model automatic features before considering another key combination.

**Keep recovery work going in parallel.** The 0.6 milestone records the evidence needed for a decision. It does not postpone [independent recovery research](recovery/independent.md). A checksum, a processor feature and a successful return to service are three different findings.

**Keep reference material separate.** Preserve the exact version, test conditions and limits behind each observation. Compare a fresh Start with a [positioned Continue](PRESERVATION.md). Keep the two Monotribes' records separate even when they sound alike.

## Feedback that helps

[Open an issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/new) with the preview name, timestamp, what you heard and what you expected. For example, compare the fifths at 10 and 12 seconds. Would a single bar make the phrase clearer? For a model discrepancy, include a minimal sequence of notes or steps and the expected event order.

Please omit firmware, device dumps, serial numbers, private recordings and credentials. Listening feedback needs no instrument or update.
