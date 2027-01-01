"""Build a repeatable offline Studio ZIP from a fixed set of public files."""

from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
from zipfile import ZIP_STORED, ZipFile, ZipInfo

from . import bundle


ROOT = Path(__file__).resolve().parents[1]
VERSION = "2.51.0"
PUBLIC = VERSION.removesuffix(".0")
DEST = ROOT / f"build/releases/studio-{PUBLIC}"
NAME = f"Volca-Revival-Studio-{PUBLIC}-portable"
SOURCE = f"https://github.com/fantuz/KORG-VOLCA-revival/blob/studio-v{VERSION}/"
SITE = "https://fantuz.github.io/KORG-VOLCA-revival/"
COMPANIONS = ("restore.html", "keys.html", "fm.html", "replay.html", "monotribe.html", "solo.html", "bass.html", "keys-solo.html", "beats.html", "kick-solo.html", "nubass.html", "drum.html", "fm-solo.html")
DOCS = {
    **{"docs/" + name: name for name in COMPANIONS},
    "workstation/native.md": "native.md",
    "workstation/ribbon-relay.png": "ribbon-relay.png",
    "monotribe/calibration.md": "calibration.md",
    "monotribe/studio.md": "monotribe-studio.md",
    "monotribe/scenes.md": "monotribe-scenes.md",
    "recovery/monotribe_original.md": "monotribe-original.md",
    "workstation/mac-timing-2.31.md": "mac-timing-2.31.md",
    "workstation/guide-2.51.md": "guide-2.51.md",
    "workstation/guide-2.50.md": "guide-2.50.md",
    "workstation/guide-2.49.md": "guide-2.49.md",
    "workstation/guide-2.48.md": "guide-2.48.md",
    "workstation/guide-2.47.md": "guide-2.47.md",
    "workstation/guide-2.46.md": "guide-2.46.md",
    "workstation/guide-2.45.md": "guide-2.45.md",
    "workstation/guide-2.44.md": "guide-2.44.md",
    "workstation/guide-2.43.md": "guide-2.43.md",
    "workstation/guide-2.42.md": "guide-2.42.md",
    "workstation/guide-2.41.md": "guide-2.41.md",
    "workstation/guide-2.40.md": "guide-2.40.md",
    "workstation/guide-2.39.md": "guide-2.39.md",
    "workstation/guide-2.38.md": "guide-2.38.md",
    "workstation/guide-2.37.md": "guide-2.37.md",
    "workstation/guide-2.36.md": "guide-2.36.md",
    "workstation/guide-2.35.md": "guide-2.35.md",
    "workstation/guide-2.34.md": "guide-2.34.md",
    "workstation/guide-2.33.md": "guide-2.33.md",
    "workstation/guide-2.32.md": "guide-2.32.md",
    "workstation/guide-2.31.md": "guide-2.31.md",
    "workstation/ranges-2.31.png": "ranges-2.31.png",
    "workstation/ranges-2.31.json": "ranges-2.31.json",
    "workstation/mac-timing-2.30.md": "mac-timing-2.30.md",
    "workstation/guide-2.30.md": "guide-2.30.md",
    "workstation/compare-2.30.png": "compare-2.30.png",
    "workstation/mac-timing-2.29.md": "mac-timing-2.29.md",
    "workstation/guide-2.29.md": "guide-2.29.md",
    "workstation/active-step-2.29.png": "active-step-2.29.png",
    "workstation/mac-timing-2.28.md": "mac-timing-2.28.md",
    "recovery/monotribe_scenes.md": "monotribe-recovery.md",
    "workstation/scene-take-2.28.png": "scene-take-2.28.png",
    "workstation/guide-2.28.md": "guide-2.28.md",
    "workstation/mac-timing-2.27.md": "mac-timing-2.27.md",
    "monotribe/overdub.md": "monotribe-overdub.md",
    "recovery/migration.md": "migration.md",
    "recovery/inspection.md": "inspection.md",
    "recovery/archive_history.md": "archive_history.md",
    "recovery/archive_compare.md": "archive_compare.md",
    "recovery/tribe_sync.md": "tribe_sync.md",
    "workstation/routing_checks.md": "routing_checks.md",
    "docs/studio-2.7/Windows-2.6-vs-2.7.json": "Windows-2.6-vs-2.7.json",
    "docs/studio-2.7/Hosted-2.6-vs-2.7.json": "Hosted-2.6-vs-2.7.json",
    "docs/studio-2.7/Repeat-2.6-vs-2.7.json": "Repeat-2.6-vs-2.7.json",
    "docs/studio-2.6/Windows-2.5-vs-2.6.json": "Windows-2.5-vs-2.6.json",
    "docs/studio-2.6/Hosted-2.5-vs-2.6.json": "Hosted-2.5-vs-2.6.json",
    "docs/studio-2.6/Repeat-2.5-vs-2.6.json": "Repeat-2.5-vs-2.6.json",
    "docs/Studio-2.5-rolls.json": "Studio-2.5-rolls.json",
    "recovery/check_history.py": "check_history.py",
    "docs/Studio-2.4-matched.json": "Studio-2.4-matched.json",
    "docs/Studio-2.3-order.json": "Studio-2.3-order.json",
    "recovery/record_compare.md": "record_compare.md",
    "workstation/timing_compare.md": "timing_compare.md",
    "docs/Controller-study.mid": "Controller-study.mid",
    "docs/Studio-2.1-timing.json": "Studio-2.1-timing.json",
    "docs/Studio-2.2-timing.json": "Studio-2.2-timing.json",
    "recovery/protected.md": "protected.md",
    "recovery/open_backup.py": "open_backup.py",
    "recovery/bass_keys_records.md": "bass_keys_records.md",
    "workstation/automation.md": "automation.md",
    "workstation/intel.md": "intel.md",
    "recovery/crash.md": "crash.md",
    "recovery/instrument_records.md": "instrument_records.md",
    "workstation/load.md": "load.md",
    "recovery/transaction.md": "transaction.md",
    "recovery/fm_takes.md": "fm_takes.md",
    "recovery/preservation_review.md": "preservation_review.md",
    "recovery/rollback_evidence.md": "rollback_evidence.md",
    "workstation/stall-recovery.md": "stall-recovery.md",
    "recovery/librarian.md": "librarian.md",
    "recovery/coverage_map.md": "coverage_map.md",
    "recovery/restore_previews.md": "restore_previews.md",
    "recovery/fm_slots.md": "fm_slots.md",
    "recovery/rehearsal.md": "virtual-restore.md",
    "recovery/restore_evidence.md": "restore_evidence.md",
    "firmware/keys_variant.md": "keys_variant.md",
    "workstation/README.md": "README.md",
    "workstation/distribution.md": "distribution.md",
    "workstation/midi.md": "midi.md",
    "workstation/loopback.md": "loopback.md",
    "workstation/live.md": "live.md",
    "workstation/live.png": "live.png",
    "workstation/samples.md": "samples.md",
    "workstation/synth.md": "synth.md",
    "workstation/kit.png": "kit.png",
    "workstation/fm.png": "fm.png",
    "workstation/modular.png": "modular.png",
    "workstation/voices.md": "voices.md",
    "workstation/voices.png": "voices.png",
    "workstation/devices.md": "devices.md",
    "workstation/maps.md": "maps.md",
    "workstation/preflight.md": "preflight.md",
    "workstation/benchmark.md": "benchmark.md",
    "docs/studio-2.8/Intel-2.7-vs-2.8.json": "Intel-2.7-vs-2.8.json",
    "docs/studio-2.8/Windows-2.7-vs-2.8.json": "Windows-2.7-vs-2.8.json",
    "docs/studio-2.8/Hosted-2.7-vs-2.8.json": "Hosted-2.7-vs-2.8.json",
    "docs/studio-2.8/Repeat-2.7-vs-2.8.json": "Repeat-2.7-vs-2.8.json",
    "docs/studio-2.9/Hosted-2.8-vs-2.9.json": "Hosted-2.8-vs-2.9.json",
    "docs/studio-2.9/Intel-2.8-vs-2.9.json": "Intel-2.8-vs-2.9.json",
    "docs/studio-2.9/Intel-repeat-2.8-vs-2.9.json": "Intel-repeat-2.8-vs-2.9.json",
    "docs/studio-2.9/Repeat-2.8-vs-2.9.json": "Repeat-2.8-vs-2.9.json",
    "docs/studio-2.9/Windows-2.8-vs-2.9.json": "Windows-2.8-vs-2.9.json",
    "docs/studio-2.10/Hosted-2.9-vs-2.10.json": "Hosted-2.9-vs-2.10.json",
    "docs/studio-2.10/Intel-2.9-vs-2.10.json": "Intel-2.9-vs-2.10.json",
    "docs/studio-2.10/Intel-repeat-2.9-vs-2.10.json": "Intel-repeat-2.9-vs-2.10.json",
    "docs/studio-2.10/Repeat-2.9-vs-2.10.json": "Repeat-2.9-vs-2.10.json",
    "docs/studio-2.10/Windows-2.9-vs-2.10.json": "Windows-2.9-vs-2.10.json",
    "docs/studio-2.10/Rehearsal-2.10.json": "Rehearsal-2.10.json",
    "workstation/audio-recovery.md": "audio-recovery.md",
    "workstation/live-edits.md": "live-edits.md",
    "recovery/record_reconciliation.md": "record_reconciliation.md",
    "docs/studio-2.11/Intel-2.10-vs-2.11.json": "Intel-2.10-vs-2.11.json",
    "docs/studio-2.11/Intel-repeat-2.10-vs-2.11.json": "Intel-repeat-2.10-vs-2.11.json",
    "docs/studio-2.11/Repeat-2.10-vs-2.11.json": "Repeat-2.10-vs-2.11.json",
    "docs/studio-2.11/Hosted-2.10-vs-2.11.json": "Hosted-2.10-vs-2.11.json",
    "docs/studio-2.11/Windows-2.10-vs-2.11.json": "Windows-2.10-vs-2.11.json",
    "docs/studio-2.11/Rehearsal-2.11.json": "Rehearsal-2.11.json",
    "docs/studio-2.12/Intel-2.11-vs-2.12.json": "Intel-2.11-vs-2.12.json",
    "docs/studio-2.12/Intel-repeat-2.11-vs-2.12.json": "Intel-repeat-2.11-vs-2.12.json",
    "docs/studio-2.12/Repeat-2.11-vs-2.12.json": "Repeat-2.11-vs-2.12.json",
    "docs/studio-2.12/Hosted-2.11-vs-2.12.json": "Hosted-2.11-vs-2.12.json",
    "docs/studio-2.12/Windows-2.11-vs-2.12.json": "Windows-2.11-vs-2.12.json",
    "docs/studio-2.12/Rehearsal-2.12.json": "Rehearsal-2.12.json",
    "workstation/partial-clock.md": "partial-clock.md",
    "workstation/midi-wake.md": "midi-wake.md",
    "workstation/edit-feedback.md": "edit-feedback.md",
    "recovery/byte_comparison.md": "byte_comparison.md",
    "docs/studio-2.13/Windows-2.12-vs-2.13.json": "Windows-2.12-vs-2.13.json",
    "docs/studio-2.13/Intel-2.12-vs-2.13.json": "Intel-2.12-vs-2.13.json",
    "docs/studio-2.13/Intel-repeat-2.12-vs-2.13.json": "Intel-repeat-2.12-vs-2.13.json",
    "docs/studio-2.13/Hosted-2.12-vs-2.13.json": "Hosted-2.12-vs-2.13.json",
    "docs/studio-2.13/Repeat-2.12-vs-2.13.json": "Repeat-2.12-vs-2.13.json",
    "docs/studio-2.13/Rehearsal-2.13.json": "Rehearsal-2.13.json",
    "docs/studio-2.17/Windows-2.16-vs-2.17.json": "Windows-2.16-vs-2.17.json",
    "docs/studio-2.17/Edge-repeat-2.16-vs-2.17.json": "Edge-repeat-2.16-vs-2.17.json",
    "docs/studio-2.17/Intel-2.16-vs-2.17.json": "Intel-2.16-vs-2.17.json",
    "docs/studio-2.17/Intel-repeat-2.16-vs-2.17.json": "Intel-repeat-2.16-vs-2.17.json",
    "docs/studio-2.17/Hosted-2.16-vs-2.17.json": "Hosted-2.16-vs-2.17.json",
    "docs/studio-2.17/Repeat-2.16-vs-2.17.json": "Repeat-2.16-vs-2.17.json",
    "docs/studio-2.17/Rehearsal-2.17.json": "Rehearsal-2.17.json",
    "docs/studio-2.18/Windows-2.17-vs-2.18.json": "Windows-2.17-vs-2.18.json",
    "docs/studio-2.18/Edge-repeat-2.17-vs-2.18.json": "Edge-repeat-2.17-vs-2.18.json",
    "docs/studio-2.18/Intel-2.17-vs-2.18.json": "Intel-2.17-vs-2.18.json",
    "docs/studio-2.18/Intel-repeat-2.17-vs-2.18.json": "Intel-repeat-2.17-vs-2.18.json",
    "docs/studio-2.18/Hosted-2.17-vs-2.18.json": "Hosted-2.17-vs-2.18.json",
    "docs/studio-2.18/Repeat-2.17-vs-2.18.json": "Repeat-2.17-vs-2.18.json",
    "docs/studio-2.18/Rehearsal-2.18.json": "Rehearsal-2.18.json",
    "docs/studio-2.19/Hosted-2.18-vs-2.19.json": "Hosted-2.18-vs-2.19.json",
    "docs/studio-2.19/Repeat-2.18-vs-2.19.json": "Repeat-2.18-vs-2.19.json",
    "docs/studio-2.19/Rehearsal-2.19.json": "Rehearsal-2.19.json",
    "docs/studio-2.19/Partial-macOS-26-1.json": "Partial-macOS-26-1.json",
    "docs/studio-2.19/Partial-macOS-26-2.json": "Partial-macOS-26-2.json",
    "workstation/phase-recovery.md": "phase-recovery.md",
    "workstation/sparse-opening.md": "sparse-opening.md",
    "workstation/chord-preparation.md": "chord-preparation.md",
    "workstation/probe-spacing.md": "probe-spacing.md",
    "recovery/range_sources.md": "range_sources.md",
    "recovery/coverage-2.25.md": "coverage-2.25.md",
    "docs/studio-2.15/Windows-2.14-vs-2.15.json": "Windows-2.14-vs-2.15.json",
    "docs/studio-2.15/Intel-2.14-vs-2.15.json": "Intel-2.14-vs-2.15.json",
    "docs/studio-2.15/Intel-repeat-2.14-vs-2.15.json": "Intel-repeat-2.14-vs-2.15.json",
    "docs/studio-2.15/Hosted-2.14-vs-2.15.json": "Hosted-2.14-vs-2.15.json",
    "docs/studio-2.15/Repeat-2.14-vs-2.15.json": "Repeat-2.14-vs-2.15.json",
    "docs/studio-2.15/Rehearsal-2.15.json": "Rehearsal-2.15.json",
    "workstation/warm-start.md": "warm-start.md",
    "recovery/collections_review.md": "collections_review.md",
    "docs/studio-2.14/Windows-2.13-vs-2.14.json": "Windows-2.13-vs-2.14.json",
    "docs/studio-2.14/Intel-2.13-vs-2.14.json": "Intel-2.13-vs-2.14.json",
    "docs/studio-2.14/Intel-repeat-2.13-vs-2.14.json": "Intel-repeat-2.13-vs-2.14.json",
    "docs/studio-2.14/Hosted-2.13-vs-2.14.json": "Hosted-2.13-vs-2.14.json",
    "docs/studio-2.14/Repeat-2.13-vs-2.14.json": "Repeat-2.13-vs-2.14.json",
    "docs/studio-2.14/Rehearsal-2.14.json": "Rehearsal-2.14.json",
    "docs/studio-2.14/Partial-macOS-15.json": "Partial-macOS-15.json",
    "workstation/live-start.md": "live-start.md",
    "recovery/acquisitions.md": "acquisitions.md",
    "workstation/output-check.md": "output-check.md",
    "workstation/queued-phrases.md": "queued-phrases.md",
    "recovery/coverage_compare.md": "coverage_compare.md",
    "workstation/late-additions.md": "late-additions.md",
    "workstation/clock-stability.md": "clock-stability.md",
    "workstation/reconnect.md": "reconnect.md",
    "recovery/coverage_review.md": "coverage_review.md",
    "workstation/startup.md": "startup.md",
    "workstation/long-rehearsal.md": "long-rehearsal.md",
    "recovery/board_records.md": "board_records.md",
    "workstation/first-audio.md": "first-audio.md",
    "workstation/stalls-2.9.md": "stalls-2.9.md",
    "recovery/service_history.md": "service_history.md",
    "desktop/install_check.md": "install_check.md",
    "workstation/stage.md": "stage.md",
    "workstation/repeat.md": "repeat.md",
    "workstation/latency.md": "latency.md",
    "workstation/comparison.md": "comparison.md",
    "workstation/rendering.md": "rendering.md",
    "workstation/lmms.md": "lmms.md",
    "workstation/reaper-7.86.txt": "reaper-7.86.txt",
    "workstation/hosts.md": "hosts.md",
    "workstation/history.md": "history.md",
    "workstation/beatgrid.md": "beatgrid.md",
    "workstation/rehearsal.md": "rehearsal.md",
    "workstation/rehearsal.png": "rehearsal.png",
    "workstation/setlist.md": "setlist.md",
    "workstation/setlist.png": "setlist.png",
    "workstation/pad.md": "pad.md",
    "workstation/pad.png": "pad.png",
    "workstation/timing.md": "timing.md",
    "workstation/timing-editor.png": "timing-editor.png",
    "NOTICE.md": "NOTICE.md",
    "LICENSE": "LICENSE.txt",
}
START = f"""Volca Revival Studio {PUBLIC} Web

Extract this entire folder. Open studio.html in a current desktop browser.
Press Play to hear Night Transit. Use Save project to keep an editable copy.
If autosave pauses, download the stored draft too before replacing it.
Stop playback and choose Librarian. See librarian.md for private backups,
coverage_map.md for missing records and fm_slots.md for FM sound links.
See restore_previews.md before restoring. Save the backup and its SHA-256
separately. Recent backups and the single undo point stay in this tab only.
See transaction.md for Test rollback, fm_takes.md for private performance
notes and stall-recovery.md for timing during dense passages.
Try Controller-study.mid via MIDI > Automation > Import MIDI CCs.
Compare Studio-2.1-timing.json and Studio-2.2-timing.json in MIDI > Timing.
See timing_compare.md to compare the earlier Intel Mac measurements or
load Studio-2.3-order.json for repeated pairs split by playback order.
Review a set before a show with routing_checks.md. For range merges see automation.md.
Try a minute with long-rehearsal.md. See startup.md and board_records.md.
Read live-edits.md, audio-recovery.md and record_reconciliation.md.
Compare your audio buffer with output-check.md. See queued-phrases.md and
coverage_compare.md for live edits and reviewing two readback records.
Read late-additions.md, reconnect.md, clock-stability.md and coverage_review.md.
Open Windows-2.10-vs-2.11.json in the timing comparison to review older starts.
Read first-audio.md, stalls-2.9.md and install_check.md.
Try Repeat-2.7-vs-2.8.json for the Intel Mac roll on step 56.
Try Hosted-2.6-vs-2.7.json to compare first attacks and timer gaps.
Try Windows-2.5-vs-2.6.json to compare roll starts across releases.
Use Hosted-2.5-vs-2.6.json and Repeat-2.5-vs-2.6.json for larger studies.
Use Studio-2.5-rolls.json with timing_compare.md for roll timing.
See archive_compare.md for two backups and tribe_sync.md for a pair of Monotribes.
Use Studio-2.4-matched.json to try matched comparisons across versions.
See inspection.md to check a backup without opening it in the library.
See archive_history.md to verify a set of files here or with check_history.py.
See migration.md for passphrase changes and record_compare.md to compare
the same unit over time for Bass, Keys, Kick, Beats and both Monotribes.
See protected.md for encrypted backups, independent verification with
open_backup.py and selective restore. Save the passphrase separately.
See automation.md for MIDI preview presets and two-take comparison.
See intel.md for sustained timing checks and bass_keys_records.md for patterns.
See crash.md to keep two optional recovery points in this profile.
See instrument_records.md for Kick, Beats and each Monotribe.
Compare performance under sustained load with load.md.

Open keys-solo.html or beats.html to capture up to eight bars. Use Compare take to add the second instrument and edit control points. Place and repeat bars, edit ranges and play VOLCA FM Solo in studio.html. Record FM takes, save multiple Keys and BEATS takes and render with a lead-in. See guide-2.48.md. Open MIDI Rack or Kick Solo in studio.html to play seven parts and learn controller assignments. See guide-2.49.md. Open MIDI Rack to record nine instruments. Play Kick, NuBass or Drum Solo from their own pages. See guide-2.50.md. Open fm-solo.html for the independent FM panel. For Rack placements and split Drum input see guide-2.51.md.
Open bass.html or solo.html to play VOLCA Bass or MONOTRIBE with a MIDI keyboard, ribbon or computer keys. See guide-2.41.md for both instruments.
Open monotribe.html for MONOTRIBE Live. In Studio choose Try Ribbon Relay,
then Monotribes and Live original to audition the source or export its WAV.
Open monotribe.html and choose Try scene take, then Replay take.
For recording and recovery, see guide-2.28.md and monotribe-recovery.md.
See guide-2.40.md for multiple sets, private record checks and opening timing. See guide-2.39.md for a full set rehearsal and MIDI reconnection. See guide-2.38.md for selective rehearsal and clock loss. See guide-2.37.md for overlapping recordings, MIDI Stop and timing activity. See guide-2.36.md for clock and release diagnostics, Windows rollback and preservation. See guide-2.35.md for scene changes and reconnecting MIDI. See guide-2.34.md for the output monitor, scene deadlines and MIDI releases. See guide-2.33.md for warm starts, sync and timeline comparisons. See guide-2.32.md for Play, clock history and save evidence. See guide-2.31.md for recording timelines and mac-timing-2.31.md for startup and clock checks.
Open restore.html for a virtual rehearsal, fm.html to check stock file
identities, keys.html to compare motion and replay.html to inspect timing.
These separate examples work offline. No instrument is accessed.

Choose Set lists > Try Evening set to see all three songs. Load one and play.
Use Open to reopen a saved set. Save your draft before loading a song.
Try A/B loop and Metronome with rehearsal.md, prepare a show with setlist.md
or play a synth with pad.md. Save set lists and audio takes separately.
Change Speed in A/B loop and move the start with Prev beat and Next beat.
Export CSV in Set lists shares the running order at original project tempos.
Open Arrange to tap a tempo, change meter or start on a step. See timing.md.
For a 4/4 WAV and beat markers, see beatgrid.md. See history.md for changes.
Try Prism Circuit. See samples.md and synth.md before sharing audio.
Read README.md for the controls and distribution.md for checksums and limits.
For a DAW choose Sequence only or a DAW ZIP. See midi.md and rendering.md.
Read lmms.md before opening a session. Try the local check in loopback.md.

The browser supplies the runtime. No installer or instrument is required.
MIDI files work offline. Use current desktop Chrome or Edge for live MIDI.
See live.md for controllers and OpenTheremin Bridge, devices.md for instruments
and latency.md for the three scheduling choices. Try MIDI > Timing.
See maps.md and preflight.md to split MIDI destinations. Use MIDI > Timing >
Compare timing to measure a pair. See repeat.md, stage.md and benchmark.md.
Leave ports disconnected for software-only playback. Project MIDI can contain
the whole project and its notes. Check personal details before sharing.

This independent project includes no KORG firmware or hardware updater.
"""


