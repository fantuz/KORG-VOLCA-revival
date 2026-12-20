# Reconnect a device in Studio 2.15

## A MIDI cable or interface went away

1. Check for held notes on the receiver. If the cable is already out, it might have missed its Note Off. Studio unlinks the routes and turns Overdub off. Internal playback can continue locally. A song following an external clock pauses.
2. Reconnect the interface. Open **MIDI → Live MIDI**. If you see **Restore audio**, close the MIDI dialog, restore the audio clock and [refresh ports after the interruption](midi-wake.md). For a cable change alone, use **Refresh ports** if the list is stale.
3. Choose **Review previous ports**. Check every input and output, including the additional outputs. The button fills the menus without opening ports or sending notes.
4. Stop playback and finish any recording. Choose **Apply routing** only when the choices are correct. Start playback and enable Overdub separately if needed.

The last successfully applied route stays in this window only. Studio checks the port ID, direction, displayed name and manufacturer. Those fields cannot prove physical identity. A matching name alone leaves the route unavailable. If a port is missing or changed, choose **Forget ports**, select each device manually and review the route. If the list expired, choose **Enable Web MIDI** first. Editing routing settings also clears the shortcut. Disconnecting deliberately, switching projects and closing the window clear it too.

If the system replaces a port object during review, Studio clears the selections and asks for a fresh review. This prevents a device swap during setup from opening an unreviewed route. Connection checks still run before arming. Project JSON, MIDI and set lists do not carry this shortcut.

## Cancel a slow connection

**Apply routing** changes to **Cancel opening** while the driver is opening ports. Press it to abandon the attempt, or close the MIDI dialog. A working route stays active unless you disconnect it or one of its own ports changes. Use **Disconnect** to turn MIDI off completely.

Studio cancels an attempt if a selected port vanishes, changes its reported name or manufacturer, or returns as a different object. Even a brief loss reported during opening requires another review. Unrelated device changes leave the route alone. After a failed reconnection, choose **Review previous ports** again before applying.

Studio waits up to eight seconds per port. It asks newly opened ports to close when a connection fails. A driver can finish an old request later. Studio then closes that port again unless a newer route has claimed it. No incoming messages from an abandoned attempt should start playback or enable Overdub. The browser and driver determine whether a port can actually close.

## The audio output changed

The browser may report a device list change even for an unrelated microphone or camera. Studio keeps a running clock and recording alive. Choose **Keep audio** if you still hear your mix. Otherwise finish recording, save the WAV, stop playback, select the intended output in the operating system and choose **Reset audio**, then **Restore audio**. Reapply MIDI separately.

This notice depends on the browser's device events. Studio does not request microphone access or enumerate audio devices. If the clock stops or the computer sleeps, use [interruption recovery](audio-recovery.md). Save any partial take before replacing it.

## Verification

Run `node --test workstation/test_multi.cjs workstation/test_ports.cjs workstation/test_perform.cjs` for deterministic checks, including late replies before and after a retry and an existing route with notes still queued.

Run `node workstation/test_reconnect_ui.cjs studio.html` with Playwright Chromium. The muted test simulates three ports. It covers same-name and same-ID replacements, cancellation, a brief loss during opening, a delayed driver reply, local playback, a stale external Continue and an audio reset. Physical USB, interface drivers and MIDI receiver behavior need separate checks.
