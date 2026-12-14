# Timing a performance

Open **MIDI** with the transport stopped. Choose **Live** to hear edits closer to the next step, or **Balanced** to give the scheduler more room when the computer is busy. Timing works with software instruments alone. No MIDI permission is required. The choice applies to this session and leaves the project and file exports unchanged.

| Internal transport | Balanced (default) | Live |
| --- | ---: | ---: |
| Minimum age of a new audio clock before Play or Record | 400 ms | 60 ms |
| Lead before the scheduled downbeat | 35 ms | 12 ms |
| Normal scheduling window | 75 ms | 36 ms |
| Requested scheduler wake interval | 20 ms | 8 ms |

The warm-up runs only while a new audio clock is younger than the threshold. It stays outside the take. A warm context can skip it. Both profiles request interactive Web Audio. Monitoring an incoming note or tapping a pad does not wait for a transport window. Following an external MIDI clock uses incoming pulses instead of the internal timer. The profile cannot change your interface buffer size or instrument response.

## Read the timing display

| Reading | Interpretation |
| --- | --- |
| Lookahead | How far ahead Studio prepares steps. After a late step Live temporarily increases this to 75 ms. After 32 on-time steps the window shrinks again. |
| Browser base and output estimate | Values the browser exposes for [audio processing](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/baseLatency) and [output](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency). A missing estimate shows as **n/a**. |
| Late steps | The internal scheduler reached a step after its audio deadline. The worst delay is the largest miss since reset. Delays above 60 ms cause a fresh start from the next unscheduled step to avoid a burst of catch-up notes. |
| MIDI note to handler p95 | The 95th percentile of the latest 128 valid delays between a Note On [event timestamp](https://developer.mozilla.org/en-US/docs/Web/API/Event/timeStamp) and its handling in Studio. Browser time precision can limit this reading. |

Run the same pattern twice with the tab active. Reset the statistics between passes, then compare late steps and event delivery. If misses recur in Live, return to Balanced. A [software loopback](loopback.md) can help test message handling. To measure actual key-to-sound delay, the input event and audio output would need an independent common time reference. These browser readings cannot establish it.

For outgoing notes, Studio shares one [Web MIDI timestamp](https://developer.mozilla.org/en-US/docs/Web/API/MIDIOutput/send) across the downbeat, its first clock pulse and simultaneous attacks. Offsets, gates and later pulses still follow the tempo map. Small clock differences are corrected gradually. A fresh start or major stall establishes a new reference.

## Reproduce the software comparison

From a checkout with Playwright and Edge available, run the [timing probe](test_timing.cjs). These commands exercise the same six-note Bass phrase without a silent lead-in bar. They record only Studio’s internal mix bus and do not request device access.

```console
node workstation/test_timing.cjs workstation/index.html --map --cold
node workstation/test_timing.cjs workstation/index.html --map --cold --live
```

In three muted Windows Edge 159.0.4402.55 runs per mode, all six attacks appeared once per take. Each run compared the 7/8 phrase against its offline render with tempo changes at ticks 12 and 132.

| Measurement across three runs | Balanced | Live |
| --- | ---: | ---: |
| Median attack offset in each take | 34.994–35.001 ms | 11.991 ms |
| Largest timing difference after subtracting that take’s median | 0.276 ms | 0.245 ms |
| Largest absolute difference in attack-window RMS level | 0.112 dB | 1.293 dB |

The smaller Live offset reflects the shorter scheduled lead. Level differences were larger in these Live runs. Keep the actual take for repeatable audio. This small software comparison excludes the initial clock warm-up, MIDI devices, audio drivers and speaker travel.