def digest(raw):
    return sha256(raw).hexdigest()


def checksums(files):
    return "".join(f"{digest(raw)}  {name}\n" for name, raw in sorted(files.items())).encode()


def document(source):
    """Keep packaged links local. Point other source links at the public checkout."""
    if source.endswith((".png", ".mid")):
        return (ROOT / source).read_bytes()
    text = (ROOT / source).read_text(encoding="utf-8")
    local = {**DOCS, "studio.html": "studio.html", "workstation/index.html": "studio.html"}
    site_links = {SITE + name: name for name in COMPANIONS}
    for name in ("solo.html","monotribe.html"):
        site_links[SITE + name + "?finish=yellow"] = name + "?finish=yellow"
    site_links[SITE + "monotribe.html#scenes"] = "monotribe.html#scenes"
    site_links[SITE + "#librarian"] = "studio.html#librarian"
    if source.endswith(".html"):
        # The Pages root is the editor. Point the companion navigation there
        # explicitly so these links still work after extracting the ZIP.
        site_links.update({SITE: "studio.html", "./": "studio.html", "./#librarian": "studio.html#librarian"})
        for path, target in local.items():
            site_links["https://github.com/fantuz/KORG-VOLCA-revival/blob/main/" + path] = target
        return re.sub(r'href="([^"]+)"', lambda m: 'href="' + site_links.get(m[1], m[1]) + '"', text).encode()
    for mode in ("midi-rack", "kick-solo", "fm-solo"):
        site_links[SITE + "?" + mode] = "studio.html?" + mode
    if not source.endswith(".md"):
        return text.encode()

    def link(match):
        href = match[1]
        if href in site_links:
            return "](" + site_links[href] + ")"
        if href.startswith(("#", "https://", "http://", "mailto:")):
            return match[0]
        name, sep, anchor = href.partition("#")
        path = posixpath.normpath(str(PurePosixPath(source).parent / name))
        return "](" + local.get(path, SOURCE + path) + sep + anchor + ")"

    return re.sub(r"\]\(([^()\s]+)\)", link, text).encode()


