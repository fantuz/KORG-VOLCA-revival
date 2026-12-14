# Independent verification of the Kick 1.05 stereo updater

Two offline readers agreed on all **158,121 stereo symbols** from the exact Kick 1.05 WAV in the [private archive catalog](catalog.json). The private test also compared all **131,072 image bytes** in memory. Each reader found 512 pages of 256 bytes. Of those, 340 contained data and 172 represented a repeated byte.

## Reproduce the checks

Run the synthetic tests from the repository root with Python 3.10 or later. They need only the standard library and the public source.

```console
python -m unittest recovery.test_kick_reader.KickReaderTests
```

The following commands also require NumPy from the [recovery requirements](requirements.txt) and the pinned local Kick 1.05 archive. The command reads the existing package, checks ZIP and WAV integrity and prints aggregate JSON. The private test additionally collects the original reader's validated page bodies in memory for direct byte comparison.

```console
python -m recovery.kick_reader
python -m unittest -v recovery.test_kick_reader
```

The command stops with exit 1 and no partial JSON on an archive, decoding or comparison failure. The private test skips when NumPy or the private archive directory is absent. Confirm that it actually ran before citing a byte comparison.

## How the two paths differ

| Check | [Original stereo reader](stereo.py) | [Kick reader](kick_reader.py) |
| --- | --- | --- |
| PCM decoding | Estimates phase and level from selected samples | Correlates each channel with sine and cosine across all eight frames of each symbol |
| Packet assembly | Builds an integer from the reversed six-bit groups | Accumulates bits in transmission order and consumes one byte at a time |
| Packet CRC | Uses the standard library CRC routine | Evaluates the polynomial directly, one bit at a time |
| Page ECC | Combines address and column parity | Toggles 11 parity pairs for every set bit's address |

The comparison checks the complete symbol sequence, page count and SHA-256 identity of the decoded image. The new reader also verifies the exact WAV digest, stereo PCM geometry, header identity, packet spacing, sync, padding, fill complements, ending and whole-image word sum. Comparing the ordered image digest catches page permutations that can preserve every individual packet check and the word sum.

The [public tests](test_kick_reader.py) exercise all 64 stereo symbols using short invented tones. Separate synthetic packet tests cover wrong identity, altered spacing, truncation, extra data, CRC, ECC, word sum and page order. Channel swaps, duplicated channels, a missing channel and a one-frame shift are rejected. The tests keep the tones and mock packet streams separate.

## Limits

The acceptance windows come from the archived digital signal. They are unsuitable for measuring analog timing margins, electrical tolerances or playback quality. The readers share a format interpretation and release identity. Their agreement supports repeatable decoding of this one updater. It does not establish what is installed, whether a particular unit accepts a transfer or whether the image covers all device memory and calibration.

The code opens no audio or device interface and exports no firmware. The command reports `physical_restore` as `unverified`. Physical recovery, including recovery when the SYNC updater cannot start, remains untested.
