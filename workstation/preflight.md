# Check a song or a whole set before connecting

Use **MIDI → Check song** to preview the current arrangement. **Check set** reads every snapshot in the open [set list](setlist.md), in performance order, even when a search hides some songs. An edit to the active project leaves existing set snapshots unchanged.

Stop playback and recording first. The check works before granting MIDI access. It does not open ports, send messages, start audio or change the active route.

## Try a split arrangement

1. In an empty set list choose **Try Evening set**. Close the set list and open **MIDI**.
2. In **Output**, choose **Volca FM2**, **Keys Chords** and channel 4. Enable **Send sequencer and live pad notes**.
3. Choose **+ Add output** and use **Volca Sample2 · single** on channel 10. Add another output for **External instrument** with the Monotribe B synth on channel 16. Enable **Notes** for both. Keep the clock internal.
4. Choose **Check set**. Before selecting ports, expect missing-port warnings. The estimates still show which parts would play. With no transposition, the three songs contain 23 bars and project 549 note attacks across those routes.

| Position | Bars | FM2 | Sample2 | Monotribe B | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 · Night Transit | 8 | 95 | 75 | 0 | 170 |
| 2 · Cloud Atlas | 3 | 33 | 18 | 9 | 60 |
| 3 · Velvet Drive | 12 | 142 | 151 | 26 | 319 |

To use hardware, [enable Web MIDI](live.md) and select each destination. Confirm the [receiving mode and channel](devices.md) on the instruments. Check again after changing ports or settings, then choose **Apply routing** when ready. Avoid sending output back to the input.

## Read the results

- **Notes** count individual attacks across proposed outputs, including any missing destinations. A chord contributes one attack per pitch. Doubling a part to two receivers counts both copies.
- **Out of range** counts individual pitches lost after transposition. Lower the transpose amount or choose another source.
- **Filtered parts** had attacks but no proposed note route. **Muted parts** had a route but were silenced by mute or solo. Each part counts once per song in those totals. The local audio fader alone does not mute MIDI.
- **Channel conflicts** identify two rows using overlapping channels on one port. Each profile reserves all its channels, even when the arrangement uses only a few. Move a row to another channel or port. The same channel on two independent ports is fine. Separate unassigned ports remain unresolved until selected.
- **Clock conflicts** identify two clock senders on one port. **Transport** controls clock for the first output. Additional rows have separate **Clock** switches. Clock can travel independently of notes. **Follow input clock** receives an external clock and cannot forward it.

Each song starts at its first downbeat and runs once. The check follows meter changes, repeated scenes, independent lane lengths, linked Monotribe turns, ties, rolls and conditional hits. When chaining is off it checks one bar of the selected scene. The shorter [16-step preview](devices.md#check-a-route-silently) remains available for an individual profile.

Live pads, overdubs, later loops and manual scene changes can change these counts. The check cannot detect miswired cables, merged physical buses, incorrect receiver settings or the actual [latency](latency.md) of an instrument. If a selected port drops, Studio disarms the routes and attempts to release notes on the remaining outputs. Check each receiver for held notes before reconnecting.

The [song tests](test_preflight.cjs) and [multi-output tests](test_multi.cjs) use synthetic ports. Run both from the repository root with `node --test workstation/test_preflight.cjs workstation/test_multi.cjs`.
