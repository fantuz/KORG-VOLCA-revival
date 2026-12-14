# When a familiar sequence sounds wrong

See the [updated KORG manual comparison](manufacturer.md) for the SYNC interval setting, Keys tempo ratio and Song Position Pointer. Preserve the manual edition with the actual settings.

**Protect the live performance first.** Keep the current phrase and panel observations separate from saved patterns. A recall, a restart or a change of clock source can lose useful evidence. Use existing private recordings and notes for this comparison. Leave any unobserved state unknown. This is a paper exercise for normal playback, never a procedure for a transfer in progress.

## Bass and Keys memory

| Check | Bass | Keys |
| --- | --- | --- |
| Which sequence was selected? | KORG describes eight memories numbered 1–8. Record the VCO grouping and mutes separately. | KORG describes M1–M8. Record Flux and tempo division alongside the phrase. |
| What could change the sound? | A shared sequence can drive two or three oscillators at different pitches. A single note in a log cannot tell you the grouping. | The manual excludes PEAK and TEMPO from recorded knob motion. Preserve their positions along with motion enable and smoothing. |
| What looks like a reset? | The sequence reset prompt shows `LdPr` with REC and PLAY flashing. | The sequence reset prompt has REC and PLAY flashing after startup with FUNC and MEMORY held. Other modes also use flashing lights. |

The [Bass manual](https://cdn.korg.com/us/support/download/files/2f40ef4723d56c66090c59ef38ea2a1b.pdf#page=1) and [Keys manual](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) describe MEMORY as sequence storage. Neither procedure establishes a complete sound-program export. On both, FUNC with MEMORY has a save function during normal operation and enters sequence reset when held through startup. **Only at the positively identified factory sequence reset prompt**, PLAY cancels and REC replaces personal sequences with defaults. Never enter this mode to test a backup. If the mode is uncertain, leave the controls alone and record how the unit got there.

## Check what the computer sent

A knob photo can miss part of the performance. Footnote 3 of KORG's charts marks the following controls as MIDI-only. Compare the original DAW track, its channel, the destination and the last known values *before* the first note, then changes during the phrase. Preserve the original timing. Record whether MIDI RX ShortMessage was enabled. A transmitted value alone cannot show that the instrument accepted it.

| Chart | MIDI-only controls | Example of a mismatch |
| --- | --- | --- |
| [Bass, chart 1.01](https://cdn.korg.com/us/support/download/files/5b722ac465bb10f1907528e571968f4e.pdf) | Slide Time CC5, Expression CC11, Gate Time CC49 | A note list can match while the gate length differs. |
| [Keys, chart 1.02](https://cdn.korg.com/us/support/download/files/d9a276cdfce7ff88c32a38ba6f3ba8aa.pdf) | Expression CC11 | CC49 controls envelope attack here. A Bass controller list cannot be applied by number alone. |

These are chart revisions. Check the actual firmware and the modified MIDI OUT path separately. If the only evidence is an outgoing note log, mark incoming controls unknown.

## Monotribe A and B at startup

Keep three observations for **each** unit. Preserve the live phrase, what is known about the saved sequence, and the configured startup source. The [owner's manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) gives these meanings for **Global menu** step 5. Ordinary playback LEDs do not identify that setting.

| Previously recorded indication | Startup source | What can be concluded |
| --- | --- | --- |
| Off | Initial sequence | Saved music remains unchecked. |
| Blinking | Saved sequence | Compare to that unit's saved reference, including any evidence of later edits. |
| Steady | Demo sequence | Hearing the demo alone cannot establish erasure. |
| Missing or uncertain | Unknown | Leave the saved sequence unverified. |

The [base manual, page 14](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=14) describes all steps enabled at startup. [KORG's version 2.1 notes](https://www.korg.com/us/products/dj/monotribe/page_1.php) describe separate active steps for each part, intermediate synth events, synth volume automation and recorded rolls. Preserve each part's active steps independently. Which edits survive on these specific units is unverified.

For a seven-position hat over eight-position drums, compare 56 consecutive positions and the next downbeat. The hat makes eight passes while the drums make seven. If **Linked Sequences** was in use, KORG describes a handoff at step 8. Record which unit played each segment. A single silent instrument during its partner's turn can be expected.

## Record a separate result for each observation

For example, a Keys M3 capture could have matching chord pitches, changed timing, unknown motion and no record of incoming expression. Retain all four findings. Compare the [performance references](performance.md) and [clock traces](timing.md) separately. Replaying a transcription cannot verify a stored pattern, a [controller readback](evidence.md) or a [physical recovery](bench.md).
