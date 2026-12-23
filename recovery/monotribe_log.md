# What a Monotribe MIDI log can preserve

Analyze a previously saved log for each unit separately. The two retrofits are unidentified. Keep a private note of which unit and which side of the connection the logger called IN and OUT. Those labels alone cannot establish the sender. The tool has no MIDI ports, capture or replay function.

```sh
python -m recovery.monotribe_log demo
python -m recovery.monotribe_log inspect private/tribe-a.csv
python -m recovery.monotribe_log inspect private/tribe-b.csv
python -m unittest recovery.test_monotribe_log recovery.test_midilog
```

Use the [existing byte log format](midilog.py). The first line is `us,port,byte`, then one byte per line such as `4500,OUT,99`. Timestamps are nondecreasing integer microseconds. Directions are IN or OUT, and bytes are two hexadecimal digits. The shared reader rejects SysEx, incomplete messages, invalid framing and logs over 100,000 bytes of MIDI. It checks the entire file before the tool prints JSON. Keep private logs and reports outside the repository.

## Read the evidence

* The invented demo shows an IN clock interval of 120 ms against a 20 ms median. On OUT channel 10, note 40 has a matching release, while 38 has one unpaired attack.
* Each direction tracks channels 1–16 independently. Note numbers are decimal. A zero-velocity Note On counts as a release. Repeated attacks increment the open count. An early release remains `unmatched_off` even if a later attack arrives. `held_at_end` counts attacks without individual releases. A clip boundary, drum triggers, channel-wide silencing or a reset can explain an imbalance. It cannot establish a stuck voice.
* Each CC retains its own count and observed minimum and maximum. Pitch bend is a raw 14-bit range with center 8192, or `null` if unseen. The report makes no assumption about the bend range in semitones.
* Realtime counts and the last transport command belong to the port. Clock intervals never cross Start, Continue, Stop or Reset. The report counts intervals longer than three times the median only when it has at least three intervals and a positive median. This heuristic can flag tempo changes or logging pauses as well as interruptions. It cannot detect a final missing clock without a later clock. Silence on one port does not establish a missing hardware feature.

## Why preserve both numbers

The [MIDITRIBE I/O manual, printed pages 13–14](https://amazingmachines.com.br/manuals/MIDITRIBE%20IO%20Manual%2020120218.pdf#page=18) describes CC 7 for ribbon output. The [manufacturer's product page](https://amazingmachines.com.br/products_miditribe.html) describes CC 11. Both describe reception of either controller for VCA level under OS 2.0. Preserve the observed direction and number instead of treating these as interchangeable.

[Sonic State's independent review](https://sonicstate.com/news/2012/02/21/review-amazing-machines-miditribe-io/) reports channel 10 drum notes 36, 40 and 42 for that kit. The [simulator's Studio routing](../monotribe/ports.js) uses 38 for snare and separate drum channels. Check both pitches before interpreting an absent snare. Neither mapping identifies the retrofits on these two units.

[Fabrizio Poce's MTribe guide, pages 5 and 13](https://www.fabriziopoce.com/MTribe.pdf#page=5) distinguishes MIDI-addressable envelope and LFO settings from physical filter, waveform and noise controls recorded as preset reminders. Preserve any existing panel photos, setting notes, ribbon range and reference audio separately. Controller numbers alone cannot recover the sound, a Flux gesture, the complete pattern, calibration or firmware. Hardware restore remains unverified.
