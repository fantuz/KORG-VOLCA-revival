# Pattern library and Studio snapshots

[Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian) adds a local workspace for [coverage reports](../recovery/coverage_map.md), private FM comparisons and [complete virtual backups](../recovery/librarian.md). Keep the original librarian files and media. A report contains observations and references only.

Choose an exchange format for [Volca Revival Studio](../studio.html). Both drafts use the extension `.revival.json`. Choose **Open** in Studio to load a draft. Use the Python librarian to unpack a `.vlib` index first.

| Draft | When to choose it | What reopens |
| --- | --- | --- |
| `revival-library/2` · Studio snapshot | Move an entire arrangement to another computer or archive an editable set | All eight scenes, 23 parts, hidden steps, mixer, effects, tone locks, chain, both Monotribe synths, linked playback, Beats conditions and Stutter, Kick accents and rolls |
| `revival-library/1` · Original library | Keep personal evidence or exchange a single scene with the 0.5 models | Studio exports four sketches covering Bass, Keys and both Monotribe drum patterns. Studio reports any unsupported material when importing personal records. |

## Milestone 0.8 · Reopen a full set

Save a Studio snapshot as `backups/set.revival.json`. If you already have a current `.volca.json` project, the first command creates the same snapshot. Skip that command if you have the snapshot. The CLI uses Python 3.10+ and Node.js for version 2. It runs the same local [project validator](../workstation/project.js) and [importer](../workstation/import.js) as Studio. The browser requires neither installation.

```console
python -m librarian snapshot backups/set.volca.json backups/set.revival.json
python -m librarian pack backups/set.revival.json backups/set.vlib
python -m librarian verify backups/set.vlib
python -m librarian show backups/set.vlib
python -m librarian unpack backups/set.vlib backups/reopened.revival.json
python -m librarian project backups/set.vlib backups/reopened.volca.json
python -m librarian listen backups/set.vlib backups/set.private.html
```

**Show** counts written positions and locks for each instrument across all scenes. A written position can stay silent because of a mute or condition. **Compare** identifies changed project fields and scenes. **Listen** builds a private, self-contained Studio page. Opening it starts from the embedded snapshot and leaves the browser's regular draft alone. Save edits to a file before closing. The page and snapshot include the artist, notes and hidden edits. Keep them private.

The version 2 envelope has `format`, an empty `records` list and `studio`. The latter holds the stable ID `web-studio` and one authoritative `project` in the [Studio format](../workstation/README.md). Reopening preserves project data, including values that a four-sketch conversion cannot represent. Audio takes, device assignments, live port permissions and hardware evidence stay separate. **Coverage** reports no physical slots for a snapshot. Keep personal observations, media fingerprints and service records in their own files.

## Milestone 0.5 · Listen to the original examples

[Download the listening page](studio.html) and open the saved HTML locally. Press **Play**. The example runs four bars at 120 BPM. The sounds come from the browser, using events from the [Bass and Keys virtual processors](../firmware/performance.md) and [Monotribe drum model](../monotribe/README.md). No network, MIDI ports or instrument files are needed.

- **Bass** links C to E-flat. Click VCO 2 and VCO 3 to isolate it. In *Record details*, open *Night line*. VCO 3 has a note on pad 12 outside its eight active steps. It survives in the score even though you cannot hear it.
- **Keys** plays three model ticks late. Watch the cutoff curve above the chords. The second chord carries two notes across the change. The score preserves the played chord requests before the voicing routine chooses an inversion.
- **Monotribe** starts on B. Switch to A during playback. Only the hi-hat pattern changes. B skips A’s eighth rest and returns to the downbeat at **step 57**, seven seconds in. This compares two separate units. The hardware feature Linked Sequences is outside this model.
- **Save editable draft** downloads all eight example records, including an incomplete take and an unreviewed Bass slot. Row mutes, the playhead and the A/B selection are listening controls. They leave the draft unchanged.

## Keep a private library

Use a fresh folder under the ignored `backups/` directory. For a first run with standard Python 3.10+ from the repository root, try the synthetic example. The commands refuse to replace an existing output.

```console
python -m librarian demo
python -m librarian example backups/session/draft.revival.json
python -m librarian pack backups/session/draft.revival.json backups/session/one.vlib
python -m librarian show backups/session/one.vlib
python -m librarian coverage backups/session/one.vlib
python -m librarian verify backups/session/one.vlib
python -m librarian unpack backups/session/one.vlib backups/session/edit.revival.json
```

The example command writes the same data as **Save editable draft**. Edit the JSON copy with a text editor. For a musical experiment, add the number 12 to the third Bass lane’s active list. Keep the existing note there. Pack a new version, compare it and audition it. Rendering Bass or Keys requires the [optional emulator packages](../DEVELOPMENT.md). The original version stays available.

