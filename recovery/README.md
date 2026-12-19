# Volca and Monotribe recovery

With Studio 2.10, [compare Bass and Keys board records](board_records.md) from intake and return. Check both controllers for inconsistent markings, ordinary export sizes and replacement evidence. All examples are synthetic.

With Studio 2.9, [review incomplete Bass and Keys service histories](service_history.md) alongside the [two-start evidence](cold_starts.md). Check readback order separately for both controllers without assuming that two recorders shared a clock.

Studio 2.6 can [compare two verified backups](archive_compare.md) without loading them and [document handoffs between two Monotribes](tribe_sync.md). The SYNC worksheet is a separate private file.

[Studio 2.5 backup histories](archive_history.md) help you verify copied files and check that earlier entries are unchanged. [Compare each Monotribe](record_compare.md) against its own earlier records. See [the evidence limits](research.md).

[Inspect a backup in Studio 2.4](inspection.md) without restoring it or changing recent history. Check manual coverage separately from virtual slots. [Compare Kick and Beats records](record_compare.md) by step or lane, including gaps in the observations.

[Studio 2.3](migration.md) changes a passphrase on a separate copy and verifies the downloaded file. [Bass and Keys comparison](record_compare.md) keeps differences and gaps separate. [Independent recovery notes](research.md) cover evidence, retention and the remaining physical limits.

[Studio 2.2 backups](protected.md) support passphrase protection and selective restore. [Bass and Keys records](bass_keys_records.md) preserve separate step observations and Live edits. [Research notes](research.md) distinguish archive verification from physical recovery.

[Studio 2.1 crash recovery](crash.md) covers interrupted transactions, recovery after a restart and the limits of local copies. Compare [each instrument’s working and saved observations](instrument_records.md) separately.

[Rehearse interruptions and roll back](transaction.md) · [What counts as independent evidence](rollback_evidence.md) · [Save original FM performance takes](fm_takes.md)

[Preview an archive in Studio 2.2](restore_previews.md) before restoring. Check changes to virtual FM sequences separately from [what a performance recording can establish](preservation_review.md).

[Open Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) to save a private snapshot, compare FM inventories and review coverage. Read [the backup guide](librarian.md), [coverage instructions](coverage_map.md) and [service identification limits](continuity.md).

