# MONOTRIBE Live · Automation and timing

**[Open Live](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html)** · [Clock and note setup](live.md) · [Studio project exchange](studio.md) · [Verify a Flux take](../recovery/monotribe_flux.md)

## Hear the changes in twelve seconds

Open **CC automation** and choose **Try motion demo**, then press **Play**. At 120 BPM each pattern lasts four seconds. The sequence alternates A and B, plays them together, then returns to the opening pattern. Unit A sweeps the filter with CC 74. Select **Unit B** and **1 · LFO depth** to see the second gesture. No device permission is needed.

To isolate the effect, clear A’s cutoff lane, play again and use Undo to restore the curve. In **Analog sound · LFO & drums**, select the hat and press **Hit**. Reduce only the hat decay and compare the sound without changing the kick or snare.

## Draw, record and edit controller values

Each pattern has four independent controller lanes per unit. One lane lasts eight local sixteenths, with 24 ticks in each. An alternating unit waits through its partner’s turn. The graph runs from tick 0 to 191 horizontally and from value 0 to 127 vertically.

| Controller | Live behavior |
| --- | --- |
| 1 · LFO depth | Maps 0–127 to 0–100% depth on the chosen waveform and target |
| 7 · Volume | Scales the whole unit, including its drums |
| 11 · Expression | Multiplies the volume level. Either controller at zero silences the unit. |
| 74 · Filter cutoff | Moves cutoff logarithmically from 100 Hz to 10 kHz |

**Draw** across the graph with a finger or mouse. Continuous drags fill the intervening ticks. For a precise change, move **Tick** and **Value**, then choose **Set point** or **Delete point**. A value holds until the next point. If tick zero has no point, the final value wraps around. Clear lane affects only the displayed controller. Undo restores the previous edit.

**Record CC** captures a replacement lane over the next complete turn for the selected unit and pattern. Start from stopped on Internal or arm before Start or Continue on external clock. Move **Value**, or enable **CC input** and send the selected controller on the matching synth channel. Other controllers and the other unit cannot write into this lane. The last change within a tick wins. An empty pass, Cancel, a tab interruption, Stop or a lost external clock keeps the previous lane. A completed pass updates playback. [The old backing continues](overdub.md) until the new one is ready.

Incoming controls also affect subsequent ribbon and MIDI note previews. Deselect CC input to clear monitored settings. **CC output** is a separate switch for recorded automation. Nothing forwards raw input directly. Playback transmits only the four supported controllers on the assigned synth channels. A receiver can retain the final value after Stop. Check its mapping before enabling this feature.

The [MIDI Association controller table](https://midi.org/midi-1-0-control-change-messages) assigns brightness to CC 74. The [MIDITRIBE I/O manual, pp. 13–14](https://amazingmachines.com.br/manuals/MIDITRIBE%20IO%20Manual%2020120218.pdf#page=17) lists CC 1, 7 and 11 for particular functions. Its table does not establish filter control on the two unidentified retrofits. [MTribe’s controller guide](https://www.fabriziopoce.com/MTribe.pdf#page=5) lists filter settings among the physical controls. Treat CC 74 cutoff as a simulator convention.

## Choose the clock direction

| Use | Setup |
| --- | --- |
| Follow a DAW | In **MIDI sync**, enable input, choose the clock source and send Start or Continue plus timing pulses. A 250 ms gap stops the transport. |
| Drive another sequencer | Leave MIDI sync on **Internal**. In **MIDI notes & clock out**, enable note output, select the destination and check **Send clock**. Press Play. |
| Send clock alone | Set both output synth channels to Off, leave Drum output and CC output clear, then enable Send clock. |

Clock output is opt-in. Selecting an external source disarms the outgoing clock. Switching back to Internal or reconnecting a device requires explicitly enabling it again. Keep DAW return routes separate. Live emits no SysEx or device updates.

The [MIDI transport specification](https://midi.org/summary-of-midi-1-0-messages) defines 24 pulses per quarter note. Six pulses advance one sixteenth. Starting at zero sends Start. At a later position Live sends Song Position Pointer and Continue. A receiver can ignore song positioning. After a scheduling stall Live can send Stop and rejoin on a sixteenth boundary to avoid a burst of old clocks. Stop and Panic clear queued messages immediately.

## Compensate a measured output delay

[Calibrate each output](calibration.md) to review an offset report, use a live correction or explicitly save a named profile.

**Output offset** shifts scheduled notes, bends, automation and clock in whole milliseconds from −50 to +100. Start at zero. When the receiver is consistently late, use a negative number. For an early receiver use a positive number. Changing the setting stops playback. Internal playback adds enough initial audio lead to send early events. Incoming external events cannot be sent into the past. Stop can cut off the delayed tail.

The [offline offset tool](../recovery/monotribe_offset.md) compares two existing logs of the same calibration passage. Its demo deliberately adds a 4 ms delay and should suggest −4 ms. That number belongs only to the demo. A recommendation requires aligned timestamps and matching, distinct note probes. The tool withholds a correction for ambiguous or unstable timing. A constant offset cannot remove jitter.

```console
python -m recovery.monotribe_offset demo
python -m recovery.monotribe_offset compare reference.csv observed.csv --same-timebase
```

Only use the last flag when both recordings really share a clock, origin and timestamp convention. Compare A and B separately. No latency measurement has been made on either physical unit.

## Individual drum controls

Each unit has separate **Kick**, **Snare** and **Hat** settings in each pattern. Level spans 0–150%, tuning spans ±12 semitones and decay spans 25–200%. With the Analog kit, individual tuning adds to the kit tuning and decay multiplies the kit decay. The controls also work on Classic. Reset voice restores just the chosen part. These are synthesizer settings. MIDI hits still carry the recorded pad velocities.

## Keep the right files

- **Save project** retains every controller point, voice setting and exact gesture. New motion or drum edits produce `monotribe-set/3`. Earlier panels and both prior set formats still load. MIDI devices, permissions and routing choices stay local to the session. [Separate input and output profiles](calibration.md) save only an alias and offset when requested.
- **WAV** preserves the simulated audio. **MIDI** carries the recorded controller changes. An explicit CC 11 lane takes precedence over pad expression messages for that turn, with attack velocity reflecting pad volume. The event trace includes controller changes at their local ticks. [Verify it against the virtual sequencer](performance.md#verify-a-set).
- **VOLCA Studio** plays the [original Flux gestures and intermediate drum hits](../workstation/native.md) alongside its editable grid. Select **Details** to check the number of active takes. On return to Live, a changed synth grid leaves the exact take available but disabled. Studio 2.26 also retains [synth volume and controller curves](../recovery/monotribe_motion.md). Clear **Keep exact Flux, drums and synth motion** when exporting for older builds. Keep the simulator save for voice settings and the original pads under a take.
- [Compare the two simulator saves](../recovery/monotribe_performance.md) and [verify retained takes against a Studio download](../recovery/monotribe_flux.md). These checks cover musical data. Hardware backup and restoration remain unverified.
