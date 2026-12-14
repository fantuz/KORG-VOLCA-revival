# What KORG’s release notes tell us about replay

Public sources reviewed 14 December 2026. Use the release history to interpret existing recordings. A version in the [package catalog](catalog.json), a MIDI chart revision and the installed version of one instrument are separate observations. None of these sources establishes an independent restore path when SYNC fails.

## Bass and Keys

KORG’s [10 September 2019 announcement](https://www.korg.com/us/news/2019/0910/) and the individual [Bass 1.02](https://www.korg.com/us/support/download/software/0/140/4365/) and [Keys 1.03](https://www.korg.com/us/support/download/software/0/138/4366/) notes describe two changes. Each model gained a global SYNC interval setting and a correction to MIDI Song Position Pointer. KORG does not specify the earlier seek error or the exact first note expected after a seek.

| Observation | What to preserve |
| --- | --- |
| Analog SYNC runs at half or double the expected rate | The [Bass manual](https://www.korg.com/us/support/download/manual/0/140/1958/) and [Keys manual](https://www.korg.com/us/support/download/manual/0/138/1970/) dated 16 March 2026 list global parameter 8. It selects one pulse per step or per two steps, with two steps marked as default. Retain the known interval at each end. Keys also has a separate tempo ratio of 1, ½ or ¼ that applies to MIDI and SYNC. |
| A setting seems to be missing | The [older Keys manual](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) ends its English global table at 7. The 2026 edition still mentions 1–7 in the instructions, yet the table includes 8. Record the document edition and leave the actual setting unknown without unit evidence. |
| Notes work but a seek seems ignored | Footnote 2 in the [Bass 1.01 chart](https://cdn.korg.com/us/support/download/files/5b722ac465bb10f1907528e571968f4e.pdf?response-content-disposition=inline%3Bfilename%3Dvolca_bass_MIDI_Chart_E.pdf&response-content-type=application%2Fpdf%3B#page=1) and [Keys 1.02 chart](https://cdn.korg.com/us/support/download/files/d9a276cdfce7ff88c32a38ba6f3ba8aa.pdf#page=1) ties reception of position, clock and transport to Auto clock mode. MIDI RX ShortMessage is a separate setting. Both charts predate the 2019 fix. The stock charts cannot describe an aftermarket MIDI OUT. |

### A comparison that can miss a seek

In a [raw MIDI log](midilog.md), an incoming `F2 03 00` means position 3, or 18 clocks from the beginning. `F2 04 00` means 24 clocks. The [MIDI Association message table](https://midi.org/summary-of-midi-1-0-messages) defines the low byte first and six clocks per position unit. Both commands disappear from the [timing CSV](timing.md). If all clocks and outgoing notes are identical, that comparison reports zero shift for either command.

For a follow-up, compare the raw position and subsequent Continue in a stopped passage. Keep the first outgoing note, active steps and Keys tempo ratio alongside the [virtual replay](../firmware/replay.py). Treat a difference as a question about the model, capture or settings. A match alone cannot identify the installed firmware.

## Other releases worth distinguishing

| KORG history | Consequence for preservation |
| --- | --- |
| [Beats](https://www.korg.com/us/support/download/software/0/141/1474/) | The September 2019 announcement lists 1.03. On 3 October, 1.04 corrected a 1.03 defect that prevented enabling MOTION REC SPEED. Preserve motion behavior separately from note timing. |
| [Kick](https://www.korg.com/us/support/download/software/0/726/3497/) | External start timing changed in 1.01, swing direction and missing pulse sound in 1.02, and song position in 1.05. Compare first onset, swing and seek separately. |
| [Original FM](https://www.korg.com/us/news/2019/0910/) and [FM2](https://www.korg.com/us/support/download/software/0/892/4964/) | Original FM 1.07 includes the position fix. FM2 1.10 expanded the arpeggiator from three to six notes. KORG warns that 1.01 sequences with four or more notes may sound different with ARP enabled. Preserve the originating version and ARP state. A fitted output jack alone cannot establish the generation. |
| Monotribe [Japan](https://www.korg.com/jp/support/download/software/0/310/652/) and [US](https://www.korg.com/us/support/download/software/0/310/1473/) | Both pages label the release 2.11, dated 22 February 2013 and 1 June 2015 respectively. Japan attributes the 16-step synth and per-part active steps to 2.01 and CV input to 2.11. The [version overview](https://www.korg.com/us/products/dj/monotribe/page_1.php) also describes half tempo with external sync and linked playback. Keep those settings separate for A and B. Preserve the region and [actual package identity](README.md#monotribe-package-comparison) alongside each observation. |