```console
python -m librarian pack backups/session/edit.revival.json backups/session/two.vlib
python -m librarian compare backups/session/one.vlib backups/session/two.vlib
python -m librarian listen backups/session/two.vlib backups/session/two.private.html
```

The change should appear under `sub` in the comparison. With the extra active pad, the third oscillator returns to pad 1 after nine positions. **Switching back** means opening the original index or rendering it again. No control on an instrument is involved.

## Three kinds of record

Every record has an ID unique within the library, a stable private unit alias, model, title, kind, data, media and a list of missing details. Keep the same IDs across versions. Use lowercase letters, digits, hyphens and underscores for IDs and aliases, starting with a letter or digit. Use a separate alias per instrument, including each Monotribe. The model names are `bass`, `keys` and `monotribe`.

| Kind | What to store in `data` | What can be replayed |
| --- | --- | --- |
| `program` | A named set of control observations, such as `{"Peak":"10 o’clock"}`. Include the Monotribe startup setting if known. | Panel notes are for manual reference. This format claims no native patch bank. |
| `pattern` | A slot and a model-specific score. Use 1–8 on Bass and Keys, `"saved"` on Monotribe and `"working"` for live edits on any unit. | A fully described score plays on its software model. For an unchecked slot use `"score": null` and explain what is missing. |
| `performance` | References to program and pattern IDs on the same unit, clock description, integer BPM and a zero-based starting position. Use null and list gaps for unknowns. | Compare original evidence separately. The browser plays scores, never a personal recording. |

Use `missing` to describe gaps on **any** record. An empty list means the author listed no gaps. The coverage command distinguishes an unrecorded slot, an incomplete record, a supplied score and multiple versions for one slot. A slot marked `"unknown"` is reported separately. No slot is assumed empty, erased or verified.

### What the scores preserve

| Model | Preserved in the draft | Important distinction |
| --- | --- | --- |
| Bass | One to three grouped lanes, active pads, pitch, velocity byte, gate, slide link, optional Groove pad and VCO mutes | Printed pads are 1–16. Gate lengths use MIDI clocks. Omitted active notes rest. Skipped pads can still have notes. |
| Keys | Loop length, sorted chord pitches, velocity, gate, ties, explicit rests, divisor, smoothing, cutoff and delay time anchors | Events and gates use 24 virtual ticks per step. An absent event lets the previous gate count down. An explicit rest ends it. |
| Monotribe | One to eight ordered active positions for each drum part. Values are illustrative levels from 0 to 127. | Zero uses time. Skipping a position shortens that list. Original pad identities, synth, rolls and intermediate strikes need separate evidence. |

The [codec](volca.py) stores the original score. Playback tables alone discard skipped Bass notes. Reopened virtual processors are stopped with no held notes, external clock enabled and timeout off. The browser shows 64 positions starting from the beginning at a fixed 120 BPM, regardless of capture metadata. It supports 1–24 scored patterns without listed gaps per page and selects one per model at a time. The page embeds the draft, including private titles and filenames. Keep it private.

## Attach evidence without modifying originals

A personal performance could have this media field. Keep separate incoming and outgoing tracks. The [recall checklist](../recovery/recall.md) explains why they matter even with matching note lists.

```json
{
  "audio": "take.wav",
  "midi_in": "from-daw.mid",
  "midi_out": "from-keys.mid",
  "timing": "events.csv",
  "panel": "controls.jpg"
}
```

Use only the roles you have. Keep files directly inside the chosen folder. Use simple filenames beginning with an ASCII letter or digit, without paths. Supply the folder explicitly when packing or verifying. A performance with no capture must list a gap. See [the timing comparison](../recovery/timing.md) for a way to examine two normalized logs.

```console
python -m librarian pack backups/session/take.revival.json backups/session/take.vlib --media backups/session/media
python -m librarian verify backups/session/take.vlib --media backups/session/media
```

**Keep the original files separately.** A `.vlib` contains the catalog and byte lengths and SHA-256 values of named files. Verification checks those bytes without interpreting the formats. The internal checksum covers the index in sorted, compact UTF-8 JSON. Keep a protected copy for comparison. A new checksum can be generated after an edit, so it cannot establish authorship or physical recall.

Drafts and packed files are limited to 4 MiB each. The Python reader rejects unknown fields, duplicate JSON keys and unsupported format versions. For version 1 records, compare uses IDs, ignores record order and compares stored fingerprints without rereading media. Exit statuses are 0 for success or equal records, 1 for changes and 2 for an error.

This is an offline preservation aid. It cannot read or write native memories, a firmware image or a device backup. See [recovery research](../recovery/independent.md) for the separate hardware problem.
