# Original Volca FM 1.07 stereo verification

[Open the local file checker](https://fantuz.github.io/KORG-VOLCA-revival/fm.html) · [Standalone page](../docs/fm.html) · [Recovery evidence and bank order](fm_evidence.md)

## Check an existing pair privately

Select one existing WAV per slot or paste a full SHA-256. The checker hashes the selected file in browser memory. It has no upload, playback, connection to an instrument or persistent file store. Use **Clear both** to remove the results. Save the standalone page locally to work disconnected. A browser without Web Crypto can still compare digests.

Both digests must match the original FM 1.07 catalog in order. The checker flags duplicates, reversed order, a known older release, FM2, ZIP digests and unknown files. **Swap slots** changes only the displayed order. Pasted digests establish no fact about files on disk. Two matching files prove neither installation eligibility nor the contents of an individual instrument.

The bars summarize measured page counts for this release. They do not depict physical locations. The browser checks file identity. The following Python comparison separately tests the decoding algorithms.

[The FM reader](fm_reader.py) checks the two WAVs of the original Volca FM 1.07 as one ordered release. Both files must come from the same [cataloged package](catalog.json). The [FM2 updater](digital.md#fm2) uses a different format and is excluded.

The two decoding paths agreed on all **364,612 stereo symbols**. The private test also compared **262,144 image bytes** directly, in stage order, in memory.

| Stage | Matched symbols | Data pages | Fill pages | Image bytes |
| --- | ---: | ---: | ---: | ---: |
| 1 | 194,935 | 439 | 73 | 131,072 |
| 2 | 169,677 | 366 | 146 | 131,072 |
| **Total** | **364,612** | **805** | **219** | **262,144** |

The SHA-256 fingerprints below cover the decoded images. The catalog records separate hashes for the original package and WAVs.

| Image | SHA-256 |
| --- | --- |
| Stage 1 | `8a9741def4357b6fb4175b7cd591edda1af563889f5eec6ab729d4a6e8417ea4` |
| Stage 2 | `73419396a28426885f229e3e6f374f0ff4c8511e5ffae4e8f9b7cc943a02960d` |
| Stage 1 followed by stage 2 | `7f56f89b61ca4cc20b01e71a6f7dd70b00d7a5fc8a8063de978bd8c29f6a3243` |

## Reproduce the FM checks

Run the public tests from the repository root with Python 3.10 or later. They need only the standard library. The FM tests use synthetic packet streams. The shared signal tests exercise short tones for all 64 stereo symbols.

```console
python -m unittest recovery.test_fm_reader.FMReaderTests recovery.test_kick_reader.KickReaderTests
```

The archive check also requires NumPy from the [recovery requirements](requirements.txt) and the existing private FM 1.07 package.

```console
python -m recovery.fm_reader
python -m unittest -v recovery.test_fm_reader
```

The command checks the ZIP and both WAVs, then compares page counts, symbol sequences and image fingerprints with the [original stereo reader](stereo.py). It prints aggregate JSON after success. A failed check returns 1 without partial JSON. The private test also collects the original reader's validated page bodies for the direct byte comparison. Confirm that this test ran before reporting a byte match. It skips if NumPy or the private archive directory is absent.

## Why both stages matter

The reader validates both waveform fingerprints in their expected positions before decoding. It reuses the [independent Kick signal and packet checks](kick_reader.md) with the FM stage identities and 35-symbol inter-page spacing. Each stage has 512 pages. The reader verifies the packet CRCs, data-page ECC, fill complements, exact ending and ordered image digest for each stage.

The 16-bit word sum spans both stages. An additive sum cannot detect a reversal of the files. The stage headers and pinned fingerprints protect the order separately. [Synthetic tests](test_fm_reader.py) exercise nonzero stage sums that cancel, missing and repeated files, the wrong order, FM2 identity, corrupted packets, bad spacing, truncation, extra symbols, fingerprint mismatches and a failed combined sum.

No file is exported and no audio or hardware interface is opened. The readers share a format interpretation. Their agreement supports reproducible extraction of this archived release. The check cannot determine installed firmware, backup coverage, calibration, user data or whether a particular instrument can accept either stage. Physical recovery remains **unverified**.
