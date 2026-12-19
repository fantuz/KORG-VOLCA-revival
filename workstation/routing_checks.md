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

## Export routing changes

Run **Check song** or **Check set**, then choose **Routing plan → Use as reference**. Change one cable or clock setting and repeat the check. **Save changes** becomes available when the checked proposal differs from the reference. Changing a setting or clearing the reference disables it until there is a new comparison.

The report includes the following items.

- Global controller and clock-follow settings before and after.
- Only the numbered outputs whose settings changed. A missing side indicates an added or removed row. Groups show shared destinations by number. Instrument profiles use the built-in template codes.
- Totals for both forecasts across the same music, including conflicts, dropped notes and possible held controller values.

The report omits port names, hardware identifiers, permissions, titles, individual notes and controller events. It can reveal your planned layout and summary counts. Review it before sharing. The `studio-routing-changes/1` JSON file is for reading. To reuse a proposal in **Open plan**, choose **Save plan** instead. Neither file applies settings or opens a MIDI port.

## Save and compare a routing plan

Suppose you want to know whether moving Keys onto another cable would solve a channel conflict for tomorrow's set. You can test the proposal without granting MIDI access.

1. Check the original setup using **Check song** or **Check set**. Expand **Routing plan** and choose **Save plan** to download a separate JSON file. **Use as reference** keeps the checked settings in this tab for a quick comparison.
2. Change the proposed cable for Keys, then choose **Check set**. The comparison shows the reference above the proposal for each changed output. Moving one of two conflicting outputs to a separate cable should clear their collision without reducing the note count.
3. Open **Song forecasts**. Check the numbers of notes, out-of-range pitches, filtered and muted parts, eligible controller lanes, possible held values and active conflicts. Each pair of outputs sharing a reserved channel or clock counts as one conflict in the overall total. A song counts that pair as active only if both use a common channel or both send clock.
4. For another rehearsal, open your next set and choose **Set lists → Check routing → Routing plan → Open plan**. If a check is already current, Studio compares immediately. After any change to the proposal, run the check again. **Reference outputs** lists every saved row for manual setup. **Clear reference** or reloading the tab forgets the reference.

Both plans run against the **same current music**, including the same set order and mute choices. This isolates routing differences. To compare the songs themselves, use [two backups](../recovery/archive_compare.md). Saving always exports the most recently checked **proposal**, including any unresolved conflicts. Opening a plan never applies it or arms a send.

| Saved in a plan | Left out |
| --- | --- |
| Output order, active profile and source settings, Studio channel map when used, note and clock choices, Follow input clock and Studio CC switches | MIDI input settings other than clock following, live connections, controller assignments, arming and permissions |
| Offline cable numbers and anonymous port groups, numbered as ports first appear | Port names, identifiers, availability and hardware identity |
| Fixed velocity and transpose when enabled | Songs, titles, pitches, notes, recorded CC values and samples |

For example, two outputs using one selected interface appear as **Port group 1** on both rows. Replacing that interface with a different shared port leaves the plan equivalent. Confirm the physical ports independently. A rehearsal cable and a port group are distinct even when their numbers match.

Studio accepts up to 64 outputs in a plan and a 64 KiB UTF-8 file. Invalid JSON, repeated keys, unknown fields and incompatible settings leave the existing reference intact. See [plan tests](test_route_plan.cjs) and [browser checks](test_route_plan_ui.cjs).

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
