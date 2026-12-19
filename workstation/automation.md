# MIDI automation in Studio 2.7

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

## Thin several controller lanes together

Choose a saved controller lane with at least three points in the visible passage. Open **MIDI → Automation → Thin points**. With several lanes saved, **Apply to** offers three scopes.

| Scope | What changes |
| --- | --- |
| Current lane | The lane on the graph. Every new preview starts here. |
| Current + selected | The displayed lane plus the channel and CC pairs you check. |
| All saved lanes | Every saved lane in this song, including muted tracks. |

**View** fixes the time range for all selected lanes. A bar ends just before the next bar begins. **Whole song** leaves points beyond the arrangement untouched. Each lane keeps both endpoints in the range. A lane with fewer than three points in view is unchanged.

Read the before and after counts and the peak error for each lane before applying. The graph and listening buttons cover only the current lane. The same maximum held-value error applies separately to every selected lane. Repeated values can trigger hardware actions, so exclude any lane where repeats matter.

**Apply** commits all reductions together. Close MIDI and choose **Undo** once to recover every original point. **Cancel** leaves the song as it was. If the destination changes during review, cancel and start a fresh preview.

## Thin a controller lane

To reduce a dense recording, open **MIDI → Automation** with playback stopped and sending and recording disarmed. Choose a saved lane, then **Whole song** or a bar under **View**. **Thin points** becomes available when at least three points are visible.

1. Choose **Thin points**. The mint line previews the result over the dashed original. Start with **Maximum error** at 0 to remove only repeats.
2. Set a limit from 0 to 127 in controller units. The preview shows the old and new counts for this view, the largest error and, when it differs, the first tick where that error occurs. Changing **View** recalculates from the original points.
3. Choose **Listen to original** and **Listen to preview** to compare the same passage with a local reference tone. Use **Stop** between them. Listening sends no MIDI.
4. Choose **Apply thinning** to make one edit. Close MIDI to use **Undo** or **Redo**. **Cancel** or closing MIDI before applying leaves the lane unchanged.

For example, draw a small change followed by a jump. In this seven-point passage a limit of 1 leaves three messages.

| Tick | 0 | 24 | 48 | 72 | 96 | 120 | 144 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original CC value | 0 | 0 | 1 | 2 | 1 | 0 | 100 |
| Messages kept | 0 | — | 1 | — | — | — | 100 |
| Value held after thinning | 0 | 0 | 1 | 1 | 1 | 1 | 100 |

Studio compares the held controller value at every original message. Between messages both values remain constant. The first and last points in view always keep their times and values. Points outside that view, including a point at the start of the next bar or beyond playback, are untouched. Of all valid subsets Studio keeps the fewest points. Ties favor smaller absolute errors over longer spans of ticks.

Use this on continuous controls. Even a small change can cross a switch threshold, and some devices react to every repeated message. The limit describes the stored CC values. Instrument response and export rounding can differ.

## Compare two takes before saving

1. Stop playback and select a Studio channel and controller. To record from a knob, apply a Live MIDI keyboard input accepting the mapped channel first. Use internal timing. You can also work entirely with the graph.
2. Choose **Compare takes**. Both A and B start as private copies of the whole selected lane. B is selected for your first variation. On an unused lane both start empty. Draw or edit points using the usual graph and controls. The selected take appears in mint and the other as a dashed line. Matching points can overlap exactly.
3. Switch between **A** and **B**. The comparison counts timestamps unique to each take, changed values at the same tick and the earliest difference anywhere in the lane. A moved point appears as one tick only in A and another only in B. Set **View** to one bar or the whole arrangement to focus recording and listening.
4. For a live pass choose **Record A** or **Record B**, then move the matching controller. The first movement starts the pass at the left edge of the view and replaces the points in that window. Further values follow the song's tempo changes. A point at the right edge belongs to the next window. Recording ends at the edge or on **Stop**. Stopping early leaves the new partial pass in that window. Stopping before the first value leaves the take unchanged. To preserve an existing variation, switch to the other take first.
5. Choose **Listen to A** or **Listen to B** to hear the selected view as a reference tone. The latest preceding value carries into the bar. Switching sides requires stopping first. Neither recording nor listening starts transport or sends the take. The selected incoming CC belongs to this comparison while open. Other live input retains its usual assignments.
6. Choose **Keep A** or **Keep B** to replace the entire original lane. This includes points beyond the active arrangement. The selected copy must contain at least one point and fit the project's limits. Keeping a different lane creates one undo step. Close MIDI to use **Undo**. **Discard both** and closing MIDI without keeping leave the original lane as it was.

