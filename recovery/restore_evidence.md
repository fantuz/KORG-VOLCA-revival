# What survives a virtual restore?

**14 December 2026 · Seven instruments, offline review.** The five Volcas and two Monotribes have **58 saved sequence locations** between them. The original FM adds **32 program locations**. These are inventory targets. A location without a record stays unknown. Keep a working phrase or an unsaved sound separate from the saved locations.

## Check a sequence and its sound together

In the [FM slot rehearsal](fm_slots.md), swapping programs 1 and 32 leaves every phrase intact. An unordered list of voice hashes still matches. Sequences 1 and 16 now recall different sounds. Preserve the original order and flag every affected sequence. If two positions contain identical voices, a matching sound alone cannot identify the intended position.

The [original FM manual, p. 3](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=3) says a sequence stores the selected program number. Its `CLOnE` list covers the current program and sequence plus both saved banks. Preserve global settings, chain boundaries and the version separately. [KORG Japan](https://www.korg.com/jp/support/faq/558/) dates selectable program save destinations to 1.02.

Two tempting shortcuts can lose the link.

- **A voice file.** [KORG’s MIDI implementation 1.01, tables 1 and 2](https://cdn.korg.com/us/support/download/files/0207c8fd6dbe9f8203952a1d65e90389.txt) describes single-voice and 32-voice data in different representations. Compare like encodings. A conversion by a [patch decoder](https://github.com/pajen/volcafmpatchdecoder) can preserve voices while leaving the sequence references unaccounted for.
- **A Program Change in a recording.** The MIDI document gives no mapping to the program saved inside a sequence. Pajen’s unofficial [1.08 announcement](https://www.reddit.com/r/volcas/comments/dj7f7v/) describes patch selection with values 0–31. The [1.09 correction](https://www.reddit.com/r/volcas/comments/ezuzbt/) changes channel handling and adds an enable setting. Keep the original numbering convention and firmware history with a log. Require separate evidence of the stored reference.

## What to look for in existing records

| Unit | Saved sequences | What a matching note list can miss |
| --- | ---: | --- |
| [Bass](https://cdn.korg.com/us/support/download/files/2f40ef4723d56c66090c59ef38ea2a1b.pdf#page=1) | 8 | VCO grouping, pitch offsets, mutes and slides across the loop boundary. |
| [Keys](https://cdn.korg.com/us/support/download/files/93f9f953416733d196f8d817bb3bc668.pdf#page=1) | 8 | Flux timing, motion smoothing and tempo ratio. Motion recording excludes PEAK and TEMPO. A [virtual Glide result](../firmware/keys_variant.md) describes emulator behavior. |
| [Beats](https://cdn.korg.com/us/support/download/files/a8a87f14c9e3aef6f0e4429d15c92c36.pdf#page=1) | 8 | Recorded Stutter time and depth and PCM speed can change during the sequence. |
| [Kick](https://cdn.korg.com/us/support/download/files/8a661f5232cc2c13780c706191ff8356.pdf?response-content-disposition=inline%3Bfilename%3Dvolca-kick_OM_EFGSCJ_3.pdf&response-content-type=application%2Fpdf%3B#page=3) | 16 | Each sequence includes knob settings except swing, tempo and volume. Preserve those three separately along with the chain range. |
| [Original FM](fm_evidence.md) | 16 | Bank order and the sound assigned to each referenced position. FM2 has a different program count. |
| [Monotribe A and B, p. 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) | 1 each | Startup can select the initial, saved or demo sequence independently on each unit. Preserve A and B labels, per-part active steps and who plays after the [linked handoff at step 8](https://www.korg.com/us/products/dj/monotribe/page_1.php). |

## Interpret a pass

Keep the reference digest outside the working copy and recheck each surviving copy against it. The [Digital Preservation Coalition](https://www.dpconline.org/handbook/technical-solutions-and-tools/fixity-and-checksums) explains how a known-good copy enables repair. A digest generated only after a loss cannot establish what was there before.

Report file integrity, slot coverage, musical references and [physical recovery](assessment.md) separately. An intact virtual archive can still omit a performance detail or a controller. No hardware was read or written. This exercise supplies no evidence of a working restore after loss of SYNC.
