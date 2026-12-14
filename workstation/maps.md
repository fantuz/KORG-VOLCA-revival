# Reuse a MIDI controller map

A map assigns up to three knobs to **Cutoff**, **Decay** and **Color** on the selected Studio part. The controller can be a keyboard, a box of knobs or a software MIDI source. [Bridge mode](live.md#use-opentheremin-bridge) has its own fixed pitch and level controls.

## Learn the controls

1. Stop playback and recording. Open **MIDI**, choose **Enable Web MIDI**, select an input and enable **Record tone CCs during Overdub**. Leave the output off for a local session. Choose **Apply routing**.
2. Open **Controller maps · Learn a knob**. Choose a control and a response. Press **Learn** with Enter or click it. Turn the matching knob once. Check the channel, controller number and response in the list. The learning message itself leaves the song unchanged.
3. Repeat for the other controls. One channel and CC pair can control only one target. If two knobs conflict, Studio keeps the previous assignment. Select its target and use **Clear control** to free it. Learning a different knob for an existing target replaces that assignment. **Clear all** removes the active assignments.
4. Enter a name and choose **Save map**. Close the MIDI dialog, select the part and step, then enable **Overdub**. Turn the controls to write step locks. A continuous sweep on one control and step can be undone together.

The input filter applies during learning and playback. CC64 is reserved for sustain. CC120–127 are reserved for channel mode. A learned control takes precedence over its default Studio tone assignment. Studio never echoes these input messages to an output.

## Choose a response

| Response | How the control behaves |
| --- | --- |
| Absolute | The value follows the knob directly from 0 to 127. |
| Absolute · pickup | The knob must reach or cross the step’s current value before changing it. This avoids jumps when switching parts. A new step, another part, an outside edit or stopping playback can require pickup again. |
| Relative · 1 / 127 | Two’s complement encoder. 1 adds one, 127 subtracts one and 0 holds steady. |
| Relative · 65 / 63 | Binary offset encoder. 65 adds one, 63 subtracts one and 64 holds steady. |

Relative encoders start from the current tone value and stop at 0 or 127. Use the response that matches the controller’s own settings. If pickup feels unresponsive during a fast passage, try changing a stopped step first.

## Load at the next rehearsal

Open **MIDI → Controller maps**, select a saved name and choose **Load map**. With no active input, this shows a silent preview. No MIDI permission or port is requested. To activate it, choose the input with the right channels, enable **Record tone CCs during Overdub**, then **Apply routing**. You can also load the map after applying a compatible input. A channel mismatch rejects the complete map. Recheck the applied channel filter before loading it again.

Changing the route or disconnecting clears active assignments. Saved maps remain available. **Delete saved** removes the named copy and keeps active controls working. Saving over an existing name asks for confirmation.

## Where the map lives

Studio stores the map name, channel, CC number, response and target in local storage. Device names and port IDs are excluded. Saved maps never open ports at startup and never travel in projects, MIDI files or set lists. Tone locks recorded into the song do travel with that song.

Pages, local HTML files, desktop apps and different profiles can have separate storage. Use generic map names on shared devices. Clearing site data can erase maps. If storage is unavailable, you can still learn controls for the current session.
