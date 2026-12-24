# Studio 2.32 · Play, overdub and document a performance

## Starting a dense song

In [Studio](https://fantuz.github.io/KORG-VOLCA-revival/) choose Live timing, open **MIDI → Timing → Warm up Play** and wait for Ready. Return to the transport and press **Play**. **Release audio** cancels preparation. Check your output again after changing devices.

A fresh, explicitly prepared local opening with at least eight audible attacks gets 44 ms of scheduling lead. The previous lead was 24 ms, so Play can take an extra 20 ms. A sparse opening retains 24 ms. The editor counts the current opening when you press Play. Try muting a part after preparing. Preparation is optional and takes time of its own. The cold dense target stays at 84 ms of audio time. These are scheduling budgets, not speaker latency measurements.

In Balanced mode a delayed callback just before a rest can leave the next note exposed. After the first 16 steps, a 50 to under 112 ms gap can let the local player read through the rest up to one audible step in the same scene, within 400 ms and the ordinary four-step limit. A queued scene, external routing, recording or metronome prevents this extension. An edit too close to its deadline can still be deferred. A long stall beyond the queued audio still needs a restart.

## Reading the outgoing MIDI clock

In [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html), use a dedicated clock output and start an internal overdub while stopped. Choose **Outgoing clock history → Read timing** after Stop. A cancellable output gets a 50 ms queue target for this start. An overdub added to an already playing loop keeps its existing timing. Standard playback and outputs without cancellation retain 25 ms. Newly captured edits wait for the already scheduled material to finish. Stop clears cancellable output. Devices without cancellation can still play messages already sent.

Read the callback gap next to the remaining queue and next pulse margin. A negative margin means the next pulse was already due. Up to eight recent incidents survive Stop, with at most four callbacks each. This local reading contains no port identities or performance content. A resynchronization uses the next whole sixteenth. Do not infer DIN timing, synthesizer latency or a particular cause from this reading.

## Marking evidence for two MONOTRIBEs

1. Open [Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) and choose **Inventory → Monotribe SYNC → Recording timeline**. Choose **Try three clips** to practice or add your existing worksheets.
2. Pick a clip. Keep A and B assigned to the same physical units across the timeline. Set the source and optional range.
3. Open **Save, power and startup observations**. On A and B separately record only what the source shows. Use **Save confirmed** for evidence of a completed save, **Power cycled** for an observed cycle and **Startup** for the selected sequence. Leave everything else unknown. A startup setting can be observed independently of a restart. If the order matters, use separate clips.
4. Choose **Apply clip**. Switch units to read each summary. A confirmed save on A leaves B unchanged. These annotations never change the worksheet, resolve an unknown light or change the minimum count of setting changes.
5. **Save timeline** downloads a private, unencrypted JSON file. **Open timeline** reloads it. Annotated clips use timeline format 2. Earlier Studio editions understand only format 1. Clear all six choices on every annotated clip and apply each change to export a separate compatible copy. Keep the annotated original.

The [KORG manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16) distinguishes the save indication from the initial, saved and demo startup choices. Existing footage is sufficient for this exercise. Studio never writes the unit. A timeline cannot establish that a hardware backup is complete or restorable.

## How to read the release checks

[Tracking issue #283](https://github.com/fantuz/KORG-VOLCA-revival/issues/283) collects the results. The [paired Mac study](https://github.com/fantuz/KORG-VOLCA-revival/actions/workflows/studio-mac-232.yml) checks the two app bundles and their ad hoc signatures against their expected source and uses fresh profiles with muted output. Each Intel engine gets four pairs of dense prepared starts and one pair each of sparse prepared and dense cold controls. Each host and engine runs reference and dense minutes in both release orders. A tap missing a full silent block stays uncertain. Report preparation, Play to signal, per-voice margin, marker losses, grid shift and wall versus audio clock separately.

In the Windows installation log look for idle resource counts before launch, counts after a refusal, follow-up denials and any later successful read. An empty count cannot prove that the file is free. The initial two-second check still decides the result. The independent lock fixture exercises a three-second reader. Desktop packages have no publisher signature or Apple notarization.
