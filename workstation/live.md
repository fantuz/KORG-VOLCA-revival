# Connect a MIDI controller or instrument

Start with **current desktop Chrome** on [Studio over HTTPS](https://fantuz.github.io/KORG-VOLCA-revival/) or **Edge on Windows**. Both support the [Web MIDI permission flow](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API). Chrome explains [why it asks for access](https://developer.chrome.com/blog/web-midi-permission-prompt). Browser choice alone cannot predict the fastest setup. Firefox is another option for file playback. Device support and permission policy can vary by browser and computer.

Studio’s mobile layout works for editing. For a live rig, use a desktop browser, keep the page active, and start with a wired interface and headphones. Choose **MIDI → Timing → Live** for a shorter lead. Compare the [timing readings](latency.md) against **Balanced** with the same project and gear. Switch back if late steps recur.

![Studio MIDI setup showing a Bridge input and a Keys phrase preview for FM2 before any port is opened](live.png)

## Play Studio from a keyboard

1. Stop playback and recording. Choose **MIDI → Enable Web MIDI**. Grant access only if you want devices. The port menus start at **Off**. Neither opening a song nor viewing the preview requests devices.
2. Choose the keyboard’s **Input** port. Leave **Output** off and choose **Selected part**. Choose a single input channel or accept all 16. **Studio channels** follows the 14-channel [part map](README.md#optional-ports).
3. Choose **Apply routing**, confirm the active route and close the dialog. Select Keys and play. Enable **Overdub** to write notes. **Record set** captures the sound of the local mixer.
4. Try **Light** for quiet keys or **Firm** to give stronger attacks more headroom. Transpose covers ±24 semitones. Notes outside MIDI 0–127 are dropped. Mapped drum lanes retain their trigger notes. CC64 holds notes. Pitch bend supports ±2 or ±12 semitones on melodic voices. Continuous bends reach an audio take. A pattern preserves the underlying notes.

**[Map your controls](maps.md)** after enabling **Record tone CCs during Overdub** and applying the input. Choose cutoff, color or decay, press **Learn** and move a knob. Choose absolute, pickup or the appropriate relative encoder setting. Save a named map locally for future sessions. Close the panel and enable **Overdub** to write tone locks on the selected part. CC64 and channel mode controls remain reserved.

## Use OpenTheremin Bridge

Use [the Bridge companion](https://fantuz.github.io/OpenTheremin-Bridge/) or the native [Bridge](https://github.com/fantuz/OpenTheremin-Bridge) with a MIDI destination visible as an input in Studio. For example, send Bridge to one end of a virtual cable and choose its receiving end in Studio. The [Bridge setup guide](https://github.com/fantuz/OpenTheremin-Bridge/blob/009a89751b11c6cd115c827f97e8c3f4db7413ca/README.md#phone-theremin) covers the transmitter.

1. In Studio select **Input → Play → OpenTheremin Bridge**, then select a Bass, Keys or Monotribe synth voice. Leave output off. Apply routing.
2. The [companion’s mapping](https://github.com/fantuz/OpenTheremin-Bridge/blob/009a89751b11c6cd115c827f97e8c3f4db7413ca/companion/phone-theremin.html) uses channel 2, CC18 for continuous pitch from C3 to C6 and CC7 for level. Studio waits for both values. Zero level releases the sound. A continuous voice ends after 60 seconds. Start a new gesture to resume.
3. Use **Record set** for the performance. The continuous gesture follows the chosen track’s mixer and effects. Use **Panic** to release a stuck gesture.

The Bridge owns the serial connection. Studio receives standard MIDI. This workflow needs an existing MIDI path between applications. Studio neither creates a virtual port nor reads USB serial. It does not forward incoming controls to an output.

## Play an external instrument

[Preview an output profile](devices.md) before enabling devices. The preview counts the first 16 steps of the selected scene using the proposed settings. Select an output, enable **Send sequencer and live pad notes**, then apply. Start Studio playback. To monitor the external synthesizer, listen to its audio output separately. The XY expression pad, incoming keyboard and Bridge do not echo through the output.

Use one input and [multiple destinations](preflight.md). Choose **+ Add output** for each additional destination. Use **Check song** or **Check set** to see projected notes, missing ports and channel conflicts before applying. Note and clock transmission are independently enabled. Never loop the destination back into the source. The active route appears above the controls and in the main footer. The proposed settings take effect only on **Apply routing**. A failed port opening leaves a working route in place if it is still available. Routes and assignments stay out of project files, Project MIDI and set lists.

## Check a live setup

**Timing** shows the latest channel messages in each direction, session counts, MIDI clock variation and scheduler health. The output line describes queued messages. Delivery and the receiver’s audio require separate verification. A [local loopback](loopback.md) requires no devices.

**Panic** stops transport and releases tracked notes. **Disconnect** disarms both directions. Unplugging a selected port disarms the route. Check the receiver for any held notes, then select and apply the ports again. Desktop previews also request a stop and disconnect on system sleep and resume. No operating system guarantees delivery during a sudden disconnect. Keep a saved copy of each project before a show.

The [automated routing checks](test_live_ui.cjs) use simulated ports. Physical timing and instrument behavior remain open in [#11](https://github.com/fantuz/KORG-VOLCA-revival/issues/11).
