# Volca Revival roadmap

The milestones below describe an order of work. Their numbers refer to project milestones, independently of KORG's firmware versions. Dates after the listening preview remain open.

| Milestone | Focus | Evidence we want |
| --- | --- | --- |
| [Listening Preview 01](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/listening-preview-01) · 13 December 2026 | Listen and compare | A four-instrument comparison, a Classic Bass example, two illustrated control cards and reproducible offline notes |
| [0.3 · emulated](firmware/midi.md) | MIDI positioning and sync | Bass and Keys passed all 16,384 positions on a three-step loop. Start, Stop, Continue and the first shortened-loop drum fill passed offline. Physical timing remains open. |
| [0.4 · emulated](firmware/performance.md) | Bass, Keys and drum timing | Three Bass timelines, 1,536 dense Keys chord frames, Flux and motion after seeks, clock loss, trial drum repeats and mid-loop Active Step edits. [Listen locally](firmware/session.html). |
| [0.5 · offline prototype](librarian/README.md) | Personal music and Monotribe | Reopened Bass and Keys scores, separate programs and performance evidence, per-unit slot coverage and [56 steps of Monotribe drums](monotribe/README.md). [Audition the example](librarian/studio.html). |
| [0.6 · desk assessment](recovery/assessment.md) | Independent recovery for Bass and Keys | A per-unit review of both controllers, configuration, music, service scope, unavailable SYNC and two cold starts. Physical evidence for the owner's units is still missing. |
| [0.6 · browser prototype](workstation/README.md) | Live studio and Monotribe synth | [Twelve parts](studio.html), project round trips, scene launches, recording and [five-step synth sequencing](monotribe/README.md#five-step-synth) over independent drum lengths. |
| [0.7 · web studio](https://fantuz.github.io/KORG-VOLCA-revival/) | Beats, Kick, MIDI and arrangements | [Studio](workstation/README.md) with eight scenes, MIDI snapshots and note interchange, optional live ports, linked playback, effects, six stems and library import. [Compare recovery offers](recovery/offers.md) without connecting hardware. |
| [0.8 · Studio preview](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v0.8.0) | MIDI and distribution | [Select up to 256 source bars](workstation/midi.md), remap MIDI and record CCs, exchange complete projects, build on [four native runners](workstation/distribution.md) and [detect gaps in service exports](recovery/hexcheck.md). |
| [0.9 · Studio preview](https://github.com/fantuz/KORG-VOLCA-revival/releases/tag/studio-v0.9.0) | DAW interoperability and long renders | [MIDI round trips](workstation/midi.md#measured-interchange-results), [virtual JACK cable](workstation/loopback.md), [six or 23 stereo stems](workstation/rendering.md), LMMS render checks and [independent read comparisons](recovery/hexcompare.md). |
| [1.0 · Studio RC1](https://github.com/fantuz/KORG-VOLCA-revival/milestone/4) | Tempo changes, time signatures and DAW compatibility | [Play from a bar](workstation/timing.md), interchange tempo and meter, [compare a mixed-meter session](workstation/hosts.md) in LMMS and Ardour and [check paired service exports](recovery/evidence.md#when-service-supplies-both-hex-and-binary). |
| [1.0 · Studio RC2](workstation/history.md) | Verify the DAW sessions and revisit Pages history | [REAPER 7.86](workstation/hosts.md) reproduced the full mix exactly. Compare original MIDI timing, cue a step, tap tempo, [share beat markers](workstation/beatgrid.md) and [review cached ranges](recovery/evidence.md#check-where-the-bytes-came-from). |
| [1.1 · Live performance preview](https://github.com/fantuz/KORG-VOLCA-revival/milestone/5) | Prepare a show and rehearse a passage | [A/B comparison and metronome](workstation/rehearsal.md), [set lists and printed cues](workstation/setlist.md), [expressive XY control](workstation/pad.md) and [address-labelled recovery evidence](recovery/evidence.md#check-blocks-before-file-assembly). |
| [1.2 · Rehearsal and set sheets](https://github.com/fantuz/KORG-VOLCA-revival/milestone/6) | Practice slowly and share the running order | [50–100% speed and beat navigation](workstation/rehearsal.md#practice-at-a-slower-speed), [CSV export](workstation/setlist.md#export-a-running-order) and [review of duplicate backup regions](recovery/evidence.md#review-repeated-regions). |
| [1.3 · Stable web edition and desktop previews](https://github.com/fantuz/KORG-VOLCA-revival/milestone/7) | Protect projects and clarify release scope | [Draft safeguards](workstation/README.md#keep-your-work), [browser compatibility and separate downloads](workstation/distribution.md), [historical projects](workstation/history.md) and [third-capture review](recovery/evidence.md#corroborate-repeated-regions). |
| [1.4 · Live MIDI and instrument routing](https://github.com/fantuz/KORG-VOLCA-revival/milestone/8) | Play a controller and preview a destination | [OpenTheremin and keyboard input](workstation/live.md), [seven output profiles](workstation/devices.md), [Live and Balanced timing](workstation/latency.md) and [comparison with eight projects](workstation/comparison.md). |
| [1.5 · Maps, outputs and timing](https://github.com/fantuz/KORG-VOLCA-revival/milestone/9) | Rehearse a multi-instrument set and compare editions | [Local maps](workstation/maps.md), [multi-output checks](workstation/preflight.md), [repeatable timing measurements](workstation/benchmark.md) and silent-gap preservation. |
| [1.6 · More Volcas and first-note timing](https://github.com/fantuz/KORG-VOLCA-revival/milestone/10) | Explore four timbres and rehearse a five-Volca rig | [Glass Arcade](workstation/voices.md), [13 output profiles](workstation/devices.md) and a [protected first start](workstation/latency.md) with setup margins. |
| Studio · remaining checks | Devices and installation | [Physical MIDI](https://github.com/fantuz/KORG-VOLCA-revival/issues/11), [clean installation, removal, signing and macOS notarization](https://github.com/fantuz/KORG-VOLCA-revival/issues/13). |
| Instrument firmware · separate candidate | Hardware validation, one revision at a time | Consider an installable release only for a documented target with demonstrated recovery, preserved settings, physical musical tests and confirmed distribution rights. |

## Design priorities

**Studio 1.4** · [#48](https://github.com/fantuz/KORG-VOLCA-revival/issues/48) separates external note profiles from MIDI files. [#49](https://github.com/fantuz/KORG-VOLCA-revival/issues/49) covers live input, learned control and Bridge. [#50](https://github.com/fantuz/KORG-VOLCA-revival/issues/50) measures the shorter scheduling lead. [#51](https://github.com/fantuz/KORG-VOLCA-revival/issues/51) compares other applications and checks each delivery platform.

**Studio 1.6** · [#59](https://github.com/fantuz/KORG-VOLCA-revival/issues/59) adds original FM, NuBass and Drum voices. [#60](https://github.com/fantuz/KORG-VOLCA-revival/issues/60) expands external destinations. [#61](https://github.com/fantuz/KORG-VOLCA-revival/issues/61) follows the [initial lead experiment](workstation/results-1.5.md#a-longer-lead-for-the-first-note). Next priorities include a user-supplied sample kit, hardware checks of Drum single mode and [playback during long timer gaps](https://github.com/fantuz/KORG-VOLCA-revival/issues/57).

**Studio 1.5** · [#52](https://github.com/fantuz/KORG-VOLCA-revival/issues/52) covers controller maps and [#53](https://github.com/fantuz/KORG-VOLCA-revival/issues/53) covers separate outputs and checks across all songs. [#54](https://github.com/fantuz/KORG-VOLCA-revival/issues/54) compares timing in the browser and packaged builds. The same test exposed missing recording gaps in Firefox, tracked in [#55](https://github.com/fantuz/KORG-VOLCA-revival/issues/55). The [timing study](workstation/results-1.5.md) identified two follow-ups. Test [initial lead and voice preparation](https://github.com/fantuz/KORG-VOLCA-revival/issues/56) separately from [long timer gaps](https://github.com/fantuz/KORG-VOLCA-revival/issues/57). Repeat under editing load and measure MIDI loopback and external sound separately.

**Studio 1.3** · [#44](https://github.com/fantuz/KORG-VOLCA-revival/issues/44) protects the local draft. [#45](https://github.com/fantuz/KORG-VOLCA-revival/issues/45) covers stable web workflows and their limits. [#46](https://github.com/fantuz/KORG-VOLCA-revival/issues/46) keeps native packages in preview. [#47](https://github.com/fantuz/KORG-VOLCA-revival/issues/47) checks repeated regions against a third synthetic service record. Next, investigate what a partial third record could establish while keeping missing ranges explicit. Physical assessment continues under [#9](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

**Studio 1.2 Beta 1** · [#40](https://github.com/fantuz/KORG-VOLCA-revival/issues/40) keeps both versions of a phrase aligned when slowing down or crossing a meter change. [#41](https://github.com/fantuz/KORG-VOLCA-revival/issues/41) shares a set sheet at project tempos. [#42](https://github.com/fantuz/KORG-VOLCA-revival/issues/42) flags repeated data present before the provider calculated any digests. A clean result cannot establish a working restore.

**Studio 1.1 Beta 2** · [#39](https://github.com/fantuz/KORG-VOLCA-revival/issues/39) restored opening a set through the main file picker, added direct [Evening set](https://fantuz.github.io/KORG-VOLCA-revival/#evening) access and extended the [Pages history checks](workstation/history.md).

**Studio 1.1 Beta 1** · [Rehearsal](https://github.com/fantuz/KORG-VOLCA-revival/issues/32) follows tempo changes within a step and repeats the same loop positions. The [click](https://github.com/fantuz/KORG-VOLCA-revival/issues/37) stays out of takes. The [set list](https://github.com/fantuz/KORG-VOLCA-revival/issues/34) keeps copies of songs in performance order. The [pad](https://github.com/fantuz/KORG-VOLCA-revival/issues/33) can feed a live recording. [Synthetic recovery checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/38) compare provider block evidence across captures. No physical restoration has been verified.

**Open software questions** · [MIDI editor compatibility](https://github.com/fantuz/KORG-VOLCA-revival/issues/35) and [small differences across separate browser renders](https://github.com/fantuz/KORG-VOLCA-revival/issues/36). Keep the actual exported WAVs when exact sample identity matters.

**[Studio 1.0](https://github.com/fantuz/KORG-VOLCA-revival/milestone/4) · 13 December 2026.** Studio's shared timing map [#25](https://github.com/fantuz/KORG-VOLCA-revival/issues/25) now drives playback, MIDI, ranging, WAV rendering and cue positions. The [timing test](https://github.com/fantuz/KORG-VOLCA-revival/issues/26) matched six synthetic Bass attacks. [Host checks](https://github.com/fantuz/KORG-VOLCA-revival/issues/24) cover a changing 23-part arrangement. REAPER loaded all 23 sources and matched the reference through the last release. The [paired export check](https://github.com/fantuz/KORG-VOLCA-revival/issues/27) found a zero-filled hole with synthetic data. Continue independent recovery under [#9](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

**Implemented in 1.1 from [earlier publications](workstation/history.md)** · [A/B rehearsal and an isolated click](https://github.com/fantuz/KORG-VOLCA-revival/issues/32) · [Optional pitch and volume pad](https://github.com/fantuz/KORG-VOLCA-revival/issues/33) · [Local search and printable set sheets](https://github.com/fantuz/KORG-VOLCA-revival/issues/34).

**[0.9 milestone](https://github.com/fantuz/KORG-VOLCA-revival/milestone/3) · 13 December 2026.** The [interchange run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49159434522) compares generated music. All 141 MIDI messages survived a software loop. External editors changed controllers and timing, and one dropped the Studio snapshot. Use Sequence only with external editors and save the project separately.

| Work | Tracking |
| --- | --- |
| Stem rendering and MIDI file comparison | [#16](https://github.com/fantuz/KORG-VOLCA-revival/issues/16) · [#20](https://github.com/fantuz/KORG-VOLCA-revival/issues/20) |
| Virtual cable, independent service reads and DAW sessions | [#21](https://github.com/fantuz/KORG-VOLCA-revival/issues/21) · [#22](https://github.com/fantuz/KORG-VOLCA-revival/issues/22) · [#23](https://github.com/fantuz/KORG-VOLCA-revival/issues/23) |
| Further host checks and a shared playback time map | [#24](https://github.com/fantuz/KORG-VOLCA-revival/issues/24) · [#25](https://github.com/fantuz/KORG-VOLCA-revival/issues/25) |

**0.8 tracking · 13 December 2026.** [Milestone 0.8](https://github.com/fantuz/KORG-VOLCA-revival/milestone/2) covers the preview. The [0.7 milestone](https://github.com/fantuz/KORG-VOLCA-revival/milestone/1) records the earlier browser release. Studio releases are independent of instrument firmware.

| Area | Tracking |
| --- | --- |
| Physical MIDI timing and longer DAW files | [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11) · [#12](https://github.com/fantuz/KORG-VOLCA-revival/issues/12) |
| Native desktop packages and more complete librarian exchange | [#13](https://github.com/fantuz/KORG-VOLCA-revival/issues/13) · [#14](https://github.com/fantuz/KORG-VOLCA-revival/issues/14) |
| Independent recovery, physical model checks and longer renders | [#9](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) · [#15](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) · [#16](https://github.com/fantuz/KORG-VOLCA-revival/issues/16) |
| Desktop preview, configurable live MIDI and service HEX audit | [#17](https://github.com/fantuz/KORG-VOLCA-revival/issues/17) · [#18](https://github.com/fantuz/KORG-VOLCA-revival/issues/18) · [#19](https://github.com/fantuz/KORG-VOLCA-revival/issues/19) |

**0.6 checkpoint · 13 December 2026.** The [intake form](recovery/intake.html) and [assessment](recovery/assessment.md) keep missing information explicit. No service route has been demonstrated on either instrument. The studio can evolve independently of installation. It records only its own audio. An exported scene is a musical sketch and supplies no hardware evidence.

**0.5 checkpoint · 13 December 2026.** The library preserves Bass notes on skipped pads and Keys chord and motion inputs before emulation. Recordings stay separate. The [recall study](recovery/recall.md) distinguishes incoming controllers, saved sequences and startup behavior. A score that reopens successfully cannot establish hardware recovery.

**13 December 2026 progress.** [Test firmware 03](firmware/performance.md) adds independent Bass group lengths and Keys motion to the MIDI receiver. The [recovery drill](recovery/evidence.md) checks changed flash blocks and the [performance comparison](recovery/timing.md) checks timing. [Service research](recovery/feasibility.md) identifies connection risks and limits of partial verification. Milestone 0.6 remains open pending physical evidence for both controllers and service confirmation for each revision.

**Next for MIDI.** The optional timeout stays off by default. Slow clocks can trigger false stops. Evaluate timing against private recordings when available. Keep oscillator events separate from messages observed on the modified MIDI OUT paths.

**Preserve the panel.** Keep useful defaults, ordinary recall and save, and the printed control meanings. Give each new performance behavior an audible example and a test for leaving that behavior. Model automatic features before considering another key combination.

**Keep recovery work going in parallel.** The 0.6 milestone records the evidence needed for a decision. It does not postpone [independent recovery research](recovery/independent.md). A checksum, a processor feature and a successful return to service are three different findings.

**Keep reference material separate.** Preserve the exact version, test conditions and limits behind each observation. Compare a fresh Start with a [positioned Continue](PRESERVATION.md). Keep the two Monotribes' records separate even when they sound alike.

## Feedback that helps

[Open an issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/new) with the preview name, timestamp, what you heard and what you expected. For example, compare the fifths at 10 and 12 seconds. Would a single bar make the phrase clearer? For a model discrepancy, include a minimal sequence of notes or steps and the expected event order.

Please omit firmware, device dumps, serial numbers, private recordings and credentials. Listening feedback needs no instrument or update.
