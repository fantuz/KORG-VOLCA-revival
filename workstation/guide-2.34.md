# Studio 2.34 field guide

[Open Studio](https://fantuz.github.io/KORG-VOLCA-revival/) · [MONOTRIBE Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html) · [Downloads](distribution.md) · [2.33 guide](guide-2.33.md)

## Dense starts

Select Live timing, load a dense opening and try **Warm up Play**. Keep the same output and compare a fresh launch with a prepared start. Preparation still requires four recent readings from the running audio clock. If the first note is missing, keep the entire report, including the failed attempt.

The level meter now listens alongside the post-compressor output. Playback and recording still use the compressed mix. The [paired Mac test](../.github/workflows/studio-mac-234.yml) compares the exact 2.33 and 2.34 editors and installed apps. It measures the first threshold crossing at the master, compressor, meter and output on one audio clock. An absent block and a connected block below threshold count separately. Two additional prepared starts per version and engine use only the master and output taps to check for measurement effects.

The [Web Audio compressor example](https://www.w3.org/TR/webaudio-1.0/#DynamicsCompressorNode) includes a 6 ms delay. Threshold crossing also depends on level and envelope. A main-thread callback arriving late says little about the first audio frame. None of these readings measures a speaker or physical MIDI path.

## Scene transitions

Run a long **Balanced** rehearsal with a dense backing. Save the timing report and CSV. A late chord can sound before the transport decides to restart. The first eight affected steps now retain up to four preceding callbacks each. Read the remaining margin alongside the number of queued steps. A negative margin means the deadline has passed. Older files without this history still open.

* During a running local sequence Studio can read a busy step up to 288 ms ahead at positions two and three of a new automatic scene. This gives those notes time to reach the audio clock.
* If a 75 ms or longer gap left at least four future steps in a 208 ms or larger window, a short callback can read one extra step within 560 ms. The longer 2.33 warning still has its separate 640 ms limit. The four-step scheduling budget stays in place.
* A queued scene, loop boundary, external route or recording excludes the new early read. For an immediate edit check the pending indicator. Stop cancels pending playback. See [live changes](live-edits.md).

The [2.33 trace](results-2.33.md) preserves the last four wakes for Intel step 109. Replay moves the remaining delay to step 110 at 0.379 ms. Apple silicon step 213 has only a final 226.9 ms gap. A synthetic 240 ms margin tests the new scene rule there. The earlier queue state is unknown. The dense test checks the upcoming backing scene. Each fourteen-step marker bar spans two seven-step backing scenes.

## MIDI releases

In **MONOTRIBE Live**, connect an output and select external sync before replaying a saved scene take. If the output lacks [queue cancellation](https://www.w3.org/TR/webmidi/#dom-midioutput-clear), Studio shows a warning in the output controls. Select **Use local sound only** before starting to keep incoming sync and local audio without sending notes, bend or automation for that replay. Changing this option stops the current transport. Other routes and internal playback keep their usual behavior.

With that option off, a sustained note may still wait for the page after an interruption. A queued release at a confirmed boundary can run on time. Scheduling an unconditional release earlier would also cut off a valid sustain. **Stop** now pairs a delayed retrigger with its final release once. When a saved take reaches its natural end, the player leaves the final Note Off, wheel reset and Stop in the output queue so a slow receiver can finish. Stopping early still cancels future messages on a compatible port. An independent simulated receiver can measure a stall but cannot cancel a device queue. See [overdub and clock checks](../monotribe/overdub.md).

## Event order

In **Librarian → Inventory → Monotribe SYNC → Recording timeline**, load clips and apply observed saves, power events or startup choices. Open **Event order by recording**. Switch between A and B. Compare only intervals from one recording. Overlapping ranges appear together with uncertain order. Untimed observations remain separate. Export and reopen the timeline to check the original worksheets.

A blinking REC during a documented sequence save means **Still saving**. Confirm the end of the indication from the footage. A lone dark frame, power cycle or startup preference leaves completion unknown. See [KORG’s manual, page 16](https://cdn.korg.com/us/support/download/files/b31960163ea90723ac54fcc13305f9d7.pdf#page=16). This is a review of existing evidence only. Independent firmware recovery remains unverified.

## Windows file locks

Save your work, quit Studio and wait for other programs using the file to finish. If Setup refuses an update, leave the original installation intact and follow the [recovery checklist](../desktop/install_check.md). Avoid repeated attempts while the file remains busy.

On disposable test hosts a failed two-second read still fails the upgrade check. After a delayed success three further exclusive reads 125 ms apart distinguish repeated success, a new conflict and an unknown error. A reader can return between samples or after the last one. A clear sample does not identify the process that held a file.
