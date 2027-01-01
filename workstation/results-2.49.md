# Studio 2.49 checks

[Playing guide](guide-2.49.md) · [Local test commands](../DEVELOPMENT.md#studio-249) · [Build and install records](https://github.com/fantuz/KORG-VOLCA-revival/issues/283)

## Controllers

Local muted Chromium, Edge and Firefox rehearsals used the same two simulated inputs. Each observed all seven simultaneous destinations on the intended channel, including two separately addressed MONOTRIBE synths. A newly learned CC left the first value untouched. Pickup waited for a crossing, then rearmed after recall. The output file contained three CC 90 messages spanning 0–127. An event on a second port with the same display name did not enter that observation.

| Check | Expected result |
| --- | --- |
| Duplicate pair | Refuse the second route and preserve the first |
| Two identically named ports | Skip all seven name matches until there is a unique choice |
| Invalid final strip | Reject the entire rack before releasing the first strip |
| Disconnect while learning | Cancel Learn and ignore late messages on the old port |
| Saved controller | Restore custom CC 93 on Keys, Bass, BEATS and MONOTRIBE |
| FM and Kick | Learn an FM operator and a Kick drive control, recall the profile, reopen a patch and leave the song unchanged |

## Sound and placement

A quick first tap used to end while the Kick processor loaded. The muted output now has a measured nonzero signal. With the pulse and pitch envelope off, the model produces 55 and 110 Hz within one positive zero crossing over one second at 44.1, 48 and 96 kHz. All ten controls changed the generated signal. These are software measurements. Physical sound, sensitivity and MIDI timing remain open in [#331](https://github.com/fantuz/KORG-VOLCA-revival/issues/331).

Two synthetic FM notes shared a grid cell while recording with a backing scene. Both appeared in the original event list. Auditioning a proposed FM placement and a Keys placement and cancelling both left the serialized project unchanged. The one-bar preview omits tempo and meter changes.

## Timing

The local Chromium startup checks covered 16 cases across cold, prepared and polling modes. The release workflow reverses the Apple silicon buffer comparison order on Chromium and Electron. Compare each one-minute run's elapsed time, restarts and late voices with the [2.48 control](results-2.48.md). The Playback buffer remains experimental. Review the actual hosted results in [#170](https://github.com/fantuz/KORG-VOLCA-revival/issues/170) before drawing conclusions about either mode.

## Recovery

The [Kick review](../recovery/research.md) separates control messages, public file references and independent byte evidence. No device was connected, updated or restored. The [installation tests](../desktop/install_check.md) use disposable profiles and six pinned prior downloads from 2.48. A Windows sharing violation while the intentional reader is holding a file has a known cause. A later sharing violation still requires independent evidence. See [#171](https://github.com/fantuz/KORG-VOLCA-revival/issues/171).
