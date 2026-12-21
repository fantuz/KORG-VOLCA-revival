# Studio 2.7 and the two 1.0 release candidates

Use [the latest stable Studio](https://github.com/fantuz/KORG-VOLCA-revival/releases/latest) for new projects. The original comparison below used [Studio 2.7](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.7.0). Keep your original project files. The [first candidate](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v1.0.0-rc.1) and [second candidate](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v1.0.0-rc.2) remain available for reproducing older sessions. Their original files, checksums and release history are preserved.

## Follow-up in Studio 2.25

Studio 2.25 reopened all 20 earlier Project MIDI exports in the [21-editor comparison](continuity-2.25.json). Both archived candidates are included. The six sequence exports were byte-identical. All editions retained 251 attacks and 32 loopback events. Per-part and group WAV comparisons differed by at most one 16-bit sample unit.

## Follow-up in Studio 2.24

The [20-editor comparison](continuity-2.24.json) includes both archived candidates and versions 2.7 through 2.24. Studio 2.24 opened all 19 earlier Project MIDI exports. The comparison checks the same six exported sequence formats, PCM renders, 251 attacks and 32 loopback events as the [prior study](results-2.23.md#installation-and-compatibility).

## Follow-up in Studio 2.23

The [19-editor comparison](continuity-2.23.json) tests both 1.0 candidates and stable versions 2.7 through 2.23. Every one of the 18 earlier Project MIDI exports reopened, with the same sequence bytes and loopback events. The [2.23 report](results-2.23.md#installation-and-compatibility) separates these fixture results from hardware and installation evidence.

## Follow-up in Studio 2.22

The [18-editor comparison](continuity-2.22.json) includes both 1.0 candidates and stable versions 2.7 through 2.22. The current editor reopened all 17 earlier Project MIDI files. The fixture preserved the project bytes and all six sequence exports. See the [compatibility report](results-2.22.md#installation-and-compatibility).

## Follow-up in Studio 2.21

The [17-editor comparison](continuity-2.21.json) includes the two release candidates and stable builds from 2.7 through 2.21. Studio 2.21 reopened all 16 previous Project MIDI exports. The fixture retained identical Project MIDI bytes and all six sequence variants. See the [measurements and limitations](results-2.21.md#installation-and-compatibility).

## Follow-up in Studio 2.20

The [16-editor comparison](continuity-2.20.json) opened all 15 prior Project MIDI files in Studio 2.20. The two original release candidates and the stable series from 2.7 to 2.20 used the same fixture. Each export preserved the project bytes and all six sequence variants. [Timing and compatibility report](results-2.20.md).

## Follow-up in Studio 2.19

The [15-editor comparison](continuity-2.19.json) imported all fourteen prior Project MIDI exports into Studio 2.19. It covers the two original release candidates and each stable edition from 2.7 through 2.19. The check compares project contents, exported note sequences, loopback and rendered samples separately from [live timing](results-2.19.md).

## Follow-up in Studio 2.18

The [fourteen-editor check](continuity-2.18.json) reopened all thirteen earlier Project MIDI files in Studio 2.18. This includes the two original 1.0 candidates and all stable versions from 2.7 through 2.17. The comparison checks the project, MIDI output and internal audio renders. See the [timing and installation study](results-2.18.md) for separate live playback checks.

## Follow-up in Studio 2.17

Studio 2.17 reopened all twelve earlier Project MIDI exports in the [thirteen-editor check](continuity-2.17.json). The comparison includes both original release candidates and every stable editor from 2.7 through 2.17. It checks project interchange separately from [timing and installer results](results-2.17.md).

## Follow-up in Studio 2.16

All eleven earlier Project MIDI files reopened in 2.16. The [twelve-editor comparison](continuity-2.16.json) covers both original release candidates and each stable Studio edition from 2.7 through 2.16. The tests also compare MIDI exports, loopback and group and part renders. See the [live tests](results-2.16.md) for limits on timing and installation.

Run `node workstation/test_rc_continuity.cjs` with the twelve standalone HTML paths in release order. The test verifies each file digest before opening a page in offline Chromium.

## Follow-up in Studio 2.15

[Eleven standalone editors](continuity-2.15.json) include both original candidates and each stable release from 2.7 through 2.15. All ten previous Project MIDI files reopened in 2.15. Each editor passed the MIDI sequence, loopback, stem and part comparisons. These checks cover saved music and rendering. See [timing and installation results](results-2.15.md) for the separate playback and upgrade tests.

Use `node workstation/test_rc_continuity.cjs` with the eleven extracted pages in order or use the default locations listed at the start of the script.

## Follow-up in Studio 2.14

The [ten-editor comparison](continuity-2.14.json) covers both original 1.0 release candidates and all stable editors from 2.7 through 2.14. Each earlier Project MIDI file reopened in 2.14. The test also verifies sequence exports, loopback, group and part renders. See the [separate live and installation evidence](results-2.14.md) for clock progress and upgrades.

Use `node workstation/test_rc_continuity.cjs` with the ten extracted standalone HTML paths in release order. The test checks every digest before opening the file in offline Chromium.

## Follow-up in Studio 2.13

The [nine-editor check](continuity-2.13.json) loaded both 1.0 candidates and every stable edition from 2.7 through 2.13. Each verified editor exported Project MIDI and standard sequences. All eight previous projects opened in 2.13. The test also compares loopback events and rendered audio. For real-time measurements see the [separate scheduling and installation checks](results-2.13.md).

To repeat the check, pass the nine standalone HTML paths in release order to `node workstation/test_rc_continuity.cjs` with Playwright Chromium installed.

## Follow-up in Studio 2.12

The [eight-editor comparison](continuity-2.12.json) covers both 1.0 candidates and every stable Studio from 2.7 through 2.12. All earlier Project MIDI files opened in the release editor. The test loads each verified standalone page independently and compares MIDI, loopback, sequence and audio results. See [the separate live timing study](results-2.12.md) for scheduling and device coverage.

To repeat the check, pass the eight editor paths in release order to `node workstation/test_rc_continuity.cjs` with Playwright Chromium installed.

## Follow-up in Studio 2.11

The [seven-editor test](continuity-2.11.json) covers both 1.0 release candidates and Studio 2.7 through 2.11. Each standalone editor is checked against its expected SHA-256 before loading. All earlier Project MIDI files opened in 2.11. Sequence exports, loopback and the rendered mix and parts were compared separately. The archived downloads remain in place. See [installation and timing results](results-2.11.md) for platform checks.

To repeat this run, pass the seven standalone HTML paths in release order to `node workstation/test_rc_continuity.cjs` with Playwright Chromium installed.

## Follow-up in Studio 2.10

In the [six-editor test](continuity-2.10.json), 2.10 opened Project MIDI from both 1.0 candidates and from 2.7, 2.8 and 2.9. Project MIDI and all six sequence export hashes matched across the six versions. Each had 251 attacks and 32 loopback events. The largest difference between any pair of renders was one 16-bit sample unit in the group and part comparisons. The [installation and timing checks](results-2.10.md) cover other areas separately.

To repeat all six, append paths to extracted 2.8, 2.9 and 2.10 editors after the three paths below. The test checks the six editor hashes before using their results. The archived candidates remain available.

## Follow-up in Studio 2.9

In the [five-editor comparison](continuity-2.9.json), Studio 2.9 opened the four earlier Project MIDI files. The embedded project and all six independent sequence exports matched across all five versions, with 251 attacks and a 32-event internal loopback. The largest difference in either the six groups or the 23 individual parts was one 16-bit sample unit. See the separate [upgrade and timing results](results-2.9.md) for installed apps.

For the full comparison, pass the 2.8 and 2.9 editors after the three paths below. The first three and first four paths still work on their own.

## Follow-up in Studio 2.8

The [four-editor comparison](continuity-2.8.json) adds [Studio 2.8](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v2.8.0). The 251-attack Project MIDI file and six sequence exports still match across every edition. Studio 2.8 reopened all three prior copies. All 32 internal loopback events matched. In both the six-group and 23-part exports, every cross-version sample difference was at most one 16-bit unit. Both 2.7 and 2.8 preserved all 33 controller events and the optional 18-point edit.

To rerun this extension, add a fourth argument, the extracted `studio.html` from 2.8, to the command below. The original three-file command still checks 2.7. These offline runs check continuity of the rehearsed examples. See the separate [2.8 timing and installation results](results-2.8.md) for native package checks.

## Where 2.7 does better

Try the [33-point CC74 sweep](https://fantuz.github.io/KORG-VOLCA-revival/studio-2.7/#thin) in a new song. The ordinary note importer in all three editions reports no playable notes and 17 controller events omitted or combined. In 2.7 choose **MIDI → Automation → Import MIDI CCs** instead. That path kept all 33 events with their original times and values through both Project MIDI and 960 PPQ sequence export. Neither candidate has this dedicated import.

**Thin points** is optional. With a limit of 6, the sweep needed 18 messages, 15 fewer than the source. The largest difference between the held values was 6 controller units. All 18 survived the same two exports. The bound concerns MIDI values. The effect on sound depends on the receiving instrument. [Thinning tests](test_thin.cjs) check 729 distinct six-point curves at three tolerances each, for 2,187 exhaustive comparisons.

For rehearsal, [routing plans](routing_checks.md#save-and-compare-a-routing-plan) compare a second layout before opening a port. For preservation, [archive inspection](../recovery/archive_compare.md#inspect-changed-instruments) distinguishes missing instrument evidence from a recorded Off. The [migration checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/149) cover a protected 2.6 backup with 48 observations and seven simulated instruments.

## What happens if a note starts late?

The first [Intel Mac Chromium run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50522111760/job/155889573549) included an 83.617 ms deviation on the first marker of a dense Balanced take. Its setup began 81.1 ms past the requested start. The same take had a 433.8 ms JavaScript timer gap with 183.18 ms still available on the audio clock for step 3. A long timer gap alone does not explain the late first attack.

A [deterministic check](test_rc_timing.cjs) isolates two cases with synthetic clocks and the original scheduling and voice functions. Run `node workstation/test_rc_timing.cjs` from a full clone. All times below are milliseconds on the simulated audio clock.

| Condition | Both 1.0 candidates | Studio 2.6 and 2.7 |
| --- | --- | --- |
| An internal Bass note due at 35 starts setup at 116.1 | The requested end at 70.417 is already 45.683 ms in the past. | The note starts at 116.1 and ends at 151.517, retaining 35.417 ms. The following marker stays at 322.5. |
| Scheduler finds a step overdue by 80 ms at 402.5 | The requested start remains at 322.5. | The transport restarts with 35 ms lead at 437.5. |
| A 433.8 ms timer gap leaves 183.18 ms of audio headroom | Step 3 stays at 322.5. | Step 3 stays at 322.5. |

This rehearsal checks the timestamps requested by the playback code. It cannot recover elapsed time, reconstruct the whole host stall or predict what a listener heard. The improvement over the candidates was already present in 2.6. See [timing evidence and limitations](https://github.com/fantuz/KORG-VOLCA-revival/issues/148).

## Which candidate features carried forward

Both [RC1](https://github.com/fantuz/KORG-VOLCA-revival/commit/a4f0f0878f34eafcbf292ec66c158e69878a2d3a) and [RC2](https://github.com/fantuz/KORG-VOLCA-revival/commit/1c8dd7a91bcf5d83b947f15a38e4133e25cfd7cc) are ancestors of [the 2.7 release commit](https://github.com/fantuz/KORG-VOLCA-revival/commit/542260ed6c046c74b89d70453a23a57b41c6f880). We also ran the actual editors side by side on 19 December 2026.

| Original workflow | Result in the 2.7 editor | Checks |
| --- | --- | --- |
| RC1 tempo and meter changes | In a separate UI rehearsal, Night Transit followed 7/8 at bar 2 and 100 BPM at tick 48. Tempo events carried through playback, clock output and overdub. Incoming MIDI clock still sets the pace in follow mode. | [Arrange](test_arrange.cjs) · [Transport](test_ports.cjs) · [Follow mode](test_performance.cjs) |
| RC1 MIDI interchange | Both old Project MIDI files reopened exactly. The embedded file and all six sequence variants matched byte for byte across the three builds. Type 0 and 1 were tested at 96, 480 and 960 PPQ. Every editor matched all 32 internal loopback events. | [Side-by-side test](test_rc_continuity.cjs) · [Results](rc-continuity.json) |
| RC1 multitrack sessions | Both six-group and 23-part ZIPs passed CRC checks with 251 attacks, three meters, four timing points and three scene markers. All stems had 251,370 stereo frames including the tail. All six groups and 20 of 23 parts contained nonzero PCM samples. | [Session fixture](host.cjs) · [Host tests](hosts.md) |
| RC2 step cue and Tap BPM | The fourth step of bar 3 selected scene B at position 3. Three taps 600 ms apart gave 100 BPM. The six group rows and step controls remain available. | [Arrangement and cue tests](test_arrange.cjs) |
| RC2 file review and Beatgrid Studio | The source and fitted MIDI previews, channel, kit and controller review remain. A single 4/4 bar produced the expected beat positions. Mixed meters still require MIDI. The live third-party reader was outside this run. | [Preview](test_source.cjs) · [Beatgrid export](test_beatgrid.cjs) |
| RC1 and RC2 Bass and Keys evidence | Synthetic tests still distinguish holes from zero bytes, mismatched companion files, cached ranges and reused sessions. Older reports allow optional provenance. Use strict source checks for new evidence. | [Evidence tests](../recovery/test_evidence.py) · [Research run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50522112068) |
| Both release packages | The editor retained all 176 RC1 and 194 RC2 static element IDs. At 390 and 1280 px, the 133 and 140 named controls retained their types and selection options. The desktop link now points directly to all seven 2.7 downloads. | [Packaging tests](test_release.py) · [Four native builds](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50522111760) |

## How close was the audio?

Between the editors, the largest difference was one 16-bit PCM unit in both render modes. In the [recorded comparison](rc-continuity.json), 2.7 differed from RC1 in 15 of 11,563,020 channel samples across the 23-part exports and from RC2 in 16. Across the six-group exports the counts were 20 and 61 of 3,016,440. Small sample counts can vary on rerendering the same build. These tests support continuity of the rehearsed sessions. They do not establish a general improvement in sound or physical MIDI latency.

A separate [fresh Linux interchange run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50522852111) checked how external hosts replayed the **2.7** exports. REAPER 7.86 opened all 23 sources, located the four timing points and three markers, and reproduced the summed reference for all 251,370 stereo frames exactly. LMMS at 1× oversampling had zero lead and at most one PCM unit of error. Ardour 8.4 read all 46 channels. Compare the [original RC2 evaluation](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49166484731).

**Use Sequence only for MuseScore 3.2.3.** It still timed out opening the full Project MIDI example. Keep Project MIDI separately for Studio. LMMS uses a fixed 4/4 ruler with timing in the rendered WAVs. Studio omits its session above 300 MiB per WAV. See [host limitations](hosts.md).

## Repeat the comparison

Download the three browser ZIPs linked above. Verify each against its own release checksum file, then extract each into a separate folder. With Node 24 and Playwright Chromium installed, run from this repository.

```sh
node workstation/test_rc_continuity.cjs rc1/studio.html rc2/studio.html stable/studio.html
```

The script pins all three HTML hashes, blocks MIDI requests and external traffic, independently parses all six sequence exports and both DAW ZIP sequences for each build, and prints JSON. Studio’s own decoder checks Project MIDI and the controller sweep. It uses the embedded controller sweep from the [illustrated guide](../docs/studio-2.7/index.html). The [archive audit](history-2.7.md) covers another 19 web editions in addition to these two candidates.

For native launch and timing, see the [2.7 release run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50522111760) and [independent repeat](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/50522246833). Historical native installers were not retested. Clean-system installation, publisher signing and hardware checks remain open in [#13](https://github.com/fantuz/KORG-VOLCA-revival/issues/13), [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) and [#9](https://github.com/fantuz/KORG-VOLCA-revival/issues/9). No instrument firmware was installed or restored.
