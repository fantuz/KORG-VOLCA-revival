# Volca Bass · Offline verification

## Reproducing the build

Run from the project root. Tested with Python 3.12 on Windows x64. Supply a local, unmodified [KORG 1.02 updater](https://www.korg.com/us/support/download/software/0/140/4365/) after extracting the ZIP. The builder rejects other files, including the community 2.01 release.

```powershell
python -m venv .venv
$python = ".\.venv\Scripts\python.exe"
& $python -m pip install -r bass/requirements.txt
$env:VOLCA_BASS_WAV = (Resolve-Path ..\volcabass_updater_0102\volcabass_sys_0102.wav).Path
& $python -m unittest -v bass.test_codec bass.test_firmware bass.test_groove bass.test_groove_firmware
& $python -m bass.build $env:VOLCA_BASS_WAV
& $python -m bass.build $env:VOLCA_BASS_WAV --profile groove
& $python -m bass.preview $env:VOLCA_BASS_WAV
```

The build runs in memory by default. Only Classic accepts the optional `--save` flag. It writes `build/bass-revival-01-lab.wav.disabled` for offline comparison and refuses to replace a different file. The preview command regenerates the Classic musical demo under `bass/docs`. No command plays audio or communicates with hardware. Without the source file the firmware tests skip, so check the test count and skips.

## Build record

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| KORG 1.02 WAV | 16,001,884 | `a2bea4d82ec7d65d585e9fcc8d9f3df4445f9a3b68cad91a718b8462ef35610f` |
| Decoded stock image | 65,536 | `c60221ac1f5bf20aa083e3ce7f9ef6dc6605416426c19dbb3c93924d80b8e628` |
| Decoded Revival 0.1 lab image | 65,536 | `33442d687f130fb937d606df2ba45fe0eba2b5288d9a1d918ca016d7c021b625` |
| Revival 0.1 lab WAV, version tag 1.03 | 16,069,724 | `3f28f2b115b195488c15a1f8238aa106933e57a9939e78bd4eb5908af3b133c0` |
| Decoded Groove 0.2 lab image | 65,536 | `72380bb2bf3635a8a98b5f81ca59537a1d34465ec84a2a8beea556c309bf8d0a` |
| Groove 0.2 in-memory WAV, version tag 1.03 | 16,067,624 | `819339faa574e6249d764ea3f40b809419a3543bbd9b5adaea9b83f0dfa9305c` |

The [codec](../codec.py) accepts the exact digital mono FSK format, with fixed preambles and PCM pulse shapes. It verifies the device header, packet sums, fill complements and 64 block CRCs. The original decodes and re-encodes byte for byte. The modified WAV decodes back to the assembled image. The tests include corrupted and truncated data. No resampling, analog loopback or arbitrary recordings are supported.

## What changed

All offsets are specific to the 1.02 image above. The [builder](../build.py) checks the input hash, overwritten instructions and available space. The code uses the existing stack and reads existing panel state. It allocates no persistent storage.

| Image offset | Purpose |
| --- | --- |
| `0x01fc–0x01fd` | Experimental version tag matching the WAV header |
| `0x5078–0x507b` | Read the step pitch through [transpose.s](../transpose.s) before the internal pitch and MIDI paths diverge |
| `0x5194–0x5199` | Dispatch sequencer Note On and release ordering through [midi.s](../midi.s), then resume the stock note tracking path |
| `0x7fd2–0x7fdf` and `0x7ffc–0x8003` | Groove only. Reject overlapping upper and lower touches in the recall handler and preserve highest-slot selection for lower pads. Save mode follows the stock code. |
| `0xb800–0xb8ff` | One originally zero-filled page for both routines and a balancing word to preserve the stock image's zero 16-bit word sum |

Before encoding, the builder rejects edits outside each profile's allowed ranges. Classic differs in **212 bytes** in zero-based 1 KiB transfer blocks **0, 20 and 46**. Groove differs in **264 bytes** in blocks **0, 20, 31, 32 and 46**. Its pitch and MIDI routines use 126 bytes each. These are transfer indices. They do not identify physical erase blocks or prove the installed updater will remain reachable. The balancing word preserves an observed property. Its necessity on hardware is unknown. See [independent recovery](../../recovery/independent.md) for the separate service question.

## What passed and what remains

The [tests](../test_firmware.py) use [Unicorn](../emulator.py) to execute the actual assembled Thumb instructions and selected original routines with synthetic RAM. They drive the button dispatcher, pad handler, sequencer and Stop routine. They intercept MIDI bytes before the UART, pitch targets before analog conversion and calls for LEDs, envelope, display and pattern storage. In particular the write test observes the stock save request without writing flash.

The tests exercise recall and release, all eight gestures, both 16-step octave rhythms, pitch limits, transmit gates, selected channel, stored velocities, ties, detached repeats, slides, rests, Active Step and Stop. They supply the playhead positions, including a 16-to-1 transition and a skipped step. This does not test autonomous clock advancement, real-time scheduling, gate expiry, startup, actual velocity recording, flash behavior or a physical controller.

### Example MIDI trace

On channel 1, a slide from note 36 at velocity 32 to note 43 at velocity 90 produced the following bytes in emulation.

```text
90 24 20    Note On   36   velocity 32
90 2B 5A    Note On   43   velocity 90
80 24 00    Note Off  36
```

### Groove checks

The [Groove emulator tests](../test_groove_firmware.py) compare the assembled profile against [an independent musical model](../groove.py) for 720 combinations of pads, boundary pitches and step positions. They exercise every pairing of a lower and upper pad with both release orders, plus recall and save requests for all eight slots. The guard covers the current and immediately preceding touch masks only. A lower touch arriving alone first can still recall a pattern.

One test invokes the stock release routine twice and observes a single Note Off, followed by another attack and Stop. It supplies the release explicitly. Timing of gate expiry still needs verification. The velocity pulse is limited to the outgoing Note On path. The separate [stock rollback simulation](../../recovery/README.md#bass-rollback-rehearsal) accepts each lab profile by its exact hash and checks each against stock independently.

### References

The [mpasserini Bass project](https://github.com/mpasserini/volca-bass-custom-firmware) provided the comparison for velocity and legato. The new routines are assembled against stock 1.02. [Emil's Volca tools](https://uglyduck.vajn.icu/ep/archive/2018/01/) were a format reference. The project excludes original firmware, lab images and local dependencies from Git. [KORG's update instructions](https://uglyduck.vajn.icu/Korg_Volca_FM/fw/docs/volca_bass_firmware_update_EN_0102.pdf) describe the manufacturer's update process and playback warning.