[Rehearse a seven-unit restore](https://fantuz.github.io/KORG-VOLCA-revival/restore.html) with an invented set or include your own Studio project. [Run the full offline exercise](rehearsal.md), [compare FM slot records](fm_slots.md) and [check the model-specific limits](restore_evidence.md).

**Keep the original operating system on working instruments.** The reference archive used for these results stays private. A fresh checkout contains a catalog and instructions. No physical recovery, rollback or flash programming has been tested.

## Start with the symptom

| What you see | What to do |
| --- | --- |
| An update is progressing or the last stage is unclear | Leave playback and power alone. Some units program after reception. If no documented result appears, record the display and seek service before interrupting a possible write. |
| An explicit transfer error | Record the exact lights or code. Verify the file and model. Follow the matching retry instructions below. Never resume partway through a file. |
| Normal startup but no sequence or sound | Preserve live edits and [check the playback context](recall.md) before a restart. Check mute, clock and output settings. Once safe to power down, isolate external sync, MIDI and mod connections and compare local playback on the correct supply. |
| Already current, newer, or running custom code | Do not attempt a forced install. An older package in this archive does not establish rollback eligibility. See the Bass results below. |
| Neither normal startup nor the documented updater responds | Stop audio attempts. The SYNC input needs a working receiver. Escalate to model-specific service. A logic analyzer records signals but cannot restore erased code. |
| Only a sequence or sample is missing | Protect remaining work. [Check what was loaded](recall.md) and review your own backups before considering any write. A factory reset can erase work. It does not reinstall the operating system. |

**Never route firmware audio to speakers or headphones.** [KORG safety notice](https://www.korg.com/us/support/download/software/0/140/4365/)

## New offline checks

[Check both original FM 1.07 WAVs locally](https://fantuz.github.io/KORG-VOLCA-revival/fm.html) · [Independent two-stage extraction](fm_reader.md) · [FM recovery and music preservation](fm_evidence.md) · [Compare Keys Glide](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

[Kick stereo verification](kick_reader.md) · [Public stock WAV fingerprints](fingerprints.md) · [Bass and Keys service findings](field_notes.md) · [Keys motion comparison](https://fantuz.github.io/KORG-VOLCA-revival/keys.html)

- [Rehearse the loss of a Bass or Keys archive](drill.md) with disposable files. [Check real evidence separately](review.md).
- [Compare two mono readers](second_reader.md) and [check the existing Bass experiments](research.md#recheck-the-bass-experiments). Review [KORG history](manufacturer.md), [community reports](community.md) and [retrocomputing methods](research.md#what-retrocomputing-contributes).
- [Read MIDI byte logs](midilog.md), [compare transport as well as notes](tracecompare.md) or listen to the [public synthetic replay](https://fantuz.github.io/KORG-VOLCA-revival/replay.html). Use the [offline instructions](../firmware/replay.md) for private data.

## Model guides

- [Assess one Bass or Keys service case](assessment.md) · [Start a private draft offline](intake.html)
- [Compare service proposals for the same board revision](offers.md)
- [Audit ordinary byte coverage in a provider's Intel HEX export](hexcheck.md)
- [Check a binary for missing source bytes before pinning a baseline](evidence.md#when-service-supplies-both-hex-and-binary)
- [Review cached ranges and repeated controller sessions](evidence.md#check-where-the-bytes-came-from)
- [Check for blocks put in the wrong order in both exports](evidence.md#check-blocks-before-file-assembly)
- [Find repeated regions even when both exports and block hashes agree](evidence.md#review-repeated-regions)
- [Compare repeated regions with independent pre-service evidence](evidence.md#corroborate-repeated-regions)
- [Check overlapping partial exports for contradictions and later changes](hexcompare.md)
- [Recovery design and evidence by failure stage](theory.md)
- [Bass and Keys independent backup and restore plan](independent.md)
- [Equipment, service questions and private acceptance record](bench.md)
- [Evaluate a service offer, automatic erase risks and verification coverage](feasibility.md)
- [Verify a Bass or Keys readback against a protected baseline](evidence.md)
- [Preserve unsaved music and compare existing patterns after service](performance.md)
- [Check Bass and Keys memories, incoming controls and each Monotribe's startup source](recall.md)
- [Compare clock and MIDI OUT note timing in two private captures](timing.md)
- [Independent service options and board evidence](hardware.md)
- [Bass, Beats, Keys, Kick and Monotribe](analog.md)
- [Original FM, FM2, original Sample, USB Sample2 and Drum](digital.md)
- [Modular, NuBass, Mix and Sample OK GO](other.md)

## Protect the original instruments

1. Copy [the instrument log template](inventory.csv) to the ignored `recovery/records/` folder before filling it in. The stock package column lists reference releases. Check each instrument's actual versions and MIDI modifications separately. Keep Monotribe A and B separate. Leave one unchanged as a reference.
2. Photograph the model label, version screen or LEDs, power supply and MIDI modifications. Back up original patches, samples, sequences, global settings, motion, slides, mutes and sync configuration as applicable. Capture audio or MIDI as a reference where no data export exists. These captures cannot restore all state.
3. Prepare a stock baseline on each healthy unit **without an update**. Check version only, then normal startup, sound, transport, sync, saved patterns and modified MIDI output. A version display proves only that the version screen works. Do not deliberately interrupt an update as a test.
4. Before experimental firmware, establish a verified independent return path for that exact board revision. Request confirmation from a repair provider about restoring the stock system, preserving device-specific calibration and handling the MIDI add-on. If the only recovery path depends on the code being replaced, keep the experiment offline.
5. After a supported recovery, check the reported version, normal power cycle, preset contents, each voice, pitch, tempo, panel, sync and MIDI against the baseline. Record missing data before making any further writes.

## Private archive and validation

The 12 December 2026 snapshot contains all 26 current and previous packages listed on the 13 US system updater pages checked, plus the Japanese Monotribe 2.11 release. The [catalog](catalog.json) records source URLs and SHA-256 hashes. The hashes were calculated locally at download time. “Current” applies to that snapshot. The original Sample and OK GO share an updater. The Mix has no published system updater. Sample2 uses separate USB utilities.

Use each entry's `source` link to check the current release and terms. Place an authorized unmodified file at the catalog's `path` relative to `recovery/`. Keep `private/` local. The model folders separate `current` from `older`. [KORG's Bass agreement, section 2](https://www.korg.com/us/support/download/software/0/140/4365/) specifies one backup of the licensed program for restoration. Check the applicable terms for each model. Keep redundant copies of your own music and notes separately. Never extract multiple models to one player queue. The browser checker hashes files locally. It cannot identify a connected unit or check its installed firmware.

From the project root on Windows, run the following read-only checks. The PowerShell command checks package lengths and SHA-256. Python 3.10+ also checks ZIP CRCs, individual payload hashes and the Mac disk-image trailer. These commands do not play files, run installers or contact hardware.

```powershell
.\recovery\Verify.ps1
.\recovery\Verify.ps1 -Model bass
python -m recovery.verify
python -m recovery.check_signals
```

All 27 packages matched, including 26 ZIPs and one unmounted DMG. All five pre-existing WAVs for Bass, Keys, Beats and original FM matched their current downloads byte for byte. The current system releases also passed the additional checks described in the recovery design. No device was needed.

## Reproducing the extended checks

For the full offline suite, use Python 3.12 with the packages in `recovery/requirements.txt` from the project root. The guide itself is standalone. The emulator reads only the known stock versions. All simulated changes stay in memory.

```powershell
python -m recovery.check_signals --compare-aac
python -m recovery.stock_crc
python -m recovery.stereo
python -m recovery.remaining
python -m recovery.bass_rehearsal
python -m unittest discover -s recovery -t . -v
```

The stock arithmetic tests concern six mono releases. The stereo packet verifier uses NumPy, with [KORG's SYRO implementation](https://github.com/korginc/volcasample/blob/master/syro/korg_syro_func.c) as a reference for the error-correction convention. The separate FM2 and Sample2 checks include the full Windows firmware payload inside the unmounted Mac disk image. None of these checks authorizes or performs a transfer.

## Bass rollback rehearsal

**For engineering review only. Leave the Bass prototype offline.** The rehearsal uses KORG 1.02 and the exact Revival 0.1 lab image tagged 1.03. The updater code is unchanged. The emulator supplies synthetic panel reports and decoded data. It runs the original key lookup, startup selection, header checks and block CRC calculations. It stops before installation.

| Simulation | Result |
| --- | --- |
| 1.02 to Revival 1.03, normal FUNC + PLAY | Passed staging |
| Revival 1.03 to 1.02, normal FUNC + PLAY | Rejected at the version check |
| Revival 1.03 to 1.02, alternate panel report consistent with MEMORY + PLAY | Passed staging with all 64 CRCs matching |
| Same alternate case with one simulated staging byte changed | CRC mismatch detected |

The alternate button interpretation is inferred from the Bass key table. It is **undocumented for the Bass and unverified on hardware**. The two display words differ by a single indicator bit. No panel scan, analog transfer, erase, physical flash write, reboot, pattern retention or timing was validated. This finding does not apply to any other model. The alternate path still depends on working firmware.

Groove 0.2 uses the same internal lab tag as Classic 0.1. Identify them by their different SHA-256 hashes. The new in-memory rehearsal uses `python -m recovery.bass_rehearsal --profile groove`. Normal staging passed and normal rollback was rejected. No transition between the two experimental profiles is claimed.

To reproduce the simulation from the project root, install the dependencies in `bass/requirements.txt` into a local Python environment and run `python -m recovery.bass_rehearsal`. The test builds both images in memory. It never opens a device.

## Monotribe package comparison

The [US 2.11 updater](https://www.korg.com/us/support/download/software/0/310/1473/) contains AAC in an M4A container. Its guide names a WAV. The [Japanese 2.11 updater](https://www.korg.com/jp/support/download/software/0/310/652/) supplies the actual WAV. After aligning the decoded AAC by 1,600 samples, all **982,836** five-sample polarity decisions matched the WAV. The WAV passed all 32 block CRC checks. The waveforms differ, and this comparison cannot establish physical reception or hardware compatibility. Keep both original packages unchanged.

Optional reproduction with PyAV 16.0.1 and NumPy installed uses `python -m recovery.check_signals --compare-aac`. Audio is decoded only in memory.

## When service is needed

For a unit that cannot enter its documented updater, document its exact model, serial, last working version, hardware changes, package name and hash, last indication and power history privately. Ask the repair provider whether they can restore the correct stock firmware for this revision and preserve calibration and user memory before authorizing an erase. Do not transplant another instrument's memory image. Use [KORG's distributor directory](https://www.korg.com/us/corporate/distributors/) to confirm support for discontinued or modified units.
