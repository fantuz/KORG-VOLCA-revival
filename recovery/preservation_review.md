# When matching original FM slots sound different

**15 December 2026 · Review of existing records.** The [FM inventory checker](fm_slots.md) compares 32 voice fingerprints, 16 phrase fingerprints and the saved program references. A matching pair can still leave the timing and expression of a performance unresolved. These checks apply to the original Volca FM. They use no instrument or updater.

## Two ways to get the same loop duration

Suppose an old take has eight active steps and lasts as long as sixteen ordinary steps. [KORG’s original FM overview](https://www.korg.com/us/products/dj/volca_fm/) describes how Warp Active Step stretches the active steps over the full sixteen-step span. The [owner’s manual, page 3](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=3) also describes independent tempo ratios.

| Eight active steps, same clock source | Expected loop length in full-speed step periods |
| --- | ---: |
| Ordinary playback at full speed | 8 |
| Warp at full speed | 16 |
| Ordinary playback at half speed | 16 |

These are nominal durations derived from the documented controls. The two sixteen-period cases show why a loop length alone cannot identify the original settings. Compare the active-step mask, Warp state, tempo ratio and clock source in dated notes or photos. Check the next downbeat and the chain range in the recording. Leave unobserved settings unknown. This calculation makes no claim about individual step rounding or which settings survive a transfer.

## What a MIDI take can miss

- **Expression.** [KORG’s MIDI implementation 1.01, section 2-1](https://cdn.korg.com/us/support/download/files/0207c8fd6dbe9f8203952a1d65e90389.txt) separates incoming note velocity from CC41. A zero-velocity Note On releases a note. Positive attack velocities do not set the dynamics in this specification. CC41 values 0 and 1 both select 1. Keep the original event values and order, including controller events before the first note. Record the short-message setting and any modified firmware separately.
- **Motion.** The [manual’s Motion Sequence section](https://cdn.korg.com/us/support/download/files/f160e38a8112b463f6546dad35091bd5.pdf#page=3) includes the velocity and transpose sliders but excludes tempo. Check the recorded automation, its playback and smoothing settings, and the separate tempo history. An outbound log from a modified instrument cannot establish what its receiver accepted.
- **Version.** [KORG’s release history](https://www.korg.com/us/support/download/software/0/558/3012/) lists corrections to EG4 and the editable range of Key Velocity Sense in 1.03, then a Song Position Pointer correction in 1.07. Preserve the version recorded at each take. A difference after a seek merits a separate comparison with playback from the beginning. These notes alone cannot diagnose a particular discrepancy.

In [Studio Librarian](librarian.md), keep the slot result and add unresolved performance details to the private note for that unit. Retain the original recordings and full logs separately. Neither a successful virtual restore nor a matching performance establishes [physical recovery](fm_evidence.md).
