# MIDI automation in Studio 2.3

Open **MIDI → Automation** to draw controller movements without enabling MIDI. A lane holds one controller number on one Studio channel. Its points follow the arrangement across scene repeats, tempo changes and meter changes.

## Bring controller moves in from a DAW

1. Export a Standard MIDI File from your DAW. Include the actual MIDI CC events. A plug-in parameter curve may need conversion to controller messages in the DAW first. For a practice file, download the [controller study](../docs/Controller-study.mid). Its two curves use CC 74 on channel 1 and CC 71 on channel 4.
2. In Studio, open the **destination song**. Stop playback and recording and disarm controller recording and sending. Choose **MIDI → Automation → Import MIDI CCs**, then pick the file. No hardware access is needed.
3. Check the track, channel, CC and point counts. Select a **Start at** bar in the destination song. Studio places file tick zero there. Leave any unwanted tracks on **Skip**. Use **Select new curves** to select changing values on unused lanes across all pages. To include a fixed value, choose the lane's action manually.
4. Review conflicts and the counts of added, changed and removed points. Choose **Apply import**. The study adds 32 points in a song with both lanes free. Choose **Cancel** or close MIDI to leave the preview without applying. Close MIDI after applying to use **Undo** for the entire import.

| Action | At matching ticks | At all other ticks |
| --- | --- | --- |
| Skip | Keep current values | Leave the lane unchanged |
| Add lane | Destination is unused | Copy the incoming points |
| Merge · keep current | Keep current values | Keep existing points and add new ones |
| Merge · file wins | Use the incoming values | Keep existing points and add new ones |
| Replace lane | Use the incoming values | Remove previous points across the whole lane, then copy every incoming point |

Each track, channel and CC combination has its own row. Channel numbers 1–14 initially follow Studio's logical map. Choose a destination explicitly for channels 15 and 16. Remapping resets the action to **Skip**. If multiple tracks target the same channel and controller, choose one or remap them. You can import another track in a second pass and review the merge. Repeated values at the same tick within one source lane use the last message.

The import preserves beat positions by converting the file's quarter-note resolution to 96 Studio ticks per quarter, rounded once to the nearest thousandth of a tick. Studio keeps the destination song's notes, tempo and meter. Later points stay in the song beyond the current playback range. Turn on Chain or extend the arrangement to reach them. A source that exceeds the project time limit or 8,192 points in one lane is unavailable as a whole. Export a shorter clip to use it.

Check the receiving instrument's controller assignments before arming output. Studio calls CC 74 **Cutoff** in its own map. Your instrument may respond differently. Imported lanes are ready to edit and remain disarmed. Bank selection, data entry, mode switches, parameter selection and other reserved CCs are counted separately. Pitch bend, pressure and system-exclusive data are excluded. Each accepted CC is a separate 7-bit value. Studio does not combine controller pairs into 14-bit parameters.

**File limits** · Type 0 and 1 with quarter-note timing, up to 16 MiB, 256 tracks and 1,500,000 events. Controller review accepts up to 4,096 source lanes and 131,072 points. Narrow the export in your DAW for larger sessions.

## Draw a filter sweep

1. Select Studio channel 1 and controller 74. Choose a single bar in **View** to zoom in.
2. Tap the graph to add a point, or enter tick `0` and value `28` and choose **Add / replace**. Add a second point at tick `48` with value `100`.
3. Drag a point to move it, or select it with **‹** and **›**, edit **Tick** and **Value**, then choose **Move**. The graph shows each held value. For a smoother sweep add intermediate points or record a knob movement.
4. With focus on the graph, use left and right arrows to select, up and down to change value, and Delete to remove a point. **Clear lane** asks before removing the whole lane. Close MIDI for Studio's Undo and Redo.

The tick field is absolute from the song start, even in a zoomed bar. At 96 ticks per quarter note a sixteenth lasts 24 ticks and the second 4/4 bar begins at 384. Whole-song view shows the active arrangement. Turning Chain off plays one bar. Later points stay in the project when you shorten a song. Extending it reveals them again. Changing meter moves the bar lines around existing tick positions.

