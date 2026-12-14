# Play an external instrument from Studio

Use **+ Add output** for a second profile. [Check the complete arrangement](preflight.md) before applying the proposed routes.

A live output profile selects which Studio notes reach one MIDI destination. The same project can play a different instrument at each rehearsal. Profiles leave the saved music, software sounds and [MIDI file assignments](midi.md) unchanged. The instrument makes its own sound. Studio’s WAVs and live takes contain the local mix only.

## Try a Keys phrase on a Volca FM

1. Connect the MIDI interface output to the instrument input. Check its receive channel and MIDI short-message setting. Keep the instrument’s audio level low for the first note.
2. Stop Studio playback and recording. Open **MIDI**, enable Web MIDI and choose the interface under **Output**. Leave the input off and the clock internal for this first check.
3. Enable note output, select the appropriate FM model and use **Keys Chords** as the source. Match the receive channel. Start with zero transpose.
4. Apply routing, then play *Night Transit*. Only the Keys part reaches that destination. Try a Bass VCO instead for a single-note line.
5. Stop before changing the route. Use **Panic** to release tracked notes if necessary. Disconnect in Studio before unplugging the interface. If a cable has already come out, check held notes on the receiver.

## Check a route silently

The preview calculates the first 16 steps from the start of the selected scene. It needs no MIDI permission, sends no messages and plays no sound. Read the note count, active output channels and MIDI pitch range. For example, transposing a chord past note 127 can exclude its top note while the lower notes still play.

- **Filtered parts** had attacks outside the selected profile. **Muted parts** were eligible but silenced by mute or solo.
- **Out of range** counts individual attacks that would fall outside MIDI 0–127. Reduce transpose to keep those pitches.
- Chords contribute one attack per pitch. Ties, stutters, rolls, short loops, hit conditions and the two linked Monotribe turns affect the count.

This is a snapshot. A bar can be shorter or longer than 16 steps. It excludes later passes, arrangement changes, live input and overdubs. It cannot check the connected instrument, its receive settings or the sound it will produce.

## Output maps

The model links open KORG’s MIDI implementation charts. These are software mappings based on published documentation. Physical timing, voice limits and behavior with modified firmware or connectors remain unverified.

| Destination | Studio source | Where the notes go | Dynamics |
| --- | --- | --- | --- |
| External instrument | One of the 23 parts | Chosen channel, with each drum lane using its Studio MIDI note | Source or fixed |
| [Volca FM](https://www.korg.com/us/support/download/manual/0/558/2974/) | One pitched part | Chosen channel | Use the original instrument’s velocity control |
| [Volca FM2](https://www.korg.com/us/support/download/manual/0/892/4865/) | One pitched part | Chosen channel | Source or fixed |
| [Volca Sample](https://www.korg.com/us/support/download/manual/0/370/2004/) | All ten Beats lanes | Note 48 on channels 1–10 | Adjust levels on the receiver |
| [Volca Sample2 · multi](https://www.korg.com/us/support/download/manual/0/867/4821/) | All ten Beats lanes | Note 48 on channels 1–10 | Adjust levels on the receiver |
| [Volca Sample2 · single](https://www.korg.com/us/support/download/manual/0/867/4820/) | All ten Beats lanes | Notes 48–57 on one chosen channel | Source or fixed |
| [Volca Drum · split](https://www.korg.com/us/support/download/manual/0/809/4259/) | First six Beats lanes | Note 48 on channels 1–6 | Source or fixed |

**Pitched parts** include the three Bass VCOs, Keys, both Monotribe synths and Volca Kick. Transpose moves the selected line up or down by at most 24 semitones. Studio drops pitches outside MIDI 0–127. On a velocity-sensitive profile, zero in the fixed-velocity setting preserves the performance and 1–127 replaces each attack velocity.

**Beats lanes** follow the editor order. Kick, snare, low tom, high tom, closed hat and open hat drive parts 1–6. The Sample profiles also send clap, claves, agogo and crash to parts 7–10. These are Studio’s lane choices. The receiving kit or sample assignments determine what each part actually sounds like. Select the matching channel mode on the receiver and reserve the relevant channels on any shared MIDI bus.

The profiles send notes without Studio’s automation controllers. The clock choice is independent. Keep the full Studio channel map for routing a complete arrangement to a compatible multichannel host. For a software-only comparison use the [local loopback](loopback.md) or run `node --test workstation/test_devices.cjs` from the repository root. Neither test requires MIDI hardware.
