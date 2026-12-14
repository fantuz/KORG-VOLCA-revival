# Which memories have a musical record?

The [seven-instrument checklist](restore_evidence.md) covers 58 saved sequences, seven working phrases and 32 original FM program locations. Use [the coverage checker](coverage_map.py) to see which locations your private records describe and where they disagree. It reads existing metadata offline. It cannot inspect a device, establish what a unit currently holds or prove a physical restore.

## Try the coverage map in Studio

From the repository root, use Python 3.10 or later. The standard library is enough.

```console
python -m recovery.coverage_map demo --output backups/demo.private.json
```

In [Studio](https://fantuz.github.io/KORG-VOLCA-revival/), open **Librarian → Inventory → Import coverage**. Choose the new file. The read-only view retains aliases, statuses and FM sound references. Keep the original report and source documents for the evidence behind those cells. **My notes** stays separate.

The invented example has 18 recorded locations, one partial, one conflict and 38 unknowns. FM sequence 1 identifies program 1, whose fingerprint is missing. Two different transcriptions claim Kick slot 16. The two identical observations of Beats slot 8 count once. Monotribe A has a saved phrase. Monotribe B has a working phrase only.

## Check a private collection

Generate three invented inputs and their alias map in a fresh directory. The report command below reproduces the demo. Replace the example inputs with your own files before interpreting a personal result.

```console
python -m recovery.coverage_map example backups/example
python -m recovery.coverage_map report backups/example/library.revival.json backups/example/fm.case.json backups/example/observations.private.json --aliases backups/example/aliases.private.json --output backups/map.private.json
```

Supply whichever sources you already have. A single library or FM inventory works. Missing locations stay unknown. The output path must be new. Omit `--output` to print JSON. Exit status 0 means the report was produced, even if it lists conflicts. Status 2 indicates a format or file problem. Each input and the saved report are limited to 4 MiB.

| Source | What counts |
| --- | --- |
| [Librarian](../librarian/README.md) version 1 draft or packed `.vlib` | Bass and Keys transcriptions include hidden events. Monotribe transcriptions describe the drum parts. The checker validates a packed index and its checksum without opening referenced files. Program descriptions, performances and media roles stay separate. |
| [Original FM inventory](fm_slots.md) | The 32 program and 16 sequence positions stay in order. Each sequence needs its own fingerprint, a saved program number and the voice at that number in the same inventory. FM2 is outside this format. |
| Private observations | Existing fingerprints can cover Beats and Kick, other saved phrases except FM, and working phrases on all seven units. Audio, settings and service records supply context only. |

Studio project snapshots and virtual rig backups describe software state. The checker rejects these as hardware slot inventories. The FM inventories exported by [Restore rehearsal](rehearsal.md) are virtual examples. Keep them separate from personal evidence.

### Identify the actual units

The default aliases below match the generated inputs. Supply a complete `--aliases` file if yours differ. Use one distinct lowercase alias per unit, with up to 48 ASCII letters, digits, hyphens or underscores and a letter or digit first. Check the Monotribe assignments against your original notes. The checker cannot infer which is A from a pattern.

```json
{
  "bass": "bass-1", "keys": "keys-1", "beats": "beats-1",
  "kick": "kick-1", "fm": "fm-a",
  "monotribe-a": "tribe-a", "monotribe-b": "tribe-b"
}
```

### Describe additional observations

A private observation file uses this shape. The digest here is invented. Replace it with a fingerprint of your own saved transcription. Use the same representation across records, including hidden steps and motion. For comparison with a librarian score, use `recovery.fm_slots.digest(score)` on the score object. A digest of an audio recording describes audio only.

```json
{
  "format": "revival-slot-evidence/1",
  "records": [
    {
      "model": "beats",
      "unit": "beats-1",
      "slot": 8,
      "kind": "sequence",
      "sha256": "1763b01379afed20a66a0347f57544c4b795e04c00117c8d97b7b02034c14783"
    }
  ]
}
```

Use `model` equal to `bass`, `keys`, `beats`, `kick`, `fm` or `monotribe`. The unit alias identifies the individual instrument. For `sequence`, use a number starting at 1 or the string `working`. Bass, Keys and Beats each have eight locations, Kick has 16, and each Monotribe has one. Supply saved original FM sequences in a linked FM inventory. For `audio`, `settings` and `service`, use `slot` equal to JSON `null`. Only a lowercase 64-digit hexadecimal SHA-256 is accepted. Omit observations you do not have.

## Read a disputed location

| Status | Interpretation |
| --- | --- |
| `unknown` | No score or fingerprint for that location. A record without a known slot stays unassigned. |
| `partial` | A score has declared gaps, a linked voice is missing or one source marks the same position unknown. Separate incomplete inventories cannot silently fill each other's gaps. |
| `recorded` | The supplied musical records agree for this location within the scope of their formats. A fingerprint alone cannot recreate the music. |
| `conflict` | The observed scores, phrase fingerprints, program numbers or referenced voices differ. Keep the originals and review them together. |

In the `revival-coverage/1` report, the first element of each `slots`, `programs` or `references` list represents position 1. An ambiguous FM program number is `null`. A known number can still point to an unknown or disputed voice. The `summary` counts saved locations, working edits and FM programs independently.

Each `evidence` entry identifies the input's one-based `source` in command order and the one-based `row` within that source. In an FM inventory the row belongs to either the voice list or the sequence list. A repeated identity is marked `duplicate`. Check the aggregate slot status as well as individual observations. Two copies of one transcription provide no independent corroboration.

Keep the order of the input files with your private report. The report omits filenames, titles, musical content and raw hashes. It still contains unit aliases. Recheck the original media with the librarian and review [service evidence](assessment.md) independently. The `physical_restore` field always remains `unverified`.
