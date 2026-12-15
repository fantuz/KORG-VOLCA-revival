# MIDI automation in Studio 2.2

Open **MIDI → Automation** to draw controller movements without enabling MIDI. A lane holds one controller number on one Studio channel. Its points follow the arrangement across scene repeats, tempo changes and meter changes.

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

Project JSON and **Project MIDI** retain exact lane data, including muted and unused points. Use Studio 2.2 or later to open songs containing this optional field. **Sequence only** writes ordinary 7-bit controller messages in format 0 or 1, rounded to the chosen 96, 480 or 960 PPQ. Exported channels follow Studio's numbered map regardless of local ports. An exported section starts with the latest preceding value if the lane has one. Importing a plain or edited MIDI file uses Studio's existing note and tone-lock conversion, so use a project copy for exact editing.

Projects can store up to 32 lanes and 8,192 points total. Each lane contains `channel` (1–14), `cc`, and ascending `points` pairs of absolute thousandths of a tick and value (0–127). The CC selector excludes bank selection, data entry, CC 64–69, parameter selection and channel-mode commands. Port identifiers, timestamps from the computer clock and recording or sending permission do not travel with the song.

## Verification

Run `node --test workstation/test_automation.cjs` for validation, tempo and loop conversion, routing, queue management, project recall and an independent MIDI event check. Run `node workstation/test_automation_ui.cjs studio.html` with Playwright and Chromium for mobile editing and simulated input and output. These tests exercise scheduled timestamps and software behavior. Physical MIDI latency and device-specific CC handling still need a hardware test.