The two working copies exist only in this open MIDI dialog. They stay out of project files, MIDI exports, draft storage and checkpoints. If you want two reusable versions, save one project file after each separate edit.

## Merge a range of two takes

Suppose A has the filter sweep you want, except on the second beat of a 4/4 bar. To keep B's movement there, select **B** in **Compare takes**, then choose **Merge a range**. Stop any recording or audition first.

1. Set **Outside the range** to **Take A**. Choose **Original lane** instead to keep the project's pre-comparison points everywhere else, including points beyond the current arrangement.
2. For the first bar, enter **From tick** 96 and **Until tick** 192. B wins at tick 96. A keeps its point at 192. All A points in between are replaced by B's passage, including stretches where B holds a value. The fields accept up to three decimal places. **Use view** or changing **View** resets both edges to the visible window.
3. Check the mint result against the dashed outside lane. The shaded range shows where B takes over. The counts compare the whole result to the outside lane. They include points added at either edge, points removed and values replaced at the same tick. **Listen to merge** plays a local reference tone with up to 96 ticks of context on each side. It follows tempo changes and sends no MIDI.
4. Choose **Back to takes** to adjust either working copy, or **Keep merged lane** to commit the entire result in one edit. Close MIDI to use **Undo**. Keeping is disabled when the result already matches the project. Closing MIDI without keeping discards both takes and the preview.

Controllers hold their last value between messages. If B is already holding a different value at the start, Studio adds it there, even when the value is zero. If B has no earlier value, the first B point in the range takes effect when it arrives. A range with no B value before its end cannot be merged.

At the end, Studio restores the value A would have reached if needed. An existing point exactly at the end takes precedence. No extra point is added at the end of the arrangement. If A had no value to restore, the preview warns that B's last value may remain in effect until another message arrives.

## Map and audition one lane

1. Stop playback and disarm recording and sending. Open **MIDI → Automation**, choose a saved lane and expand **Map & audition**. Try channel 1, CC 74 from the [controller study](../docs/Controller-study.mid).
2. Pick **volca keys** and choose **44 · Cutoff** under **Preview CC**. The preview compares the source CC on both instruments and shows the actual destination channel from the applied route. Switching instruments checks the original CC again. Unassigned numbers need an explicit destination.
3. Enter **From tick** and **Until tick** or choose **Use view** to copy the displayed bar or whole song. For the first beat enter 0 and 96. Studio includes tick 0 and excludes tick 96. If the range starts between points, it plays the previous held value once. A range starting before the first point stays silent until that point. Times follow the song's tempo changes, down to a thousandth of a tick.
4. Choose **Listen locally** for a quiet reference tone. The pitch rises with the controller value from 110 to 880 Hz. This lets you check the timing and shape without connecting a port. The tone follows the master level and does not model the receiving synth.
5. For a hardware pass, use **Live MIDI** to apply the primary **Studio channels** output with **Send sequencer and live pad notes** and **Include Studio automation CCs** enabled. Choose internal timing, check the receive channel and enable **MIDI RX ShortMessage** on the instrument. Check mute and solo. Keep the receiving instrument out of the input path.
6. Return to **Automation**, verify the instrument, CC, channel and port, then choose **Arm MIDI range**. Arming sends nothing. Play a note on the receiving synth and choose **Send range once**. Studio sends only this CC on the selected channel. It emits no notes, clocks or transport messages during the range.

**Stop range**, closing the panel, leaving the tab, disconnecting or changing the route cancels the audition. A pass disarms at its end. The receiver can retain the last value it heard. Queueing extends up to 50 ms ahead. If the interface stalls, Studio skips overdue intermediate messages and resumes with the held value. Very dense curves can exceed the receiver's capacity.

