# Play the two Monotribes live

**[Open the simulator](https://fantuz.github.io/KORG-VOLCA-revival/monotribe.html)** · [Studio exchange](studio.md) · [First recording](performance.md) · [Preserve a MIDI log](../recovery/monotribe_log.md)

## Try a twelve-second set

1. Save your current work. Choose **Live demo**, then **Play**. At 120 BPM, pattern 1 alternates the two units for four seconds. Pattern 2 plays them together for four seconds. The opening pattern returns for the last four seconds.
2. Listen to the kick and filter on Unit A. Stop and open **Analog sound · LFO & drums**. Switch its kit from Analog to Classic, then press Play to compare. Undo restores the previous kit.
3. Select Unit B in the first pattern. Press **Overdub**. The ribbon shows how long you have until B’s next turn. Play a short slide and lift. Playback continues. The next time that pattern plays, you hear your change.

The page runs offline as a [single HTML file](../docs/monotribe.html). To try a keyboard or a DAW, use the HTTPS page in desktop Chrome or Edge with [Web MIDI](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API). No port opens on page load or project import.

## Record or overdub

| Control | Starts | What is kept |
| --- | --- | --- |
| **Record** | First contact, with playback stopped and the internal clock selected | A replacement phrase, recorded at normal, half or quarter speed. Lifting leaves silence. |
| **Overdub** | Next complete eight-position turn for the selected unit in the selected pattern, at playback speed | Only ticks covered by the new notes change. Lifting restores the underlying phrase. An empty pass leaves the original unchanged. |

Use the ribbon, hold Space with the ribbon focused and move with the arrow keys, or play the selected unit’s MIDI synth channel. Only one pitch sounds per synth. A held gesture can glide. A new MIDI note makes a fresh attack. Overlapping keyboard notes use the latest key. Drum input is for monitoring.

**With internal playback stopped**, Overdub starts at the first eligible turn. While playing, it waits for the next eligible boundary in the order. If Link is active, A and B each get their own eight steps. A unit in solo mode cannot record the other unit. A pattern omitted from the active chain cannot receive an overdub.

**With external clock selected**, arm Overdub before sending Start or Continue, or press it while the clock is running. A partial turn after a Song Position Pointer waits for the next complete turn. Six MIDI clock pulses advance a step. Capture interpolates within the latest pulse interval, bounded to one pulse. Stop, clock loss, disconnect or Cancel discards the incomplete pass. Escape also stops playback. Use Undo after a completed pass.

The [merge routine](dub.js) takes a copy of the stored gesture, including a disabled take. If no gesture exists, it starts from the eight synth positions actually playing during that turn. It preserves rests and untouched notes, and restarts an interrupted gate when the old phrase returns. The result becomes a repeating eight-position Flux lane. The source pads, volumes, drums, other unit and other patterns remain editable. An eight-step take can repeat differently from the original five- or seven-pad phrase. Turn Flux off to hear the original. A successful pass is checked by the [virtual ribbon program](../firmware/ribbon.s) and the audio buffer is rebuilt. A large set can introduce a brief timing disturbance at that point.

## Connect a keyboard and a DAW

**MIDI sync** selects a clock source. **MIDI notes & clock out** has separate input and output permissions and selectors. Clock and note input can share a port. Use a separate destination for output. Turn off any DAW routing that would feed that output back into the input. The simulator blocks matching input/output names or IDs and has no MIDI thru.

| Part | A channel | B channel | Messages |
| --- | ---: | ---: | --- |
| Synth | 5 | 9 | Change either channel to 1–16 or Off independently for input and output. Note On, Note Off and pitch bend. |
| Kick | 6 | 11 | Note 36 |
| Snare | 7 | 12 | Note 38 |
| Hat | 8 | 13 | Note 42 |

- **Enable note input** and select your source. Match the keyboard channel to A or B. A wheel movement is interpreted as up to two semitones in either direction. While recording, these pitch changes enter the gesture to the nearest cent. Enable Drum input separately for the six Studio drum lanes.
- **Enable note output** and select a destination. Press Play or send external transport to transmit the sequencer. Live touches and incoming notes are monitored locally. Drum output is optional. Duplicate channel assignments silence the affected direction until corrected.
- **Panic** stops playback, releases monitored notes, cancels queued output, releases outstanding keys, centers used bend channels and requests All Notes Off on routed channels. Other music sharing those channels can also stop. Disconnecting a device requires selecting it again.
- Output uses timestamped events, short lookahead and the project’s synth volumes to scale attack velocity. The receiving instrument should use **±2 semitones**. Larger slides start a new key. Live output leaves the receiver’s bend range unchanged. The [MIDI file exporter](performance.md#arrange-and-export) uses ±48 semitones for longer continuous slides. [CC output and master clock](motion.md#choose-the-clock-direction) are separate switches. Clock output also sends transport. Live sends no SysEx or firmware.

These defaults match Studio lane assignments. They do not identify an installed hardware retrofit. Before comparing logs, check the [channel and controller evidence](../recovery/monotribe_log.md).

## Design a sound

Each unit in each pattern has its own LFO, resonance, saturation and kit. Select **Filter**, **Pitch** or **Both**. Set LFO depth above zero. Start at 8% on Pitch or 30% on Filter.

| Shape | Clock |
| --- | --- |
| Sample & hold | Each interval selects a new value from the saved seed. |
| Sine, Triangle, Sawtooth, Square | Each interval is one quarter of the waveform. Set 24 ticks for a full cycle in one quarter note. |

Switch to **Analog** to hear a swept kick, a snare with pitched and noise components, and a metallic hat. Drum tuning moves the kit within ±12 semitones. Drum decay scales tail lengths from 25% to 200%. Classic preserves the earlier sound. These are original software voices. KORG describes the [three analog rhythm parts and VCO/VCF modulation](https://www.korg.com/us/products/dj/monotribe/page_2.php) and publishes a [rhythm schematic](https://www.korg.com/download/global/monotribe_schematic/monotribe_sch.pdf). The simulator has no measured calibration against the physical circuits.

## Save the performance

Use **Save project** for the original gesture, all pads, tones and arrangement. Original panels and all three set versions still open. **Live demo** uses `monotribe-set/2` with `lfo`, `drumModel`, `drumTune` and `drumDecay`. The earlier defaults are hold, classic, zero semitones and 100% decay. [CC automation and individual drum settings](motion.md) use `monotribe-set/3`. Port IDs, routing options and the source Studio file stay out of the saved set.

Use **Chain audio** to preserve the rendered sound. Studio can [save exact Flux events](studio.md#keep-the-original-flux-take) while playing a simplified grid with its own voices. The [Studio conversion preview](studio.md) reports dropped hits, timing changes and rounded pitches. **Update a copy** keeps other instruments, automation and embedded samples from the currently imported file. Review it before sharing. Keep the source file separately.

[Verify the saved chain with Unicorn](performance.md#verify-a-set) and [compare both editable saves](../recovery/monotribe_performance.md). All hardware behavior, latency and physical recovery remain unverified. Tests use generated projects and simulated ports.
