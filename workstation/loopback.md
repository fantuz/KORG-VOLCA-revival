# MIDI loopback

Use **MIDI → Test MIDI loopback** while stopped. A loopback test compares a known outgoing sequence with its return. It leaves the song, live routing, draft and project MIDI unchanged. Test messages never go to the monitor, sequencer, recorder or another output.

## Start without ports

**Run local test** sends 16 pairs of Note On and Note Off through a private browser message channel. It exercises the [live note generator](ports.js), scheduling and [comparison code](loopback.js). There is no permission request, external sound or device traffic. A busy tab, power management, timer rounding and background throttling can change the timing. Keep the tab visible.

In Studio 1.2, the local receive window starts after the last message is actually posted. The timing report still uses the original scheduled times. A stalled host can deliver all 32 messages in order while showing high delay and substantial gate error. Check both completeness and timing. The selected cable continues to use its original scheduled deadline. See [#43](https://github.com/fantuz/KORG-VOLCA-revival/issues/43).

## Test an isolated virtual cable

This option **sends real MIDI messages**. Use a dedicated, empty software loop with no hardware, DAW monitoring, MIDI Thru or other clients. Skip this step unless both endpoints are known. Studio cannot tell a software port from an instrument.

1. Stop playback and recording. Choose **Enable Web MIDI**, then **Disconnect** if any routes are active.
2. Choose the virtual cable's Input and Output in the routing panel. Leave **Apply routing** alone.
3. Expand **Test MIDI loopback** and choose **Selected virtual cable**. Pick the channel, check the endpoints again and confirm isolation.
4. Choose **Test selected cable**. Keep Studio in front. **Cancel** stops the test and attempts to clear pending messages and release its pitches. If a cable disappears check the receiver before reconnecting.
5. Use **Save report** for an aggregate JSON summary. It omits the port names, identifiers, song, timestamps and unrelated message contents.

The cable test sends notes 48–63 with velocities 30–45, 80 ms apart, and gates of 32, 40 or 48 ms. It sends no clock, transport, controller, program or SysEx messages. Each pitch occurs once so missing notes cannot be confused with late repeats. A zero-velocity Note On counts as a release. An unreturned message, a duplicate, another message or a change of order prevents a clean result. Heavy unrelated traffic stops the measurement.

## Read the numbers

- **Delay** is the time of return minus the scheduled send time in milliseconds, measured using the [Web MIDI time base](https://www.w3.org/TR/webmidi/). It includes host scheduling and input delivery. A small negative value can reflect timer precision. The local test uses browser timer callbacks.
- **Median** describes the middle result. **p95** is the nearest-rank 95th percentile. **Jitter** is the population standard deviation of the returned delays. **First to last delta** subtracts the first matched delay from the final one in sequence order.
- **Gate error** subtracts expected duration from observed duration for complete note pairs. Positive values mean the returned note lasted longer. Missing measurements are null.

There is no automatic pass threshold for timing. Repeat under comparable load. A complete return alone says nothing about analog sound, physical MIDI OUT modifications, the internal sequencer or firmware recovery.

## Verified example

The [Ubuntu test run](https://github.com/fantuz/KORG-VOLCA-revival/actions/runs/49159434522) used JACK 1.9.21, a 48 kHz dummy server and 512-frame periods. All 141 messages returned unchanged in order. The 32 note messages had zero mean scheduling offset and zero mean gate error in the graph. Browser checks used an actual local MessageChannel and simulated Web MIDI ports. No physical interface or user driver was measured.

## Reproduce the system test

Run `node workstation/test_loopback.cjs` for the local path and simulated failures. The [Linux workflow](../.github/workflows/interchange.yml) also runs `python3 -m workstation.jackcheck` on a disposable host with JACK 2 and python3-jack-client. It starts its own uniquely named dummy server. Three private clients form a one-way graph from sender through relay to receiver. There are no connections to a default audio server, external ports or instruments.

The [wire sequence](wire.cjs) adds Start, 24 clocks per quarter, tone controllers, Stop, Song Position Pointer and Continue. The comparison checks all 141 messages in order and measures the 32 note messages using [JACK sample positions](https://jackclient-python.readthedocs.io/en/0.5.3/api.html). JACK can carry all three clients in the same process cycle. A zero-frame difference in this graph establishes sample offset preservation. It does not measure wall-clock or hardware latency.