The preview uses the original 0–127 values. It leaves the project, undo history, routing, normal **Send all lanes** playback and MIDI exports unchanged. To keep a hardware assignment, draw or record the lane on the actual CC number, or remap it in the DAW before importing.

### Reuse a named preview preset

Open **Map & audition → Preview presets**. Choose a source channel and controller, an instrument and a valid preview CC. Enter a name and choose **Save preset**. For example, save Studio channel 1, CC 74 and volca keys CC 44 as “Keys sweep”.

Choose a saved entry to inspect it, then **Recall** to select the source lane and preview destination in the current song. An empty lane stays empty. Check the current range and routed channel. Listen locally or explicitly arm a one-time output. The preset leaves the stored song, exported CCs and applied MIDI route alone.

The current browser or desktop profile can hold up to 32 distinct names of 1–40 characters. Confirm before replacing a name or deleting an entry. **Export presets** downloads the whole local collection. **Import presets** adds new names from a Studio preview JSON file up to 32 KiB, skips matching names and rejects a batch that would exceed the limit. Import never recalls a mapping automatically.

The file contains names, Studio channels, source CCs, instrument profiles and chart destinations. It omits physical channel assignments, port identifiers, playback ranges, music and arm states. Check your names before sharing. Presets and Live MIDI knob maps use separate storage.

### Check the same number on both synths

| CC | [volca bass chart 1.01](https://www.korg.com/us/support/download/manual/0/140/1960/) | [volca keys chart 1.02](https://www.korg.com/us/support/download/manual/0/138/1971/) |
| --- | --- | --- |
| 5 | Slide time | Portamento |
| 11 | Expression | Expression |
| 40 | Octave | Voice |
| 44 | Oscillator 2 pitch | Filter cutoff |
| 48 | Filter envelope depth | LFO filter depth |
| 49 | Gate time | Envelope attack |
| 74 | Unassigned | Unassigned |

Studio offers all 12 Bass and 16 Keys chart destinations. Bass has no direct cutoff CC. CC 48 adjusts how strongly the envelope moves its filter. KORG lists slide time and gate time on Bass and expression on both models as MIDI-only controls. Check the receiving model before sending, especially shared numbers such as 44. These mappings come from KORG's charts. Physical response and timing remain untested.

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

Run `node --test workstation/test_take_merge.cjs` for merge boundaries, held values, conflicts, hidden points and project limits. Run `node workstation/test_take_merge_ui.cjs studio.html` for a muted browser check covering preview, cancel, undo, redo, four screen widths and silence on a simulated MIDI output. The browser test also accepts the deployed HTTPS URL.

Run `node --test workstation/test_presets.cjs workstation/test_takes.cjs` for preset validation, conflicts, isolated takes, point budgets, tempo changes and window boundaries. Run `node workstation/test_presets_ui.cjs studio.html` for export and recall across reload, local comparison, simulated MIDI capture, cancellation, disconnection and undo. Substitute the deployed HTTPS address for the local file to verify Pages.

Run `node --test workstation/test_thin.cjs` for exhaustive small-curve comparisons, the full project point budget, exact endpoints and Project MIDI recall. Use `node workstation/test_thin_ui.cjs studio.html` to check local previews, one-step undo, cancellation, changed destinations and a silent synthetic MIDI output.

Run `node --test workstation/test_automation.cjs` for validation, tempo and loop conversion, routing, queue management, project recall and an independent MIDI event check. Run `node workstation/test_automation_ui.cjs studio.html` with Playwright and Chromium for mobile editing and simulated input and output. These tests exercise scheduled timestamps and software behavior. Physical MIDI latency and device-specific CC handling still need a hardware test.

Run `node --test workstation/test_daw_automation.cjs` to check CC-only files, independent source tracks, remapping, duplicate events, conflict handling, project limits and exact project recall. Run `node workstation/test_daw_automation_ui.cjs studio.html` to exercise the review panel, cancellation, undo and redo at desktop and phone sizes.

Run `node --test workstation/test_audition.cjs` for chart validation, tick boundaries, tempo changes, remapping, queue cancellation and stale routes. Run `node workstation/test_audition_ui.cjs studio.html` for local listening, explicit arming, one-shot sending and disconnection checks in a muted browser with simulated MIDI. You can substitute the deployed Studio HTTPS URL for the local file.