## Record a knob

1. Open **MIDI → Live MIDI → Enable Web MIDI**. Choose an input and either keyboard mode. Choose a channel filter that includes the incoming hardware channel. **Apply routing**. For input-only capture leave outputs off.
2. Open **Automation**. Choose the Studio channel and controller. The status line gives the corresponding physical input channel from the applied channel map. For example, map Studio 1 to hardware channel 16 to record a channel 16 controller into Studio 1.
3. Press **Record lane**, then **Play**. Turn the knob and press **Stop**. In follow mode use the external transport. Recording uses the MIDI event timestamp and the scheduled tempo within each step. Events before the first scheduled step are ignored.
4. Select the take in **Saved lanes**. Capture adds points to the lane. Repeated passes keep earlier points except at identical timestamps, where the newest value wins. Clear the lane before a replacement pass. An uninterrupted take groups into one undo action.

The record arm is separate from Overdub and tone locks. It intercepts only the selected channel and CC while recording. Incoming messages are never echoed. Bridge mode keeps its own expression handling. A route change, unplug, Pause, Stop or Panic cancels the arm.

## Play through a MIDI output

Choose **Studio channels** on the primary output and enable **Send sequencer and live pad notes** and **Include Studio automation CCs**. Apply the route. Check the destination instrument's CC assignments and keep its output out of the input path. Then choose **Automation → Send all lanes → Play**. This sends the existing sequencer notes and mix controls along with all audible lanes. The record and send arms are mutually exclusive and expire when transport stops. Queued MIDI is cleared on Stop. A receiver may keep the last controller value it already heard.

- Studio remaps each logical channel through the applied routing table. The extra outputs and instrument-specific note profiles do not receive lanes.
- A lane owns its controller number for the song and suppresses the matching automatic mix or tone-lock CC. Add a point at tick 0 to set an explicit initial value. Seeking inside a lane sends its latest preceding point once.
- Muting a channel suppresses its lanes. Beats shares channel 10, so its lanes play while any Beats part is audible. Solo is respected.
- These controls drive MIDI. The internal synth, audio recordings and rendered stems retain their existing parameter and tone-lock behavior. The application does not infer a model-specific parameter from an arbitrary CC number.

## Save and exchange

Project JSON and **Project MIDI** retain exact lane data, including muted and unused points. Use Studio 2.2 or later to open songs containing this optional field. **Sequence only** writes ordinary 7-bit controller messages in format 0 or 1, rounded to the chosen 96, 480 or 960 PPQ. Exported channels follow Studio's numbered map regardless of local ports. An exported section starts with the latest preceding value if the lane has one.

Use **Open** for exact project recall. Opening a plain or edited MIDI file uses Studio's existing note and tone-lock conversion. To add controller lanes to that arrangement, choose **Import MIDI CCs** as a separate step with the same file. This always reads the MIDI events, including any exported mix or tone changes. A DAW export of the same bar range as the arrangement helps align material from an excerpt.

Projects can store up to 32 lanes and 8,192 points total. Each lane contains `channel` (1–14), `cc`, and ascending `points` pairs of absolute thousandths of a tick and value (0–127). The CC selector excludes bank selection, data entry, CC 64–69, parameter selection and channel-mode commands. Port identifiers, timestamps from the computer clock and recording or sending permission do not travel with the song.

## Verification

Run `node --test workstation/test_automation.cjs` for validation, tempo and loop conversion, routing, queue management, project recall and an independent MIDI event check. Run `node workstation/test_automation_ui.cjs studio.html` with Playwright and Chromium for mobile editing and simulated input and output. These tests exercise scheduled timestamps and software behavior. Physical MIDI latency and device-specific CC handling still need a hardware test.

Run `node --test workstation/test_daw_automation.cjs` to check CC-only files, independent source tracks, remapping, duplicate events, conflict handling, project limits and exact project recall. Run `node workstation/test_daw_automation_ui.cjs studio.html` to exercise the review panel, cancellation, undo and redo at desktop and phone sizes.