def payload():
    page = bundle.PAGE.read_text(encoding="utf-8")
    if (page != bundle.render() or "volca-revival/project-2" not in page
            or f"<title>Volca Revival Studio {PUBLIC}</title>" not in page
            or 'id="openPreserve"' not in page):
        raise ValueError("Regenerate studio.html with python -m workstation.bundle")
    files = {name: document(source) for source, name in DOCS.items()}
    files["studio.html"] = page.encode()
    files["START-HERE.txt"] = START.encode()
    manifest = {
        "name": "Volca Revival Studio",
        "version": VERSION,
        "kind": "offline-html",
        "entrypoint": "studio.html",
        "runtime": "User-supplied desktop browser",
        "files": {name: {"bytes": len(raw), "sha256": digest(raw)} for name, raw in files.items()},
    }
    files["manifest.json"] = (json.dumps(manifest, indent=2, sort_keys=True) + "\n").encode()
    files["SHA256SUMS.txt"] = checksums(files)
    return files


def archive(files):
    # Store verbatim to avoid compression differences across zlib versions.
    stream = BytesIO()
    with ZipFile(stream, "w") as out:
        for name, raw in sorted(files.items()):
            entry = ZipInfo(f"{NAME}/{name}", (2026, 12, 15, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            out.writestr(entry, raw, compress_type=ZIP_STORED)
    with ZipFile(stream) as check:
        if check.testzip() or len(check.namelist()) != len(files):
            raise ValueError("Studio archive verification failed")
        for name, raw in files.items():
            if check.read(f"{NAME}/{name}") != raw:
                raise ValueError(f"Studio archive mismatch for {name}")
    return stream.getvalue()


def main():
    raw = archive(payload())
    folder = DEST / digest(raw)
    if folder.resolve() != folder:
        raise ValueError("Refusing redirected build directory")
    folder.mkdir(parents=True, exist_ok=True)
    files = {NAME + ".zip": raw}
    files["SHA256SUMS.txt"] = checksums(files)
    for name, data in files.items():
        target = folder / name
        if target.is_symlink() or (target.exists() and target.read_bytes() != data):
            raise FileExistsError(f"Unexpected existing asset at {target}")
    for name, data in files.items():
        target = folder / name
        if not target.exists():
            with target.open("xb") as handle:
                handle.write(data)
        if target.read_bytes() != data:
            raise ValueError(f"Readback failed for {name}")
        print(target.relative_to(ROOT))
    print(checksums({NAME + ".zip": raw}).decode().strip())


if __name__ == "__main__":
    main()
