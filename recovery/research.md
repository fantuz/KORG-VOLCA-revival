# Independent firmware research

## Studio 2.51 · Verify the stop item and the sound linked to a phrase

The [original FM manual, page 3](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=3) lists current and saved program and sequence transfers, including 32 saved sounds and 16 sequences. CLOnE covers those musical categories. The manual gives no basis for treating this as a flash, calibration or boot image, or for assuming an atomic write order. [A community discussion](https://www.reddit.com/r/volcas/comments/1efydyl/) describes audio capture as an idea for preservation. It supplies no verified destination inventory or recovery after a failed updater. Keep physical restoration open.

| Disposable rehearsal | Evidence checked |
| --- | --- |
| Original FM | Hide each of 48 saved records in turn. Missing program 32 makes the sound of sequence 16 unknown, even with the sequence unchanged. Missing program 31 breaks inventory completeness even though the example has no sequence using it. Restore each synthetic record and recheck all links. No claim about write order. |
| Drum community format | For all 69 explicit stops in the [documented item order](https://github.com/hj-oja/vdcf/blob/3a302eca6543febaa8db9bce133413cfcf6d006c/README.md#L225-L269), vary the stopped item between unchanged, partial and replaced. Reconcile the changed prefix and that item against a disposable prior copy. Reject unknown damage elsewhere, missing or interchanged prior records. Repeat verification with zero further changes. |

Run `python -m recovery.partial_rehearsal` and `python -m unittest recovery.test_partial_rehearsal`. The [fixture](partial_rehearsal.py) creates only invented records in a temporary directory. Its 207 Drum and 48 FM cases operate on records with known identities. They simulate no electrical interface, firmware or real transfer. A missing completion report cannot safely identify an item boundary. An FM Solo patch, a Drum MIDI profile and a capture of an original device each describe different evidence.

## Studio 2.50 · What a Drum transfer can cover

The [community firmware’s transfer notes](https://github.com/hj-oja/vdcf/blob/3a302eca6543febaa8db9bce133413cfcf6d006c/README.md#L225-L269) describe item-by-item verification. A later error can leave the earlier items replaced. This is specific to that documented custom build. Keep the exact firmware artifact, build identifier, transfer type, unit label and original before-state evidence separate. A release label alone can be ambiguous. See [community provenance](community.md).

| Scope in those notes | Items represented | What remains outside that scope |
| --- | --- | --- |
| CPRT | One selected timbre | Triggers, motion and the other parts. A polyphonic group can mask the member's actual timbre. |
| CKIT, CPRG, CALL | Edited kit, program or the pair in that order | Other saved slots |
| MKIT, MPRG, MALL | Sixteen saved kits, sixteen saved programs or both banks in that order | Unsaved edits, globals, boot code, calibration and firmware |

If the first program fails during MALL, treat all sixteen kits as potentially replaced. Record the stopping item separately from the unreached suffix. Neither a header error nor a lost connection identifies a completed prefix reliably. The [paper rehearsal](drum_transfer.py) accepts explicit item stops and confirmed completion only. It deliberately rejects unknown boundaries. The [test](test_drum_transfer.py) uses invented slot labels, exercises 69 stop positions across seven scopes and checks restoration of each prefix from its own prior copy. Run `python -m unittest recovery.test_drum_transfer` or `python -m recovery.drum_transfer`. No audio, MIDI, hardware or vendor file is needed. This does not establish physical rollback. Never feed SYNC data to an audio monitor or the dry-strike comparison.

### Corroboration and observation limits

- [KORG Drum 1.14](https://www.korg.com/us/support/download/software/0/809/4244/) documents single-channel note handling and song position fixes. The earlier 1.11 notes cover CC assignments. Record the channel mode and a physical part number along with any MIDI OUT observation. A [mirrored instruction sheet](https://uglyduck.vajn.icu/Korg_Volca_FM/fw/docs/volca_drum_firmware_update_EN_0114.pdf) identifies a filename. An exact search did not yield an independent matching SHA-256 for the complete 1.14 WAV.
- [KORG NuBass 1.07](https://www.korg.com/us/support/download/software/0/820/4364/) distinguishes the return to local tempo from 1.06 Active Sensing and 1.04 song position changes. Incoming 0xFE and 0xF2 observations on an OUT kit cannot establish how the instrument receives or acts on those messages. The existing [independent WAV match](fingerprints.md) concerns a file.
- The [US MONOTRIBE 2.11 distribution](https://www.korg.com/us/support/download/software/0/310/1473/) and [Japanese distribution](https://www.korg.com/jp/support/download/software/0/310/652/) have different containers. The [inventory](catalog.json#L310-L360) records a 1,803,648-byte M4A and a 9,828,404-byte WAV. Neither exact payload digest search located an independent match this round. Different encodings cannot be compared by file hash to infer device content. A yellow overlay, panel preference or MIDI profile supplies no OS evidence.

For hardware observations use two labeled, isolated passes with the same channel, duration and travel. Store aggregate differences separately from the original reports. An absent field in an older observation is unknown. A session with no events does not prove a hardware limitation. No interface, unit, firmware update, physical backup or restore was exercised.

## Studio 2.49 · Three distinct checks for Kick 1.05

| Question | Evidence | Remaining uncertainty |
| --- | --- | --- |
| Which file? | [KORG](https://www.korg.com/us/support/download/software/0/726/3497/) lists `volca_kick_firmware_updater_105.zip`. The [archived instructions](https://uglyduck.vajn.icu/Korg_Volca_FM/fw/docs/volca_kick_firmware%20update_EN_0105.pdf#page=1) name `volca_kick_sys_0105.wav`. | Matching names do not establish identical bytes. |
| Which bytes? | The [catalog](catalog.json) records a 1,940,876-byte ZIP and a 5,059,916-byte WAV. A new exact-name and full-digest search found no independent published match for either. The [two stereo readers](kick_reader.md) share an input. | Seek a separately documented stock source with an exact digest. The [BEATS 1.04 corroboration](fingerprints.md) applies only to that WAV. |
| Which messages? | KORG lists a Song Position Pointer fix in 1.05. The [receive chart](https://cdn.korg.com/us/support/download/files/6ccaa99d5343b89209b19c07f47e3b0f.pdf) assigns CC 40–49. The [software observation tool](../workstation/guide-2.49.md#fingerprint-a-kit) counts positions separately from timing clocks and transport. | Receive behaviour cannot establish what an OUT kit transmits. Clock ticks without positions are possible. |

Label a quiet pass, a single knob sweep, a played note and a sequenced note separately for each physical unit. Save short dry recordings and private timing logs alongside the aggregate reports. Compare like gestures with like gestures. The position summary cannot reveal ordering or prove the receive-side fix. Preserve MONOTRIBE A and B separately. No physical observations have been made here. No updater, service connection or write was attempted. The independent backup, boot and restore questions remain open in [#9](https://github.com/fantuz/KORG-VOLCA-revival/issues/9), [#15](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) and [#80](https://github.com/fantuz/KORG-VOLCA-revival/issues/80).

## Studio 2.48 · Can a modified panel serve as a reference?

Record the exact model, kit, observed version and input port. Keep notes, CCs, clock and the instrument's own audio on separate evidence lines. A [Keys owner](https://www.marcushamblett.co.uk/volca-keys-midi-out-mod-step-by-step/2015/04/04/) measured cutoff on CC 44. A [Bass owner](https://www.sequencer.de/synthesizer/threads/korg-volca-keys-bass-midi-out-mod.88546/) measured oscillator 2 pitch on the same number and no cutoff CC. The [MONOTRIBE kit guide](https://amazingmachines.com.br/manuals/MIDITRIBE%20IO%20Manual%2020120218.pdf#page=17) lists incoming LFO rate on CC 16. Check outgoing messages on each unit separately. A working receive assignment alone cannot establish what a kit sends.

[Original FM](https://cdn.korg.com/us/support/download/files/0ee40bc9fbbb72aa51d519df2af5697d.pdf) CC 41 is a velocity control. [Owners report](https://www.reddit.com/r/volcas/comments/1jmbdqh/volca_fm_midi_out_mod_firmware/) differences between sequencer and panel note transmission. Compare those actions separately. Keep the hardware trace alongside the software take. Sustain and velocity processing in Studio cannot establish hardware support. See the [input-only procedure](../workstation/guide-2.48.md#connect-your-hardware).

For two successive passes, the comparison now flags an uncovered interval, non-touching pass times, unknown activity, an observed quiet pass, active clocks without a measurement, or a measured interval. A space between logged passes is the difference in their timestamps. It cannot substitute for the elapsed time between two clock messages. Old observations remain unchanged.

### Keys 1.03 source check

[KORG's release entry](https://www.korg.com/us/support/download/software/0/138/4366/) identifies the archive and the new global sync unit setting. The [archived update instructions](https://uglyduck.vajn.icu/Korg_Volca_FM/fw/docs/volca_keys_firmware_update_EN_0103.pdf#page=1) independently preserve the spelling of `volcakeys_sys_0103.wav`. Capture the sync division when comparing devices. Searching for the full [catalog](catalog.json) WAV and ZIP digests found no independent published match. The document corroborates filenames only. No firmware was installed. Board storage, independent recovery and operation after a failed update remain unverified.

## Studio 2.47 · What crossed the cycle boundary?

For Bass, Keys and BEATS, keep a private time-stamped log beside the video. The optional version 7 review accepts a boundary event (Start, Continue, Stop or Song Position Pointer) only with covered, active transport. Leave it unknown when attribution is ambiguous. Earlier reviews open without inferred events.

Measure the interval from the final Timing Clock before the boundary to the first tick at or after it. Enter whole milliseconds on the **second** of two touching passes, with clock activity documented in each. Keep the raw times separately. A gap in monitor coverage, a disconnected device or a stopped clock means **unknown**. A silent note channel says nothing about clock continuity.

| Observation | Interpretation |
| --- | --- |
| 42 ms at a nominal 120 BPM | Timing Clock runs at 24 pulses per quarter. The nominal interval is 20.83 ms. Compare neighboring intervals and the capture resolution before attributing a lost tick. |
| Continue with no new position recorded | Record Continue. Do not invent a position or assume the sequence resumed at the first step. |
| Position value 16 | The unit is six clocks. This corresponds to 96 clocks, four quarter notes. Keep the actual value in the private log. |

The [MIDI Association message summary](https://midi.org/summary-of-midi-1-0-messages) defines these units. The review records observations and never transmits a transport command.

### Original FM follow-up

Keep generation, observed system version, clock source, receive settings and monitor direction alongside each take. The [original chart](https://cdn.korg.com/us/support/download/files/0ee40bc9fbbb72aa51d519df2af5697d.pdf) ties clock and command reception to the Auto clock setting and CC 41 to short-message reception. [KORG Japan's 1.07 history](https://www.korg.com/jp/support/download/software/0/558/3011/) documents a fix for Song Position Pointer reception. This makes the version and distinction between Continue and Position important when comparing two existing traces. The cycle form covers Bass, Keys and BEATS. Keep FM evidence in the [FM timeline](fm_takes.md) and separate source log.

The [original specifications](https://www.korg.com/us/products/dj/volca_fm/specifications.php) describe three voices, six operators and 32 algorithms. Studio's four routes are independent software models. Neither hearing a similar patch nor matching transport establishes firmware identity. Keep [both original updater stages](fm_evidence.md) separate from [FM2 1.12](https://www.korg.com/us/support/download/software/0/892/4964/). WorkFlash, touch-controller state, user material and recovery without SYNC remain open. This review used public documents and synthetic records only.

## Studio 2.46 · What happened on each pass?

A running clock can accompany a silent channel. A transport message can change the observed position. For each return to the same step in Bass, Keys or BEATS, line up the video and private monitor log on one time axis. Record the device alias, slot, observed firmware version and monitoring settings separately.

| Observation | What to mark | Limit |
| --- | --- | --- |
| Notes and controls | Channel number and evidence of Note or CC traffic in each cycle | A quiet channel says nothing about the other channels or System messages. |
| Timing Clock | Whether timing pulses crossed the monitored input | MIDI specifies 24 clocks per quarter note. Clock activity alone cannot identify a pattern start. |
| Transport or position | Retain the message and timestamp in your private log. Distinguish Start, Continue, Stop and Song Position Pointer there. | Song Position counts units of six MIDI clocks. A position of 16 would mean 96 clocks from the song origin. It does not identify the sixteenth active step. |

See the MIDI Association's [message types](https://midi.org/about-midi-part-3midi-messages) and [MIDI 1.0 reference](https://midi.org/summary-of-midi-1-0-messages). Start, Continue and Stop are System Real Time messages. Song Position is System Common. The review groups these for observation only. It does not reconstruct the sequence of messages.

[KORG's 2019 update notes](https://www.korg.com/us/news/2019/0910/) list both global sync-unit support and a Song Position fix for Bass 1.02, Keys 1.03 and BEATS 1.03. Keep those settings distinct from the [Keys tempo division](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1). Record actual returns to the same step rather than deriving them from clock counts. If the second pass follows a Continue, preserve that fact before comparing cycle lengths.

The optional private `revival-review/6` log holds up to sixteen ordered, non-overlapping cycles per slot. Set each category to active, quiet or unknown. A known category requires coverage of the whole pass, and Notes/CC needs a monitored channel. A quiet interval cannot contain active messages. When evidence is incomplete, leave the category unknown. Keep the raw log private for checking the annotations. Earlier reviews remain readable.

The new checks use generated records. They establish no new firmware fingerprint, memory coverage or physical restore path. No device connection or write is involved.

## Studio 2.45 · Did the recording cover the cycle?

Record the same alias and memory on two different dates. Use a single origin for the monitor log and panel recording on each date. Mark an actual return to the starting step on video. A fixed four-second window alone cannot tell you whether the cycle ended.

| Model | Observation to keep | Why it matters |
| --- | --- | --- |
| [Bass manual](https://cdn.korg.com/us/support/download/files/c8dc45a2465c108921a3bfbcf71e6386.pdf#page=1) | Active step lights and the return to the starting step | Disabled steps are skipped during recording and playback. Sixteen elapsed clock steps need not equal one cycle. |
| [Keys manual](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) | Clock source, 1/1, 1/2 or 1/4 division and which knob moved | Division applies to the internal tempo, MIDI IN and SYNC IN. The hardware motion recorder excludes PEAK and TEMPO. A Solo control curve cannot establish what hardware saved. |
| [BEATS manual](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf#page=1) | First movement of the recorded knob and the return to its step | The motion cycle begins where the knob moved. A bar-aligned clip can miss the end. |

Studio's optional dated review v5 stores two pairs of offsets in milliseconds. Intersect the observed cycle with the documented input interval. If the cycle spans 500–6,000 and the monitor covers 0–5,500, 500 ms remain unresolved. Unknown input or unknown cycle bounds prevent a full coverage claim. An active interval may include traffic outside the cycle. Check the raw recording before attributing an individual event. Match the channel used for notes and controllers separately from the clock source. A single channel cannot establish silence across the other channels.

Earlier files remain readable. Only observations with cycle, channel or clock data require v5. These are private annotations. The software does not poll a port, infer flash contents, prove a complete backup or authorize writes. A next useful observation would include timestamped cycle markers and an independently identified unit and firmware revision.

## Studio 2.44 · Match the interval as well as the memory number

The [BEATS manual](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf#page=1) describes recording a cycle of stutter or sample-speed motion starting with the first knob movement. Align panel video, sound and incoming messages to that movement. Starting a clip at the first downbeat can exclude the end of the cycle. Keep the firmware observation separate. The [1.04 release notes](https://www.korg.com/us/support/download/software/0/141/1474/) make 1.03 especially relevant when speed motion appears absent.

The [Keys manual](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) includes 1/1, 1/2 and 1/4 tempo divisions with external clock. The number of seconds covered alone cannot establish that two clips contain the same steps. Record visible division, clock source and relevant channel in your private notes. Check the full loop against the clock before attributing different timing to lost memory.

| Same alias and memory | Interpretation |
| --- | --- |
| Controller log on 0–5,500 ms, earlier input unknown | Keep the earlier observation unresolved even if later traffic is quiet. |
| Same span, active on one date and monitored quiet on another | Compare the actual messages and panel movement. Incoming control could explain the change. |
| Two quiet inputs, different spans | Check the portion both cover and keep the remainder unresolved. |
| Same traffic state and span | Check firmware, clock division, pattern length, recall and startup independently. |

The private dated review stores these optional fields for each Bass, Keys and BEATS slot. Version 4 compares against earlier reviews without filling missing values. An input label describes only the specified recording interval. It cannot establish memory layout, complete backup coverage, a bootable device or physical restore. This is a desk study using published material and synthetic files.

## Studio 2.43 · Separate BEATS speed, motion and recall

[KORG’s BEATS 1.04 update notes](https://www.korg.com/us/support/download/software/0/141/1474/) describe a 1.03 defect that prevented MOTION REC SPEED from being enabled. A video with static speed is therefore inconclusive. Keep the version shown in the recording, if visible. Do not infer firmware version from the symptom.

The [KORG MIDI implementation](https://cdn.korg.com/us/support/download/files/456d19dc4cc9e6e73f7ed9ac34e38aec.pdf#page=1) separates levels, four sample speeds, stutter, decays and grain. The real-time messages can change what is heard. Compare the relevant channel, inbound CC50–53 and CC54–55, and MIDI receive settings over the same interval as the panel footage. An empty log collected on another channel proves little. [Subsystem](https://subsystem.co/supplemental/definitions/midi/instruments/korg/volca_beats) and [Pimp Your Volca](https://www.pimpyourvolca.com/whats-in-my-instrument/volca-beats) help cross-check the percussion note map. These are controller references, independent of any evidence about storage.

| Existing evidence | Record separately | Leave open |
| --- | --- | --- |
| Visible speed or stutter motion | Slot and setting, version if shown, inbound traffic coverage | Stored automation and sample contents |
| A documented recall on the same unit | Recalled slot and controller evidence for that interval | Startup selection |
| Continuous startup footage | Visible slot and unit alias | Recall fidelity, controller history outside the clip and full memory contents |

Review version 3 stores the observations separately for each slot and flags missing controller, recall or startup observations. A recorded controller observation still needs interpretation. A comparison with an older review leaves its absent fields unknown. No evidence here establishes a boot path, image completeness, calibration coverage or a physical restore. The independent Bass and Keys backup question remains open in [#15](https://github.com/fantuz/KORG-VOLCA-revival/issues/15).

## 1 January 2027 · What a Keys recording can establish

The [volca keys manual](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) describes eight sequence memories and excludes PEAK and TEMPO from recorded knob motion. The [MIDI implementation chart](https://cdn.korg.com/us/support/download/files/d9a276cdfce7ff88c32a38ba6f3ba8aa.pdf#page=1) lists incoming cutoff as CC44. Neither reference establishes which static panel values a particular unit recalls at startup. An [owner discussion](https://www.reddit.com/r/volcas/comments/14nad6v/) even names cutoff as an exception and describes differing recall behaviour. Treat those comments as a question to test. The published controls are a firmer reference for building a player.

| Observation in existing evidence | What remains unknown |
| --- | --- |
| A controller log includes CC44 | Whether the instrument received it, recorded motion or saved the change |
| A video shows motion with an audible sweep | Whether movement came from a live input, an envelope or stored motion |
| A dated photo shows panel tuning | The values in another slot or after a restart |
| A saved Solo patch opens in Studio | Hardware board contents, calibration, identity and independent recovery |

For each Keys or Bass unit, match the alias, slot and observation date before comparing records. Keep oscillator grouping, waveform, tuning, incoming controllers and motion separate. A startup record is unit-wide. The [extended review](../workstation/guide-2.42.md#private-recovery-evidence) retains a disagreement and leaves absent evidence unknown. Export both dated files privately. A version 1 review has no observations for these new fields.

A useful next comparison would pair existing, unedited recordings of the same slot at recall and startup with a time-aligned external input log. Check CC44 and PEAK separately. Leave the source unresolved when the panel or MIDI input is outside the recording. No write, reset, firmware transfer or hardware restore was attempted.

## 1 January 2027 · Compare observations without treating them as memory images

The [volca bass manual](https://cdn.korg.com/us/support/download/files/c8dc45a2465c108921a3bfbcf71e6386.pdf#page=1) describes eight sequence positions. Its [MIDI chart](https://cdn.korg.com/us/support/download/files/5b722ac465bb10f1907528e571968f4e.pdf#page=1) lists slide time, expression and gate time as MIDI-only controls. An [owner report](https://www.sweetwater.com/store/detail/VolcaBass--korg-volca-bass-analog-bass-synth-module-and-sequencer/reviews) distinguishes retained oscillator grouping from other panel choices. Treat that report as a test proposal. The chart establishes received controls, not what a numbered memory stores.

Compare the same numbered sequence across dated evidence. Record oscillator grouping separately from waveform, tuning, LFO routing, envelope switches and the incoming controller stream. If any of those are missing, keep the panel comparison open even if the notes match. A Bass Solo patch describes software controls. It cannot verify the contents of a hardware memory.

The [MONOTRIBE manual, page 17](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=17) describes sequence saving and three startup choices under global setting 5. A demo or initialized sequence at startup cannot show whether a previously saved pattern was lost. Keep separate aliases, the selected startup behavior and evidence of actual startup for both instruments. A sound comparison across A and B is useful for calibration only.

The [dated review](../workstation/guide-2.41.md#compare-private-preservation-reviews) compares coverage for all 58 positions across seven units. It retains both sides of a disagreement or an unknown and refuses cross-unit substitutions. Matching coverage says nothing about byte equality. No device read, firmware write or board restore was attempted.


## 31 December 2026 · A saved slot and an observed startup need separate records

KORG’s manuals give three additional checks for a private inventory. Keep the same unit alias throughout. Compare existing records only.

| Instrument | Evidence worth retaining | What remains open |
| --- | --- | --- |
| [volca kick](https://cdn.korg.com/us/support/download/files/c87e454404208fa61ed461dc04e8fae0.pdf#page=3) | 16 memories, working sequence and motion | KORG excludes swing, tempo and volume from the knob performances recalled with a memory. Log them separately when comparing two recordings. |
| [volca beats](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf#page=1) | Eight memories, working sequence and evidence for stutter time, depth and PCM speed | Matching step triggers alone can miss recorded changes in these controls. |
| [Original volca fm](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=1) | 16 sequences, their voice assignments, 32 programs and the working sequence | KORG lists distinct sequence and program export choices. A sequence inventory alone leaves the sound bank unverified. |

The [offline comparison](source_review.py) now flags omissions in each group and records power-on behavior separately. A missing observation remains unknown. The [2.40 private review](../workstation/guide-2.40.md) compares the saved and working coverage statuses and can reopen a separate startup checklist for all seven units. Neither a labeled recording nor a Solo patch identifies flash contents, boot code, calibration or a proven recovery path. No physical tests or instrument writes were performed.

## 31 December 2026 · A working sequence and a saved sequence can differ

Two reports of sequences returning after a clear ([Korg Forums](https://korgforums.com/forum/phpBB3/viewtopic.php?t=117835), [r/volcas](https://www.reddit.com/r/volcas/comments/1uqtmbn/)) suggest a useful control. Neither thread establishes a failed memory device. The MEMORY sections of KORG’s [volca keys](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) and [volca bass](https://cdn.korg.com/us/support/download/files/c8dc45a2465c108921a3bfbcf71e6386.pdf#page=1) manuals distinguish the current sequence from eight saved locations. A recording of the current pattern after a clear cannot establish whether any particular memory changed.

For each unit, compare private before and after observations from the same revision. Keep one record of the working sequence and one for **each** numbered slot. Record the selection and source of each observation. If only seven slots were captured, leave the eighth unknown. On each original [MONOTRIBE, p. 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16), keep the working sequence, saved sequence, global startup choice and actual startup sequence separate. The manual explicitly allows the startup behavior to change. Do not infer a successful save from a familiar power-on pattern. Keep A and B separate even when their patterns sound alike.

`python -m recovery.source_review demo` models a changed working sequence alongside eight matching slots, then a MONOTRIBE with two missing observations. These are synthetic labels for existing evidence. No clearing, saving, power cycling or device access is part of this exercise. A Studio set and its private records cannot establish the contents of controller memory, calibration, or an independent hardware restore.

## 31 December 2026 · Separate a startup observation from a complete recovery

The new [acidtribe v43 README at 5a66544](https://github.com/rikardrapp-art/acidtribe/blob/5a66544e2c813bf5c0acc3c8ded719f91b0b3c4a/README.md#L51-L76) describes a two-part audio delivery. Its author explicitly reports no real MONOTRIBE test of the audio files. The same revision describes a state in which the machine can appear functional with much of the modification absent. A boot video alone cannot establish that both parts are present. The author's MIDI development setup and reported return to stock do not validate this audio route. [KORG's updater page](https://www.korg.com/us/support/download/software/0/310/1473/) documents the vendor update. It provides no per-unit evidence of preserved songs, ribbon calibration or successful recovery from this third-party state.

Run `python -m recovery.source_review demo` offline. In the audio case only the second component and startup have synthetic evidence. The first component, song, ribbon and return to stock stay unresolved. These names represent observations, not inferred flash regions. No updater or device is required. Keep separate source identifiers, cuts and before/after observations for units A and B. The next useful evidence would be an independent, continuous recording with a known revision and separate before/after musical observations. Keep the original private.

The [seven-instrument rehearsal](../workstation/guide-2.38.md#seven-instruments) separates virtual music, handwritten records and working state. KORG's [Bass](https://cdn.korg.com/us/support/download/files/c8dc45a2465c108921a3bfbcf71e6386.pdf#page=1), [Keys](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1), [Beats](https://cdn.korg.com/jp/support/download/files/3d0c8d20029feef885d42aeb8d587c1c.pdf#page=1) and [Kick](https://cdn.korg.com/us/support/download/files/c87e454404208fa61ed461dc04e8fae0.pdf#page=3) guides describe musical controls. The [original FM specifications](https://www.korg.com/us/products/dj/volca_fm/specifications.php) distinguish sounds from sequences. Keep those inventories separate. None of these references supplies a complete image of the user's particular instrument. Independent physical restoration remains unverified for all seven units.

## 31 December 2026 · What overlapping recordings can establish

[acidtribe v43, pages](https://github.com/rikardrapp-art/acidtribe/blob/1d6c061ee8b5d006ec9f6afc9261c13561c92ed2/MANUAL.md#L73-L90) describes an edit page that can stay fixed while another page plays and receives recordings. The running indicator depends on whether the visible page is playing. If a clip shows a static display while another captures ongoing sound, check the build, page selection and chain before inferring a stall. The [clock section](https://github.com/rikardrapp-art/acidtribe/blob/1d6c061ee8b5d006ec9f6afc9261c13561c92ed2/MANUAL.md#L94-L99) describes selectable 1×, 2× and 4× outgoing clock rates with unchanged internal tempo. Two recordings at different rates could describe the same tempo. Keep the measured pulse rate and observed multiplier separate. These observations apply to this third-party version only.

The [Studio overlap view](../workstation/guide-2.37.md#recording-overlaps) identifies exact shared time spans for each instrument. A disagreement is a prompt to inspect the source. It cannot decide whether a label was wrong or a state changed. In original MONOTRIBE footage check the end of the [Global menu](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=17). Selecting a startup option and later cancelling can produce different observations without persisting a new preference. Leave the result unknown across a cut. [Sequence storage](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) requires separate evidence.

Run `python -m recovery.source_review demo` to compare invented v43 observations. Even with all eight page digests equal, an unknown edit selection and changed multiplier fail the comparison. The roles represent observations only. They imply no address, layout or access method. Keep records for A and B separate. The [Bass 1.02 listing](https://www.korg.com/us/support/download/software/0/140/4365/) identifies the version and release changes. It did not resolve the missing independent WAV match. `python -m unittest recovery.test_source_review` also changes a synthetic image outside the matching component. The component still agrees while 57,344 decoded bytes remain outside its scope. Physical restoration remains unverified.

## 31 December 2026 · Following up on [issue #80](https://github.com/fantuz/KORG-VOLCA-revival/issues/80#issuecomment-8143899429)

**Bass 1.02.** The two local readers agreed on the 65,536-byte image and trailer from the cataloged transfer. The final 8,192 bytes (offsets 57,344 through 65,535 inclusive) match the [REWORKD reference](https://github.com/labestiaroot/vbassreworkd/blob/f3d935b3a074ea1ee72d2fa00ac182d84ef025ea/scripts/build-reworkd.mjs#L17-L25) and [comparison scope](https://github.com/labestiaroot/vbassreworkd/blob/f3d935b3a074ea1ee72d2fa00ac182d84ef025ea/scripts/build-reworkd.mjs#L182-L193). The author identifies this section as PSoC data. It cannot establish panel identity, installed contents, settings, or a route back without SYNC. The two readers share one input. Keep the full WAV open in the [register](fingerprints.md).

**NuBass 1.07.** The independently published stock WAV value agrees with the local catalog. The archived ZIP and its named member passed their digest checks again. The two local readers agreed on all 114,688 decoded bytes and the trailer. The unofficial 1.15 output has a different scope. The two acquisition histories remain unknown.

With the original privately stored archives, run `python -m recovery.source_review bass` and `python -m recovery.second_reader nubass`. Both commands compare in memory and export no image. Without those archives use `python -m recovery.fingerprints report` and `python -m recovery.source_review demo`. The latter uses invented observations and compares only listed records from one unit.

| Replay question | Evidence and next check |
| --- | --- |
| Would an audible ribbon prove restoration on MONOTRIBE? | [acidtribe v37](https://github.com/rikardrapp-art/acidtribe/blob/3dc460c1a2a54611a24d5eb9b259e05300cceddb/MANUAL.md#L89-L110) describes default calibration and losing extension pages during recalibration. The synthetic check flags the fallback and all seven missing pages even when the song and page 1 agree. Apply only to that modification. Keep A and B separate. |
| Can the editor fill missing replies on FM2? | The [STROMBOLI 1.31.9 test](https://github.com/mongio/stromboli-fm2/blob/536f56ef25eaa25018acee844d3fe64ebe89f41a/docs/en/TROUBLESHOOTING.md#L33) reports defaulted fields. The demo rejects two unobserved extensions even when their digests happen to match. Original FM 1.07 remains a separate two-stage investigation. |
| Does a blinking step 10 mean Modular 1.10? | Preserve the [reported LED sequence and transfer failure](https://github.com/timandtheocean/volca-modular/issues/1) separately. Leave the installed version unknown. [KORG publishes 1.08](https://www.korg.com/us/support/download/software/0/808/4198/). |
| Should Drum POLY2 disable choke between parts 5 and 6? | [The report](https://github.com/hj-oja/vdcf/issues/16) lacks a tested version and conflicts with the [author’s notes](https://github.com/hj-oja/vdcf/blob/3a302eca6543febaa8db9bce133413cfcf6d006c/README.md#L121). Compare the same two hits with POLY2 on and off once a versioned observation exists. Keep both interpretations open. |

[Recording timelines](../workstation/guide-2.36.md#save-evidence) now retain an observed REC arming action independently of completed saves. None of these checks demonstrates physical recovery.

## 27 December 2026 · A blinking REC lamp has two explanations

[KORG's recording instructions, page 15](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=15) describe a stopped tap that arms recording. REC blinks and another tap can make it go dark. That gives a concrete alternative explanation even for a blink followed by darkness.

For a sequence save, check the [separate instructions on page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16). Identify A or B, confirm stopped playback and silence, and follow the sustained REC press continuously through the end of blinking and the lamp going dark. If the hand is hidden, audio is missing or a cut interrupts the action, leave completion unknown. A startup choice, including the saved-pattern preference, cannot supply missing frames.

In the [timeline](../workstation/guide-2.35.md#continuous-footage), mark a new segment at each edit, clock reset or unexplained jump. A clip of A saving and a later clip of B restarting cannot establish A's persistence. Keep the original media private, including untimed fragments. Even a confirmed panel save establishes neither a full memory image nor restoration after a failed update. No hardware read or write was attempted.

## 26 December 2026 · When can a save be placed before a power event?

[KORG's sequence save instructions](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) require seeing REC finish blinking. Establish which instrument and operation were filmed before marking the event. A startup preference describes a load choice, independent of sequence storage. A dark frame after a cut cannot establish when writing ended.

[Event order by recording](../workstation/guide-2.34.md#event-order) treats ranges as half-open intervals in one source. If the save range ends at 8 s and a restart begins at 8 s, the ranges are ordered. If a third clip covers 7–9 s, all three share an overlap group. Keep individual ranges visible for review. Overlap does not establish simultaneity. Verify edit cuts and source identity before treating even a clean gap as continuous footage. Untimed observations and unit B never fill a gap in unit A.

The [synthetic cases](../workstation/test_ranges231.cjs) exercise chains of overlaps, adjacent ranges, independent recordings and unknown times. The original worksheet and timeline formats remain unchanged. A successful sequence save says nothing about boot code, calibration, unobserved storage or an independent restore. Neither instrument was connected.

## 26 December 2026 · What the REC light can establish

In an existing recording, identify the unit and the operation before reading the light. For a sequence save, [KORG’s manual on page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) associates a blinking REC light with the write and the end of that indication with completion. A clip ending during the blink supports **Still saving**. A lone dark frame, an obscured panel or the Global menu save cannot establish that the sequence was saved. A startup choice on step 5 describes which sequence to load. It cannot date the last write.

[Studio 2.33](../workstation/guide-2.33.md#compare-two-monotribes) compares observations on A and B independently. Check repeated references and overlapping ranges from one source before inferring an event order. For example, if two overlapping clips show a blink and a completed save, inspect the overlap and split either range at the visible transition. Different startup settings merit the same check. Leave ambiguous evidence unknown. A warning never resolves a panel mask or changes a worksheet.

This is a documentary check using existing footage only. Even an unambiguous save and subsequent startup cannot verify firmware, calibration, boot regions or the ability to recover independently of SYNC. No hardware was read or written.

## 24 December 2026 · Separate evidence of a MONOTRIBE save from startup

[KORG's manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) describes the completed save indication on REC and the three distinct startup choices on Global step 5. A recording can show a saved startup selection without showing the save itself. A power cycle alone leaves both questions open.

The [2.32 recording timeline](../workstation/guide-2.32.md#marking-evidence-for-two-monotribes) preserves all three observations independently for A and B. Keep unit aliases fixed. Mark only evidence visible in an existing source. Split separate events across clips if their order matters. The algorithm comparing panel observations sees the exact same worksheets with or without annotations. It cannot date the save, infer firmware state or establish a complete hardware restore.

Next compare contradictory observations across overlapping ranges. Keep the sources separate and leave disputed facts unknown. No board work, firmware upload or device write is involved.

## 24 December 2026 · Track changes across several MONOTRIBE recordings

[KORG's owner’s manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) separates saving a sequence from the startup choice. A power-on can select the initial, saved or demo sequence. A later recording showing a different pattern after a power cycle does not by itself prove that saved data changed. Log evidence of startup selection and actual saves separately, retain the original footage and keep observation positions consistent. Do not perform a save to check a historical claim.

[KORG’s OS 2 feature description](https://www.korg.com/us/products/dj/monotribe/page_1.php) documents independent active steps for the synth and three drum parts. The [OS 2 addendum](https://www.hexawe.net/mess/bleHOLe/monotribe_OS%20v20_EFGSJ1.pdf#page=1) distinguishes a global view and a part held during inspection. A move between views can reveal more information without a change to the underlying settings. Do not assume the eight visible lights encode every event between steps.

### Evidence across time

The [Studio 2.31 timeline](../workstation/guide-2.31.md) retains the observations for physical A and B separately. Use a stable range per worksheet with its own time reference. In the example, A3 is skipped on Hat at the beginning, uncertain in the middle and active at the end. Comparing neighbors alone cannot locate the change. All three observations require at least one change somewhere. Its location and cause remain unknown.

For each step, intersect the sets of compatible four-part masks from left to right. When the intersection first becomes empty, end the previous run and start another at that observation. Taking the longest constant prefix cannot increase the minimum number of runs, since the remaining suffix of any valid grouping still works. Repeat separately with each part projected to on or off. Do not add the part counts to estimate the number of transitions.

Check simultaneous or repeated references jointly. For example a blinking global light, two known active parts in a second view and the remaining two active in a third can fit every pair of observations yet contradict one another as a group. The timeline withholds the affected estimate when a shared interval or repeated reference has no possible setting. Review original sources before deciding whether a change occurred within an interval, the display was misidentified, or unit labels were reversed. Identical labels alone cannot prove physical identity.

[Tests](../workstation/test_ranges231.cjs) enumerate all 4,096 ordered triples of masks per unit. An independent dynamic program checks 160 partially observed 16-clip cases. The tests cover conflicts, missing views, mixed Saved and Live positions, duplicate keys and unchanged three-way exports. No audio extraction, memory reading, firmware transfer or hardware restore is involved.

## 23 December 2026 · MONOTRIBE recordings can show a different view of the same steps

The [KORG OS 2 addendum, page 1](https://www.hexawe.net/mess/bleHOLe/monotribe_OS%20v20_EFGSJ1.pdf#page=1) distinguishes a held part during ACTIVE STEP from the combined display. [KORG's feature description](https://www.korg.com/us/products/dj/monotribe/page_1.php) confirms four independent active-step settings. The [owner’s manual, page 14](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=14) describes the PART indicators and cautions that they can blink as a low-battery warning. Distinguish the PART indicators from the eight step buttons. A glowing PART indicator alone does not tell us what the performer held.

For a recording, log the unit and the evidence that identifies the display. Mark the view unknown if a hand or edit obscures it. Keep the original clip and time range for each observation. Use a new worksheet if the view changes. Compare A to A and B to B only after checking which instrument the camera showed. Matching labels are a convention supplied by the observer.

[Studio 2.30](../workstation/guide-2.30.md) enumerates the 16 active or skipped combinations for a single step in each recording. It eliminates settings inconsistent with part notes or the observed light. A lit individual step constrains just the held part. In this model blinking in an individual view triggers review. An unknown view keeps the light as evidence and draws no inference from it. No assignment in one clip means conflicting evidence. Two valid but disjoint sets require a change. A part is named only if it differs in every possible pairing. If the sets overlap, a change is unproven. A single shared assignment proves equal settings only when it is the sole possibility in each clip.

[Tests](../workstation/test_tribe_sync.cjs) cover 1,944 combinations of view, light and partial part notes plus all 256 fully observed transitions per unit. Equality concerns the active mask only. Notes, drum hits, Flux gestures, timing, saved patterns and firmware cannot be recovered from that equality. No physical MONOTRIBE was read or written.

## 23 December 2026 · How much can one ACTIVE STEP light prove?

KORG’s [OS 2 addendum, page 1](https://www.hexawe.net/mess/bleHOLe/monotribe_OS%20v20_EFGSJ1.pdf#page=1) describes two distinct displays. With a part held, ACTIVE STEP refers to that part. With no part selected, each LED summarizes all four. KORG also describes [independent parts and linked playback](https://www.korg.com/us/products/dj/monotribe/page_1.php). A linked handoff says when the next unit begins. It cannot identify the active parts or tell us which drum hits were recorded.

The [2.29 worksheet](../workstation/guide-2.29.md) treats a global light as a constraint on four binary values. Each of the 16 combinations is checked against the light and the observed active or skipped positions for one unit. Of these, just one has all four active and one has all four skipped. The remaining 14 give the same mixed indication. Prior observations can narrow the count. Three known active parts plus a blinking light leave one possible fourth value, provided the observations describe the same state.

| Source | What to retain | What remains unresolved |
| --- | --- | --- |
| Existing video of the global display | Unit, position, visible state and source time range | A freeze-frame can hide a blink. Leave it unknown unless confirmed. |
| Existing part-specific notes | Saved or Live position, part and active mask | A skipped position can contain musical data. An active position can be quiet. |
| A pair of existing recordings | Keep the reference, roles, expected interval and both directions of the handoff | Half Tempo and independent parts can change how a phrase sounds. Do not infer a missing pulse from silence. |

The [test](../workstation/test_tribe_sync.cjs) enumerates 324 combinations of partial notes and LED observations, including unknowns. It checks the implications without writing them into a record. These are synthetic comparisons. Neither physical unit has been accessed. A complete pattern, calibration, firmware backup and independent device restore remain unverified.

## 23 December 2026 · The same note can come from a different slot

Studio 2.28 keeps a performance route and the original order in the same scene take. The [new comparison](monotribe_scenes.md) checks the route independently from the virtual sequencer events. Two identical-sounding copies can disagree at a repeated slot. A second test changes the saved sound without changing any sequencer events. Keep the source set too.

KORG’s [manual, pp. 15–16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=15) describes the behavior of disabled steps, including replacement of old data on re-recording, and the distinction between saving and selecting a sequence at startup. KORG’s [version notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) distinguish part-specific active steps and a linked handoff. For a recording of either unit, log which controls and part masks were actually observed before inferring a pattern change. A missing hit alone is ambiguous.

| Existing evidence | Useful comparison | Remaining unknown |
| --- | --- | --- |
| Two scene files | Original set, applied launches, clock source, ending, slots and virtual events | Actual MIDI arrival times and external tempo history |
| Audio of a repeated phrase | Attack order and the length of the phrase | Which of several equal slots played |
| Paired SYNC records | Source unit, polarity, direction and timing of a handoff | Inactive steps, unplayed patches and persistent state |

The paired hardware question remains open. Preserve raw recordings and keep each unit’s [SYNC worksheet](tribe_sync.md) and [MIDI retrofit record](monotribe_log.md) separate. No sequence write, reset or firmware transfer is part of this research.

## 23 December 2026 · Why an exact sequence can still sound different

[Studio 2.27 checks the complete musical source](monotribe_original.md) and independently replays its events using the virtual sequencer. The audio comparison uses one shared renderer. A match supports software preservation. A mismatch in an existing recording of either physical MONOTRIBE needs more context.

The [owner’s manual, page 8](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=8) places external audio in the signal path before the filter and amplifier. It also describes an external step clock and selectable sync polarity. [KORG’s version notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) describe noise-driven sample and hold, linked playback and Half Tempo. These are different sources of variation.

| Question for each unit and each existing take | Preserve when available | Leave open when missing |
| --- | --- | --- |
| Was AUDIO IN in use? | The original dry source, its level, the output recording and the routing note | The filtered mix alone cannot establish the oscillator patch. |
| Which clock drove the steps? | Clock source, polarity, Half Tempo, linked role and the original timestamps for each direction | A [MIDI summary](../monotribe/calibration.md#measure-input-jitter) has neither raw edges nor a hardware time origin. |
| Was the LFO using sample and hold? | Control positions and timing across repeated holds, with the unedited takes | Physical noise need not repeat the simulator’s seeded values. |
| Which performance was recalled? | The startup setting, saved sequence notes and subsequent live edits separately | The first audible pattern need not identify the saved pattern. See [page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16). |

In the synthetic counterexample, the stored kit on the silent unit and the filter on an unused pattern change. The chain still renders identically. The [test](test_monotribe_original.cjs) flags both differences. Keep the live source, [private paired observations](tribe_sync.md) and [retrofit-specific MIDI evidence](monotribe_log.md) together. No hardware image, memory contents or recovery path can be inferred from this exercise.

## 20 December 2026 · Which history produced a disputed interval?

The [Library of Congress PREMIS Data Dictionary 3.0, §2.1](https://www.loc.gov/standards/premis/v3/premis-3-0-final.pdf#page=148)
identifies a preservation event within a particular naming domain.
[W3C PROV constraint 55](https://www.w3.org/TR/prov-constraints/#entity-activity-disjoint)
distinguishes an activity from an entity. A technician's read and the file
produced by that read have different roles. One ticket covering two
controllers can leave both individual read events unidentified.

The [Bass and Keys source index](collections_review.md#follow-the-same-label-across-controllers)
uses one private alias list per collection. It checks for reused board,
capture, evidence and export identifiers across the main and panel
controllers. This is a local convention. A collision requires reviewing
the source records before counting distinct histories. It cannot establish
that hardware changed or a file is corrupt.

The [synthetic comparisons](test_range_sources.py) keep every exact
disagreement visible, including ones outside a later report's scope.
Two claimed digests of the same export that disagree call for tracing
the original documentation. A disagreement between distinct documented
captures remains unresolved too. Neither result identifies a safe image
or verifies [independent recovery on hardware](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

## 20 December 2026 · Which byte ranges have a second documented origin?

The [W3C provenance model on derivation](https://www.w3.org/TR/prov-dm/#concept-derivation) distinguishes an entity produced from earlier material from the activity producing it. [RFC 8493 section 3](https://www.rfc-editor.org/rfc/rfc8493#section-3) describes completeness and checksum verification of packages. Neither gives evidence that a board was acquired twice.

The [Bass and Keys range review](range_sources.md#which-bytes-have-a-second-documented-origin) checks relationships between earlier declarations as well as with the target. Fictional reports with a shared input, two exports of one source, unknown origins and an exact conflict exercise those boundaries. A different file name or a fresh export cannot stand in for a new acquisition. Physical recovery still needs board-specific evidence for both controllers and preserved settings.

## 20 December 2026 · What is missing from a comparison?

A [BagIt archive](https://www.rfc-editor.org/rfc/rfc8493.html#section-3)
can contain every file named by its inventory before anyone checks the
files against the declared checksums. Even verification of the entire
inventory cannot tell us that its author included every device region.
For Bass and Keys, distinguish three questions.

1. Which target bytes have an earlier declaration with the same boundaries?
2. Where comparable declarations exist, do their reported digests agree?
3. Were those reports produced from different acquisitions?

[W3C PROV-O](https://www.w3.org/TR/prov-o/#wasDerivedFrom) describes
derivation between records. Two reports derived from the same capture
cannot show that the hardware returned the same bytes twice. Even a
fresh report filename can refer to an old acquisition.

The [range comparison](range_sources.md) uses these distinctions to flag
where a technician would need better evidence. Its inputs are declarations.
No physical read, verified backup or restore follows from a clean result.
An area outside the declared scope can remain unknown. This comparison
does not implement a BagIt or PROV validator.

## 20 December 2026 · When do two declarations cover the same bytes?

The [W3C Web Annotation Data Model §4.2.6](https://www.w3.org/TR/annotation-model/#data-position-selector)
defines positions in a byte stream by counting from zero and excluding the
end boundary. Applying that convention to a service declaration gives an
end position of offset plus length. A 128-byte range starting at zero and a
second starting at 128 are adjacent.

The [Bass and Keys range review](range_sources.md) compares only claims
with identical boundaries. It records shorter or longer intersections
separately and preserves the declared source history. In the
[fictional reports](test_range_sources.py), two adjacent entries can cover
the target span without supplying a comparable digest for the whole span.
The tool cannot establish whether a technician made independent reads, or
verify either controller on [physical hardware](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

## 20 December 2026 · Does one export recur across service sessions?

W3C [PROV-DM §5.4.1](https://www.w3.org/TR/prov-dm/#term-bundle) describes
how to group statements about a source. [PROV Constraints §7.2](https://www.w3.org/TR/prov-constraints/)
applies its validity rules separately to each group. Even internally consistent
accounts can disagree with one another. Our worksheets use this distinction
as a guide. They do not implement the PROV standard.

The [collection review](collections_review.md) keeps each pair of Bass or Keys
sessions visible. For example, one report can name an earlier export as
its source, while a third report attributes that export to a different read.
The [synthetic checks](test_collections_review.py) retain both the overlap
and the conflicting attribution. A repeated name may also be a bookkeeping
mistake. Only independent records from the service can resolve it.
[Physical verification](https://github.com/fantuz/KORG-VOLCA-revival/issues/9)
remains open for both controllers.

## 20 December 2026 · Which capture produced each digest input?

The W3C PROV data model distinguishes an [entity (§5.1.1)](https://www.w3.org/TR/prov-dm/#term-entity)
such as an export from the [activity (§5.1.2)](https://www.w3.org/TR/prov-dm/#term-activity)
that produced it. A [derivation (§5.2.1)](https://www.w3.org/TR/prov-dm/#term-derivation)
can link a working copy back to the original. A second file can therefore
have a new identifier while both digest lists still trace back to one read.

The [Bass and Keys worksheet](acquisitions.md) records each controller's
capture, evidence entry and chain of entities. In the [fictional examples](test_acquisitions.py),
two reports can share a main export while their panel records describe separate captures.
The worksheet preserves missing links and digest disagreements. The records cannot
establish whether the service actually read the hardware twice. [Physical verification](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) remains open.

## 20 December 2026 · Did a second digest come from a second read?

A service can return two reports about the same file. Comparing their reported digests checks a narrow claim. It does not count independent acquisitions. The [Bass and Keys comparison](byte_comparison.md) leaves that question open even for matching records.

The Library of Congress [PREMIS 3.0 Data Dictionary, §1.5.2.3](https://www.loc.gov/standards/premis/v3/premis-3-0-final.pdf#page=73) records who created the initial digest. For each controller, keep a private note of the acquisition event, the operator or tool, the origin of the digest and the exported byte order. Two report identifiers alone cannot establish two reads.

| Material received | What can we compare? | What remains open? |
| --- | --- | --- |
| Two matching digest lists from a single export | Agreement of the declarations | Independent acquisition |
| One digest for the whole panel and two for different parts | Coverage and span boundaries | Contents until equivalent spans are reported |
| A pair of matching per-range reports tied to separate documented captures | The reported values for aligned ranges | Direct content verification, excluded regions, settings, physical restore and two cold starts |

[BagIt §2.1.3](https://www.rfc-editor.org/rfc/rfc8493.html#section-2.1.3) links each payload file name to a checksum. A service archive can use that approach to track its original files. Keep the archive manifest separate from the interval declarations. A file digest and a controller span describe the same bytes only if the file represents that precise range in the agreed order. Headers, filling gaps and joining exports change the comparison.

This work used the [synthetic tests](test_byte_comparison.py) only. The [physical evidence request](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) remains open. No real unit, firmware or service image was accessed.

## 19 December 2026 · Do both board identities survive service?

The [2.10 worksheet](board_records.md) distinguishes a provider's product identifier, physical part, individual board and ordinary export size. A Keys FY controller can report an FD prefix. That observation leaves an apparent 512 KiB ordinary export unresolved. Both panels also share identification fields with related parts. The [synthetic checks](test_board_records.py) preserve conflicting evidence even when two reports agree with one another or the service timeline looks complete. No personal unit has been identified or connected.

## 19 December 2026 · What can a partial service history establish?

The [2.9 review for Bass and Keys](service_history.md) compares four reported service events with the [two-start timeline](cold_starts.md). It retains uncertainty in each source and checks both controllers separately. A missing repair time cannot hide an earlier readback than the recorded failure. A timestamp on a different recorder cannot establish order without a shared origin.

[W3C PROV §6.2](https://www.w3.org/TR/prov-constraints/) describes the difference between ordering constraints and observations on different timelines. [RFC 5424 §7.1](https://www.rfc-editor.org/rfc/rfc5424.html#section-7.1) gives distinct fields for synchronization and accuracy. For future written service requests, ask which clocks were used, what the times describe and whether a bound on uncertainty survives. Keep each source with the original case. The [tests](test_service_history.py) use invented events. No physical restore has been demonstrated.

## 19 December 2026 · Do two reported starts establish persistence?

For Studio 2.8, the [Bass and Keys cold-start review](cold_starts.md) adds an offline check for two existing service records. [Toshiba's reset chapter](https://toshiba.semicon-storage.com/info/TMPM330FYFG_datasheet_en_20230731.pdf?did=586&prodName=TMPM330FYFG) describes a warm reset while the main controller remains powered. On the separate panel controller, [Infineon's PORS description](https://www.infineon.com/assets/row/public/documents/30/57/infineon-psoc-cy8c20xx6a-as-l-family-technical-reference-manual-trm-additionaltechnicalinformation-en.pdf#page=140) allows both external and power-on reset. Two distinct report labels or two reset events cannot establish that both boards were off together.

The [synthetic rehearsal](test_cold_starts.py) checks whether the power histories overlap on each start, whether the first round of checks finished before the second and whether all eight slot observations agree on each start. A warm restart conflicts with the claim. Missing evidence or insufficient clock precision leaves a gap. The timeline complements the [strict review](review.md) and cannot establish readback, board identity or SYNC-independent repair by itself. No instrument or firmware was accessed. [Independent recovery remains open](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

## 19 December 2026 · Repeatability across cycles and archive generations

An unchanged backup is useful only if the relevant records are present. Studio 2.7 matches an instrument by unit ID and slot or Live position. An older format without private records gives no observation at that position. An FM take can move in a list while every individual slot keeps the same content. Compare both the ordered slot list and the per-slot performances. The [archive tests](../workstation/test_detail_cycles.cjs) include that case.

For a paired Monotribe recording, keep one shared timing source and a separately justified reference interval per direction. [KORG's description of Link Sequence and Half Tempo](https://www.korg.com/us/products/dj/monotribe/page_1.php) explains why the eighth main position and clock selection matter. Label each cycle in capture order. Use a new worksheet after changing roles, clock mode, edge settings or tempo. Leave unobserved starts blank and check reversed timestamps. Review the largest discrepancy and range as well as the mean. Opposite timing errors can cancel in an average.

A synthetic A8 → B1 series of 125 and 129 ms has a 127 ms mean, a 4 ms spread and a +2 ms mean difference from a 125 ms reference. A B8 → A1 interval with one missing endpoint contributes no sample. These [worksheet results](tribe_sync.md) do not establish physical synchronization or verify onboard firmware. The [independent board assessment](independent.md) still needs evidence tied to the actual units.

## 19 December 2026 · From a matching file to a repeatable handoff

Use three independent checks when recovering a two-unit set. A file can pass one check and fail another.

| Evidence | Rehearsal | What remains unknown |
| --- | --- | --- |
| Bytes | Preserve the old digest independently. Compare two authenticated copies, including an encrypted copy after changing its passphrase. Use the [standalone reader](open_backup.py) to compare the entire decoded payload. | File identity alone says nothing about completeness of a past observation. |
| Performance | Compare [song, virtual set and private records](archive_compare.md). Inspect the two Monotribes by unit and position, so a matching alias or an identical step mask cannot substitute for the other unit. Restore into a new virtual location and reopen the output. | An older backup may omit the entire private section. A history or counts export cannot supply it. |
| Handoff | Preserve startup choice, first unit, direction, clock mode, edge choices and an independently sourced time reference. For each direction compare the start of step 8 with the start of step 1 on the next unit. Retain the original trace separately from the [worksheet](tribe_sync.md). | Only a shared timebase and an observed step transition can establish the interval. An audio onset can lag a step, or a step can be silent. |

KORG describes an ordinary SYNC OUT pulse lasting 15 ms at the beginning of a step and explains the external clock input in the [owner's manual, page 8](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=8). The [global settings, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) allow independent output polarity, input edge and startup choices. The [version 2 notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) describe Link Sequence at the eighth position, intermediate notes and Half Tempo with an external clock. The ordinary pulse width is **not** a reference interval for the handoff. Keep the two directions separate and use a reference interval appropriate to each side.

For a future before-and-after test, preserve the original settings and repeat each direction over several cycles with the same timing source. Record dropped, additional and ambiguous transitions separately. Check the original sequence after a new start before attributing differences to timing. Matching a worksheet is no proof of a factory image, calibration data or a working boot path. This is a desk study with synthetic examples. The [independent recovery assessment](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) and [hardware evidence](https://github.com/fantuz/KORG-VOLCA-revival/issues/15) remain open.

## 19 December 2026 · Checking a history across generations

[BagIt, RFC 8493 sections 1.3 and 3](https://www.rfc-editor.org/rfc/rfc8493.html#section-3) separates having the required files from verifying their checksums. The Digital Preservation Coalition's [fixity guidance](https://www.dpconline.org/handbook/technical-solutions-and-tools/fixity-and-checksums) explains why repeated checks against earlier reference information matter. The new [Studio history](archive_history.md) uses its own small JSON list. It does not implement the BagIt format.

| Question | Independent check | Remaining limit |
| --- | --- | --- |
| Did the backup set survive a move? | Match every listed file digest and size once on the second disk. Flag missing or extra files. | An earlier omission cannot be detected from this list alone. |
| Did a later inventory change earlier entries? | Check both lists against the separately saved digests. Compare the old entries in order with the beginning of the newer list. | Added order records the musician's selection. It provides no trusted creation date. |
| Is the migrated performance still there? | Authenticate both encrypted copies, compare the complete plain bytes with [the reader](open_backup.py) and independently [check the history](check_history.py). | File checks alone cannot prove that a passphrase, virtual project or hardware restore works. |
| Did the two Monotribes actually stay together? | Compare each unit's eight-step observations with its own earlier record, including the four parts, startup notes and SYNC evidence. | A matching step mask cannot establish clock phase, gate behavior or that the receiving instrument followed a handoff. |

For a future paired recording, retain the two original unit identities and record which unit led, the chosen sync edge, tempo mode, start sequence and counter position. Keep audio and any passive timing traces with the original evidence. [KORG's manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) and [update notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) describe settings that affect the interpretation. See the [comparison guide](record_compare.md). This desk study used software fixtures only. Independent recovery on Bass and Keys is still [unverified](https://github.com/fantuz/KORG-VOLCA-revival/issues/9).

## 16 December 2026 · What can an inventory prove?

The Library of Congress [digital music preservation guide](https://guides.loc.gov/music-notation-preferred-preservation-formats-for-digital-scores/digital-preservation-practices) recommends an inventory with file details, software context and separate copies. The NDSA [fixity guide](https://ndsa.org/documents/NDSA-Fixity-Guidance-Report-final100214.pdf#page=5) describes checking that content has stayed intact over time. For Studio, keep a private log of the date, app version, instrument identity, file digest, second copy location and last successful verification. Record a new digest after a passphrase change and retain the original receipt.

| Evidence | What it establishes | What still needs checking |
| --- | --- | --- |
| [Counts report](inspection.md) | The archive lists specific virtual units, patterns, project content and observation counts. | Two different performances can have identical totals. Check the affected steps and source references. |
| [Authenticated readback](open_backup.py) | The reader can decrypt this copy and check its structure. A trusted external SHA-256 identifies the saved file. | Test a second copy independently, then compare all plain bytes during migration. Keep the passphrase separately. |
| [Kick and Beats records](record_compare.md) | Two known step values can agree or differ. A gap identifies missing evidence. | Preserve a recording and the matching slot or Live reference. KORG lists CC49 as Accent on [Kick](https://cdn.korg.com/us/support/download/files/6ccaa99d5343b89209b19c07f47e3b0f.pdf#page=1) and Crash on [Beats](https://cdn.korg.com/us/support/download/files/456d19dc4cc9e6e73f7ed9ac34e38aec.pdf#page=1). A controller log alone cannot identify stored steps. |
| [Rollback rehearsal](rollback_evidence.md) | A virtual copy can survive the tested interruption and verification cases. | Physical recovery still needs revision-specific evidence for every required storage region and independent readback on a matching spare. See [Bass and Keys](https://github.com/fantuz/KORG-VOLCA-revival/issues/9) and [other instruments](https://github.com/fantuz/KORG-VOLCA-revival/issues/15). |

The current investigation uses synthetic archives and published charts only. Neither successful inspection nor matching MIDI output justifies a hardware write when the SYNC updater is unavailable.

## 16 December 2026 · What survives a change of passphrase?

The test uses three independent questions. A file may pass one without answering the others.

| Question | Rehearsal | Limits |
| --- | --- | --- |
| Can I reopen the older backup? | Keep an original encrypted file and trusted digest offline. Verify it with its original passphrase. | Old copies remain readable by anyone with both the file and that passphrase. A change cannot revoke a copy that has left your control. |
| Does the new copy preserve all evidence? | [Create a copy](migration.md) and reselect the downloaded file. Check both envelopes with [the independent reader](open_backup.py) and compare every plaintext byte before depending on it. | Browser storage and other plain exports are unaffected. File authentication alone cannot establish the date, source or truth of a transcription. |
| Do two performances actually differ? | [Compare saved and Live records](record_compare.md) using known step observations, timing units and source references. Review the model, firmware, routing and clocks as well as the steps. | The same controller number can mean different things on two instruments. Missing observations remain unknown. The same note sequence can have different settings and calibration. |

[OWASP's key rotation guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html#rotating-keys) describes decrypting and re-encrypting stored data. [CISA's backup guidance](https://www.cisa.gov/sites/default/files/2025-03/StopRansomware-Guide%20508.pdf#page=5) recommends separate offline copies and recovery testing. Studio keeps both files available while you perform the comparison. Keep the corresponding recovery credentials separate from the media.

The [Bass](https://www.korg.com/us/support/download/manual/0/140/1960/) and [Keys](https://www.korg.com/us/support/download/manual/0/138/1971/) MIDI charts assign different meanings to CC44. A file imported from a DAW retains channel and controller data, but a hardware conclusion still needs the destination mapping and reception settings. The evidence cannot establish complete nonvolatile coverage, a verified boot path or restored calibration. [Hardware assessment](assessment.md) remains open. No instruments were accessed.

## 15 December 2026 · Verify the copy and the meaning separately

The [Bass manual](https://www.korg.com/us/support/download/manual/0/140/1958/) and [Keys manual](https://www.korg.com/us/support/download/manual/0/138/1970/) describe eight saved sequences and returning sequence data to factory defaults. A factory reset can replace user work. It cannot establish that an archived performance can be reconstructed. Do not use a reset as a recovery test.

| Question | Evidence available | What would still be needed |
| --- | --- | --- |
| Is the protected copy readable without the original browser? | The [independent reader](protected.md) checks authentication and reproduces the plain digest. | A second operator should test a duplicate on a separate computer and confirm access to the passphrase. |
| Does a partial restore preserve later edits? | The browser rehearsal restores Keys while retaining newer Bass observations and compares the result. | Use non-sensitive duplicates with a known reference for each saved position. |
| Could the sound be reconstructed? | [Bass and Keys transcriptions](bass_keys_records.md) distinguish observed steps, timing, control settings and unknowns. | Retain original recordings, reference clock, routing and unobserved settings. Compare any future performance against the same reference. |
| Would a unit recover without SYNC? | Neither successful decryption nor factory setup establishes independent recovery. | [Revision-specific service evidence](assessment.md), preservation of calibration and verification of all nonvolatile regions on a separate matching unit remain outstanding. |

No device access, reset, firmware write or service operation was performed.

[Studio 2.1 crash recovery](crash.md) covers interrupted transactions, recovery after a restart and the limits of local copies. Compare [each instrument’s working and saved observations](instrument_records.md) separately.

[Studio 2.0 recovery review](rollback_evidence.md) separates file integrity, virtual rollback and evidence for resuming a performance.

The [original FM review](preservation_review.md) identifies two different configurations with the same nominal loop length. Read the performance context alongside [program and sequence changes](restore_previews.md). [Adaptive Keys](../firmware/keys_variant.md#adaptive-on-a-step-boundary) measures one two-clock window. Both exercises remain virtual.

The [15 December review](continuity.md) explains why the Toshiba identification fields for Keys can suggest a larger memory and why a panel ID can leave the suffix open. Check the actual records for both boards. The [private coverage map](coverage_map.md) reports saved phrases independently of hardware evidence.

The [seven-unit review](restore_evidence.md) compares manufacturer manuals and MIDI documentation with community firmware notes. The [restore rehearsal](rehearsal.md) tests archive identity and sound references separately. The [extended Keys experiment](../firmware/keys_variant.md#five-ways-to-resume) measures control changes after clock loss, repeated stops and long seeks.

Review dated 14 December 2026. Start with the [manufacturer record](manufacturer.md), [community reports and source projects](community.md) and [preservation comparisons](../PRESERVATION.md). The public [checks](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/recovery.yml) run independently on synthetic inputs. Each job reports its own result if another fails. Private checks use the local reference archive only. No external tool, forum attachment, user capture or manufacturer file enters these jobs.

## Four questions with separate tests

| Question | Public reproduction | Private evidence and follow-up |
| --- | --- | --- |
| Can we extract the contents of a known transfer consistently? | [Second reader](second_reader.md) tests invented mono PCM, framing, bad endings and checksum failures. | Both readers agreed across six catalogued files. The format assumptions and input are shared. [Kick stereo](kick_reader.md) adds a direct 131,072-byte comparison and [original FM](fm_reader.md) adds 262,144 bytes across two ordered stages. |
| What changes when we edit a musical behavior? | [Original virtual code](../firmware/performance.md) runs without a vendor archive. Test a single new behavior against the unchanged program with the same score. | [Bass experiment](../bass/docs/engineering.md) can also be checked separately against saved fingerprints. [Keys motion and seek comparison](../firmware/keys_variant.md) now runs at all three tempo ratios on three virtual programs. |
| What did we actually preserve? | [Rehearse losing an archive](drill.md) and [review incomplete evidence](review.md). | Keep independent device records and verify both controllers. [Public fingerprint corroboration](fingerprints.md) is separate from [same-board recovery](https://github.com/fantuz/KORG-VOLCA-revival/issues/9). |
| Can we reproduce a performance? | [Replay a trace](../firmware/replay.md) and [compare transport](tracecompare.md) without a device. | Preserve the IN and OUT streams on a common timebase. Record missing output and distinguish an independent observation from a model prediction. |

The archive audit matched 27 reference files against the saved inventory. The six mono WAVs are a subset with a common format. The Japanese Monotribe WAV and the US AAC yielded identical decisions over 982,836 aligned signal cells in the [separate comparison](README.md#monotribe-package-comparison). None of these quantities measures readable bytes on an instrument.

## Recheck the Bass experiments

For an authorized local research setup, use the pinned [Python toolchain](../bass/requirements.txt) and original Bass archive in the [catalog](catalog.json). Keep existing licensed files private. The public source contains no firmware payloads. Consult the [project notice](../NOTICE.md) and [KORG terms](https://www.korg.com/us/support/download/software/0/140/4365/) before using manufacturer software.

```console
python -m recovery.second_reader
python -m recovery.labcheck
```

The [experiment checker](labcheck.py) reads the original Bass 1.02 archive and checks the WAV and decoded image against pre-existing SHA-256 values. The existing builder produces Classic and Groove in memory. The checker verifies each complete transfer against its own saved pin, reads the result with the cell decoder, verifies the complete image pin and counts every changed byte by transfer block. The calculation shares the original input and builder. A second maintainer rebuilding in a separate environment would add independent evidence.

| Profile | Changed bytes | Affected 1 KiB transfer blocks | Matched checks |
| --- | ---: | --- | --- |
| Classic | 212 | 0, 20, 46 | WAV and image pins, 64 CRCs |
| Groove | 264 | 0, 20, 31, 32, 46 | WAV and image pins, 64 CRCs |

No command here exports or plays an updater. A changed fingerprint halts the check. Investigate the source revision and toolchain before reviewing an intentional change. Never replace a pin just to clear a failure. These are historical lab experiments. The version in the experimental transfer does not identify a KORG release. No Keys updater was modified.

## What retrocomputing contributes

| Independent reference | Practice applied here |
| --- | --- |
| [World of Spectrum tape formats](https://worldofspectrum.org/faq/reference/formats.htm) distinguishes tape blocks and a richer record of tape structure. [ZX Tape Loader](https://github.com/ibancg/zx-tape-loader/blob/master/readme.md) illustrates demodulation with block checksum reports. | Preserve the original permitted recording, its timing and the interpretation separately. Test the parser with broken data even when a checksum survives. Never apply a Spectrum decoder to a KORG file on the strength of the analogy. |
| [OS/2 Museum on floppy preservation](https://www.os2museum.com/wp/preserving-floppies/) discusses flux transitions and the limits of a sector view. [MAME's submission guidance](https://wiki.mamedev.org/index.php/Submitting_Source_Code) addresses alteration of rewritable media during acquisition. | Record exactly which layer was captured. Keep gaps and source records visible. Mirroring a directory cannot create a second device observation. |
| [Reproducible Builds planning](https://reproducible-builds.org/docs/plans/) covers byte identity and build environment. | Pin inputs, tool versions and complete output digests. An independent decoder can expose a common encode/decode mistake. An unchanged binary says nothing about a cold start. |
| [Original Monotribe investigation](https://gravitronic.blogspot.com/2011/12/decoding-korg-monotribe-firmware.html) and [follow-on decoder](https://gist.github.com/Ludo6431/1431500) share a research lineage. | Count citations of a shared result once. Keep 2.01 analysis separate from the 2.11 archive and preserve distinct histories for Monotribe A and B. |

## Refresh the external evidence

Use the [open verification issue](https://github.com/fantuz/KORG-VOLCA-revival/issues/80) for public observations. [The register](fingerprints.md) distinguishes a version claim, a local digest and a separately published digest. Recheck a model when its release page, manual revision, author repository, issue discussion or independent result changes. This is a dated review of accessible public evidence. Private groups, deleted posts, unindexed sites and future edits can leave gaps. The test workflow runs on relevant code changes and manual dispatch. It does not crawl websites.

1. Start with the model's regional support pages in the catalog. Check older release notes, global settings, MIDI charts and errata separately. Record the region, exact edition and observation date.
2. Search by model, firmware version, filename, the specific symptom and any public digest. Check original developer repositories and issues, [forum and community discussions](community.md), retrocomputing archives and independent technical write-ups. Follow references back to their earliest accessible source and look for corrections later in the thread.
3. Log the author link, claim, artifact type, evidence level, known contradictions, what would disprove it and a small reproducible test. A version label alone is insufficient. A public hash for a ZIP cannot corroborate a hash of a WAV, extracted program or installed memory.
4. Record whether the finding is **reported**, **reproduced locally**, **independently reproduced** or **unresolved**. Keep a cited report in its own category until someone repeats the measurement. Publish links, observations and original synthetic tests only. Never post unit identifiers, vendor binaries, service reports or raw personal captures.
5. Route the test to the appropriate job above. A playback match cannot clear a failed extraction, and no automated check promotes an instrument to safe for installation.

## 21 December 2026 · Retaining a changed board identification

The [W3C provenance data model](https://www.w3.org/TR/prov-dm/) distinguishes revision (§5.2.2) from invalidation (§5.1.8). We apply the distinction to a statement about a board. A correction points back to its predecessor. A withdrawal ends its use for independent support. Neither produces a new acquisition. This is a local review convention and makes no claim about the actual controller or service procedure.

[Rehearse disputed labels](range_sources.md#review-a-correction-or-withdrawal) on private descriptions. The synthetic cross-controller examples cover both instruments. We still need same-revision evidence for each board, retained settings and stored music before considering any independent recovery method demonstrated.

## Studio 2.22 · Preserving successive decisions

The [Oxford Common File Layout 1.1 specification](https://ocfl.io/1.1/spec/#version-directory) keeps earlier version directories intact as further versions are added. [W3C PROV constraints §6.2](https://www.w3.org/TR/prov-constraints/#event-ordering-constraints) describe how to test the consistency of event ordering. For local Bass and Keys reports we apply a stricter project rule. A continuation must keep every earlier decision in its original position. Two individually valid lists can still omit a withdrawal, reorder different controllers or record competing decisions. These checks use neither an OCFL repository nor a PROV validator.

[Compare histories](range_sources.md#compare-successive-histories) before using a later set of board labels. The [synthetic examples](test_label_history.py) preserve earlier disputes and withdrawal exclusions across both controllers. An operator could replace both local copies. Keep an independent earlier record. These comparisons cannot establish physical coverage, successful readback or the safety of restoring a device.

## Missing reviews and returning withdrawals

The [OCFL 1.1 version directory rules](https://ocfl.io/1.1/spec/#version-directories) require a continuous series starting at one for the versions of an object. [W3C PROV constraints](https://www.w3.org/TR/prov-constraints/) treat versions and revisions as distinct entities and relationships. We borrowed two ideas for the [private history check](range_sources.md#follow-a-chain-of-reviews). Check gaps against an independent register, and compare the contents of each pair of retained versions. A supplied excerpt can begin after review 1. It makes no claim about the missing prefix or anything beyond its last entry.

A Bass or Keys history A may withdraw an observation, B may lose it and C may bring it back. Comparing just A and C can miss the conflict. Equally, B alone can contain the only surviving withdrawal. Both cases keep disputed main and panel sources excluded according to the histories available. This is a local review policy. No board access, archive certification or proof of the identity of the signer is implied. Identical local copies cannot reveal a deleted intermediate history without independent evidence.
