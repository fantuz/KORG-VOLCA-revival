# Play an external instrument from Studio

Use **+ Add output** for a second profile. [Check the complete arrangement](preflight.md) before applying the proposed routes.

A live output profile selects which Studio notes reach one MIDI destination. The same project can play a different instrument at each rehearsal. Profiles leave the saved music, software sounds and [MIDI file assignments](midi.md) unchanged. The instrument makes its own sound. Studio’s WAVs and live takes contain the local mix only.

## Try a Keys phrase on a Volca FM

1. Connect the MIDI interface output to the instrument input. Check its receive channel and MIDI short-message setting. Keep the instrument’s audio level low for the first note.
2. Stop Studio playback and recording. Open **MIDI**, enable Web MIDI and choose the interface under **Output**. Leave the input off and the clock internal for this first check.
3. Enable note output, select the appropriate FM model and use **Keys Chords** as the source. Match the receive channel. Start with zero transpose.
4. Apply routing, then play *Night Transit*. Only the Keys part reaches that destination. Try a Bass VCO instead for a single-note line.
5. Stop before changing the route. Use **Panic** to release tracked notes if necessary. Disconnect in Studio before unplugging the interface. If a cable has already come out, check held notes on the receiver.

## Rehearse five Volcas without connecting them

Open [Evening set](https://fantuz.github.io/KORG-VOLCA-revival/#evening) or choose **Try Evening set** in an empty set list. Close the set list and open **MIDI**. Enable note output and choose **Volca Bass**. Use **+ Add output** four times. Set the parts and channels as shown below. Leave each port off, use zero transpose and keep the clock internal.

Choose **Check set**. With the unedited example, expect a missing-port warning for each destination and **787 planned attacks** over 23 bars. No messages leave Studio.

| Send to | Studio part | Channel | Night Transit | Cloud Atlas | Velvet Drive |
| --- | --- | ---: | ---: | ---: | ---: |
| Volca Bass | Bass VCO 1 | 1 | 64 | 22 | 96 |
| Volca Keys | Keys Chords | 2 | 95 | 33 | 142 |
| Volca Beats | All ten Beats lanes | 3 | 75 | 18 | 151 |
| Volca Kick | Kick Bass drum | 4 | 0 | 0 | 63 |
| Volca FM · original | Bass VCO 2 | 5 | 28 | 0 | 0 |

The zero counts are intentional. In this set the Kick line enters in *Velvet Drive*, and the second Bass line only plays in *Night Transit*. To double the chords throughout the set, change the FM source to **Keys Chords**. To try NuBass, change the first destination to **Volca NuBass** and keep **Bass VCO 1**. Check the counts again before applying any route.

Channel numbers are examples. Match the receiver settings. A shared interface port can serve several destinations on distinct channels when the MIDI signal reaches each device. Reserve only one outgoing clock per port. See [how to check the proposed routes](preflight.md).

## Check a route silently

The preview calculates the first 16 steps from the start of the selected scene. It needs no MIDI permission, sends no messages and plays no sound. Read the note count, active output channels and MIDI pitch range. For example, transposing a chord past note 127 can exclude its top note while the lower notes still play.

- **Filtered parts** had attacks outside the selected profile. **Muted parts** were eligible but silenced by mute or solo.
- **Out of range** counts individual attacks that would fall outside MIDI 0–127. Reduce transpose to keep those pitches.
- Chords contribute one attack per pitch. Ties, stutters, rolls, short loops, hit conditions and the two linked Monotribe turns affect the count.

This is a snapshot. A bar can be shorter or longer than 16 steps. It excludes later passes, arrangement changes, live input and overdubs. It cannot check the connected instrument, its receive settings or the sound it will produce.

## Output maps

The model links open KORG’s MIDI implementation documents. These are live note mappings. Physical timing, voice limits and behavior with modified firmware or connectors remain unverified.

| Destination | Studio source | Where the notes go | Dynamics |
| --- | --- | --- | --- |
| External instrument | One of the 23 parts | Chosen channel, with each drum lane using its Studio MIDI note | Source or fixed |
| [Volca Bass](https://www.korg.com/us/support/download/manual/0/140/1960/) | One melodic line, initially Bass VCO 1 | Chosen channel shared by the hardware oscillators | Source or fixed |
| [Volca Keys](https://www.korg.com/us/support/download/manual/0/138/1971/) | One pitched part, initially Keys Chords | Chosen channel, including each chord tone | Source or fixed |
| [Volca Beats](https://www.korg.com/us/support/download/manual/0/141/2738/) | All ten Beats lanes | Notes 36, 38, 43, 50, 42, 46, 39, 75, 67 and 49 in lane order on one chosen channel | Source or fixed |
| [Volca Kick](https://www.korg.com/us/support/download/manual/0/726/3305/) | One melodic line, initially Kick Bass drum | Chosen channel, with pitch from each note | Source or fixed |
| [Volca NuBass](https://www.korg.com/us/support/download/manual/0/820/5700/) | One melodic line, initially Bass VCO 1 | Chosen channel | Source or fixed |
| [Volca FM](https://www.korg.com/us/support/download/manual/0/558/2974/) | One pitched part | Chosen channel | Use the original instrument’s velocity control |
| [Volca FM2](https://www.korg.com/us/support/download/manual/0/892/4865/) | One pitched part | Chosen channel | Source or fixed |
| [Volca Sample](https://www.korg.com/us/support/download/manual/0/370/2004/) | All ten Beats lanes | Note 48 on channels 1–10 | Adjust levels on the receiver |
| [Volca Sample2 · multi](https://www.korg.com/us/support/download/manual/0/867/4821/) | All ten Beats lanes | Note 48 on channels 1–10 | Adjust levels on the receiver |
| [Volca Sample2 · single](https://www.korg.com/us/support/download/manual/0/867/4820/) | All ten Beats lanes | Notes 48–57 on one chosen channel | Source or fixed |
| [Volca Drum · split](https://www.korg.com/us/support/download/manual/0/809/4259/) | First six Beats lanes | Note 48 on channels 1–6 | Source or fixed |
| [Volca Drum · single](https://www.korg.com/us/support/download/manual/0/809/4260/) (experimental) | First six Beats lanes | Notes 60, 62, 64, 65, 67 and 69 on one chosen channel | Source or fixed |

**Pitched parts** include the three Bass VCOs, Keys, both Monotribe synths and Volca Kick. **One melodic line** excludes the Keys chord lane to avoid sending simultaneous chord tones to Bass, NuBass or Kick. Selecting VCO 1, 2 or 3 chooses the Studio sequence. The Bass hardware receives a single note stream. For [three-voice Keys](https://www.korg.com/us/products/dj/volca_keys/) try POLY on the instrument. Studio counts attacks even when sustained notes overlap and the receiver may have to reuse voices.

**Transpose and velocity** apply to outgoing notes. Transpose moves a pitched line up or down by at most 24 semitones. Studio drops pitches outside MIDI 0–127. When fixed velocity is available, zero preserves the performance and 1–127 replaces each attack velocity. The receiver determines how, or whether, that value changes its sound.

**Beats lanes** follow the editor order. Kick, snare, low tom, high tom, closed hat and open hat drive parts 1–6. The Sample profiles also send clap, claves, agogo and crash to parts 7–10. These are Studio’s lane choices. The receiving kit or sample assignments determine what each part actually sounds like. Select the matching channel mode on the receiver and reserve the relevant channels on any shared MIDI bus.

**Drum single is experimental.** KORG documents single-channel mode and a [note-handling fix in version 1.14](https://www.korg.com/us/news/2019/0910/). Its chart omits a per-part trigger map. Studio uses the six note numbers reported in the [Arturia forum](https://legacy-forum.arturia.com/index.php?topic=101204.0) and [Volca community](https://www.reddit.com/r/volcas/comments/l6p6g1/). Confirm each lane in isolation before a set. If the assignment differs, choose split mode on the Drum and in Studio, then reserve channels 1–6.

The profiles send notes without Studio’s automation controllers. The clock choice is independent. Keep the full Studio channel map for routing a complete arrangement to a compatible multichannel host. For a software-only comparison use the [local loopback](loopback.md) or run `node --test workstation/test_devices.cjs` from the repository root. Neither test requires MIDI hardware.
