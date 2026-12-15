# Rebuild a virtual set after losing the working copy

[Studio Librarian](librarian.md) now shares this rehearsal. Studio creates version 2 archives with private records and opens both versions. The standalone page and Python CLI create version 1 by default. They retain existing version 2 records when restoring. The CLI writes one additional file, `preservation.private.json`, for ten files total on version 2. Use `--records` with `backup` to include this file.

[Open Restore rehearsal](https://fantuz.github.io/KORG-VOLCA-revival/restore.html) · [Standalone HTML](../docs/restore.html) · [What the manuals cover](restore_evidence.md) · [FM slot checks](fm_slots.md)

Start with **Original FM**, **Slot 1** and **Voice 1**. Choose **Create backup**, then **Clear virtual rig**. Select **Exchange FM voices 1 and 32** and **Restore and verify**. The backup stays intact. The disposable copy fails because sequences 1 and 16 now recall different sounds. Choose **Clean copy** and restore again. Every archived byte should match.

This is a complete round trip for the defined virtual set. The page has no instrument access, MIDI, SYNC, firmware bytes or upload service. Personal instrument data stays outside this simulation. A saved Studio project is the one optional personal input. Keep backups, inventories and receipts private.

## Save your own song and reopen it later

1. Use **Choose project** to include an existing Studio 1.8, 1.9, 2.0 or 2.1 `.volca.json` in project-2 format, or keep the supplied Night Transit. The page checks the whole project with Studio's validators. The virtual patterns are a separate exercise. Editing them leaves the song alone.
2. Select each instrument, a numbered slot or **Live edit**. Toggle a step to switch between a rest and note 60. The bars show a separate motion lane. Change the clock, a model setting or the original FM voice number. A live edit stays separate from slot 1.
3. **Create backup** freezes all seven instruments and the project. Choose **Save backup** and keep the SHA-256 in a separate trusted location. Keep another copy of the file on independent storage. A digest saved with a damaged file cannot establish what the original was.
4. Open the standalone page in a fresh browser session. Under **Reopen a saved backup**, paste the original digest and select the saved file. A wrong digest or an invalid backup leaves the current work unchanged. A successful load replaces the virtual example. Keep any earlier edits first.
5. **Clear virtual rig** discards only the in-memory working copy. Choose a trial and **Restore and verify**. The tool rechecks the archive, decodes into an empty destination and compares the readback digest, every unit and the 16 sound references. Only an exact result becomes the restored set.
6. **Save restored project** produces an editable Studio file with the original project bytes, including sample audio if the project contained it. Open it in [Studio](https://fantuz.github.io/KORG-VOLCA-revival/). **Edit restored copy** starts another round.

Both the input project and the final archive are limited to 4 MiB each. The archive needs extra space for seven units and JSON escaping. Keep the original files. The browser forgets unsaved work when closed. The archive contains plain text, including any project notes, artist names and embedded samples. Keep a copy of the standalone HTML with the backup for offline use.

## What the demo saves

| Record | Preserved in the virtual archive |
| --- | --- |
| Bass, Keys, Beats | 8 sequence slots each, a working phrase each, VCO grouping, tempo ratio or Stutter motion |
| Kick | 16 sequence slots, a working phrase and a chain choice |
| Original FM | 16 sequences, 32 software voices in order, a separate live phrase and working voice, a chain choice and both transfer identities |
| Monotribe A and B | One saved sequence and one working phrase each, distinct aliases and independent startup choices |
| Every unit | Reference firmware version, package and ordered transfer SHA-256 values, virtual channel, clock source and tempo |
| Studio | A separate complete eight-scene project, including all 23 parts, hidden edits, timing and mixer state |

The 58 saved phrases each use one note lane and one motion lane. The seven live phrases are additional. The values, configuration choices and Studio FM patches are illustrative. The model omits many [native performance details](restore_evidence.md). The version 1 format fixes the reference releases in [the public catalog](catalog.json). This says nothing about installed versions. It contains no owner-specific service exports.

## Which copy failed?

The damaged-file trial flips one byte before the digest check. Eleven other trials alter only a disposable destination **after** a valid file has opened. The external digest protects the archive. The independent readback catches a bad reconstruction from a good archive. The untouched demonstration has these outcomes.

| Trial | Expected result |
| --- | --- |
| Clean copy | Byte-identical readback and all sound references match |
| Exchange FM voices 1 and 32 | Two changed program locations and two wrong sounds |
| Lose FM voice 1 | One missing voice and one unresolved link |
| Reverse FM bank | 16 affected sequences |
| Follow exchanged voices | Sounds still match, but two program numbers and two bank locations changed |
| Lose working Keys phrase, change Bass clock or exchange Monotribe patterns | The report names the affected units and fields |
| Reverse FM transfer order, lose Beats slot 8 or change Kick slot 16 | The report identifies the release or sequence discrepancy |
| Change Studio tempo | The project comparison fails |
| Damage the backup file | Rejected before parsing |

Use **FM inventory** for the saved state and **Trial inventory** for the disposable result. Compare the downloaded files with the [private checker](fm_slots.md). A phrase fingerprint covers steps and motion. The selected number is checked separately. A missing program stays in its original position as a gap. Neither file contains playable voices.

## Run the complete offline rehearsal

Use Python 3.10+ and Node.js 22 or later from the repository root. No Python add-ons, vendor files or hardware are required. The first command runs all 13 music trials, independently checks the FM references in Python and repeats the [Bass and Keys controller archive simulation](drill.md). The controller exercise localizes 68 synthetic block faults per model. It stays separate from song recovery.

```console
python -m recovery.rehearsal demo
python -m recovery.fm_slots demo
python -m unittest recovery.test_rehearsal recovery.test_fm_slots
```

For a persistent test choose a new directory. Omit `--project` to use the example song. Replace `ORIGINAL_SHA256` below with the 64 digits printed by the first command. You can also restore a browser-generated file with its receipt.

```console
python -m recovery.rehearsal backup backups/take --project backups/show.volca.json
python -m recovery.rehearsal restore backups/take/rig.private.json ORIGINAL_SHA256 backups/reopened
python -m recovery.fm_slots compare backups/fm-before.case.json backups/reopened/fm-after.case.json
```

The optional last command requires the matching **FM inventory** from the page. Restore refuses an existing destination. It writes a project, a private JSON file per virtual unit and a separate FM inventory. It reads all nine files back before reporting success. A write failure can leave a partial new directory. Use a fresh directory for another attempt. None of these files is suitable for sending to an instrument. [Independent physical recovery](assessment.md) remains unverified.
