# Rehearse MIDI routes across a set

Use **Set lists → Check routing** to open MIDI and scan every saved song in performance order, including songs hidden by a search. Use **Check set** after changing a route, or **Check song** for the current draft. An edit to the draft leaves the set snapshots unchanged.

Stop playback and recording first. Checks need no MIDI permission. They never open a port, arm a lane, apply settings, send messages or load a song into the editor.

## Try a shared cable without an interface

1. Choose **Try Evening set** in an empty set list, then **Check routing**. If the outputs are off, expand a song to see the parts without a destination.
2. On Output 1 choose **Volca Bass**, select its first oscillator, use channel 1 and enable **Send sequencer and live pad notes**. Choose **+ Add output**, select **Volca Keys** and leave its channel at 1.
3. Expand **Rehearse shared cables offline**. Choose **Cable 1** for both outputs and press **Check set**. The missing-port messages stay visible. A shared-channel warning shows which outputs would collide. Expand each song for the channel activity and part names.
4. Set Keys to channel 2 and check again. The channel warning clears. If two receivers really use independent paths, try separate cable numbers with the same channel.
5. To check clock, choose **Send clock to output 1** and enable **Clock** on the second output. With both on cable 1 the check flags duplicate clock even on a silent song. Keep one clock source per bus. When following an input clock, choose an input and disable every outgoing clock.

Cable numbers are temporary labels for unassigned outputs. They do not create virtual MIDI ports. A selected MIDI port takes precedence. Clearing the port restores that row’s offline choice. Studio keeps these choices out of project files and live routing.

## Read a song

| Finding | What to check |
| --- | --- |
| Active overlap | Both routes would use the same channel over this song, including eligible CCs. They may play at different times. Separate the channels or buses. |
| Reserved on both | The profiles reserve the same channel even though at least one route is silent there. Live routing still rejects this overlap. |
| No notes on Out | The output accepts notes but receives no attacks in this pass. Check mute, solo, profile, source part and transposition. Clock and CCs may still run. |
| No matching output | None of the proposed note profiles carries that part. Intentional splits can leave local-only parts here. |
| Out of range | Transposition loses one or more pitches. A chord can also appear under Routed if some pitches still fit. |

Counts cover one pass from the first downbeat. An unavailable port still contributes its forecast. See the [counting rules](preflight.md) and [five-Volca example](devices.md).

## Rehearse controller handoffs

For Output 1 use the Studio channel map and enable both note output and **Include Studio automation CCs**. After **Check set**, expand the song to review generated mix CCs, saved lanes and remapped output channels. Instrument profiles and additional outputs carry notes and optional clock only.

- Mix CCs are candidates at note attacks. Repeated identical values can be suppressed.
- Each eligible saved lane assumes **Automation → Send all lanes** will be armed separately after loading that song. A lane takes precedence over the same mix CC from the start, even if its first point comes later. Without arming, the normal mix controls still apply.
- The check counts saved points within the song. It distinguishes points past the end, disabled CCs, a disabled note output, incompatible profiles and muted channels. An audible channel can send a lane without playing a note.
- A receiver can remember an earlier controller value. For example, if song 1 sends CC 1 and song 2 is silent on that channel, song 3 can still start with song 1’s modulation. The check flags that possibility until an eligible lane or generated mix CC would set a value by the first note. Add an initial point at tick zero if the next song needs a known value.

These are conditional forecasts. Studio cannot inspect receiver state, external cable merges, MIDI Thru or hardware timing. Manual controller moves, seeks, loops and different arming choices can change the outcome. Verify the receiver settings separately before using [live MIDI](live.md).

The [routing tests](test_routing_checks.cjs) compare controller predictions against synthetic MIDI output. The [browser test](test_routing_checks_ui.cjs) uses fake ports and a filtered set at a 360-pixel viewport.
