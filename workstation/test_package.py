"""Check Studio release contents in memory, without producing release files."""

from hashlib import sha256
from io import BytesIO
import json
import re
import unittest
from unittest.mock import patch
from zipfile import ZipFile

from . import bundle, package


class PackageTests(unittest.TestCase):
    def test_portable_content_and_reproducible_archive(self):
        payload = package.payload()
        raw = package.archive(payload)
        self.assertEqual(raw, package.archive(dict(reversed(payload.items()))))
        with ZipFile(BytesIO(raw)) as archive:
            self.assertEqual(archive.namelist(), sorted(
                package.NAME + "/" + name for name in (
                    "START-HERE.txt", "studio.html",
                    "Hosted-2.18-vs-2.19.json", "Repeat-2.18-vs-2.19.json", "Rehearsal-2.19.json", "Partial-macOS-26-1.json", "Partial-macOS-26-2.json", "phase-recovery.md",
                    "Hosted-2.8-vs-2.9.json", "Intel-2.8-vs-2.9.json", "Intel-repeat-2.8-vs-2.9.json", "Repeat-2.8-vs-2.9.json", "Windows-2.8-vs-2.9.json", "startup.md", "long-rehearsal.md", "board_records.md",
                    "Hosted-2.9-vs-2.10.json", "Intel-2.9-vs-2.10.json", "Intel-repeat-2.9-vs-2.10.json", "Repeat-2.9-vs-2.10.json", "Windows-2.9-vs-2.10.json", "Rehearsal-2.10.json", "audio-recovery.md", "live-edits.md", "record_reconciliation.md",
                    "Windows-2.17-vs-2.18.json", "Edge-repeat-2.17-vs-2.18.json", "Intel-2.17-vs-2.18.json", "Intel-repeat-2.17-vs-2.18.json", "Hosted-2.17-vs-2.18.json", "Repeat-2.17-vs-2.18.json", "Rehearsal-2.18.json", "sparse-opening.md",
                    "Windows-2.16-vs-2.17.json", "Edge-repeat-2.16-vs-2.17.json", "Intel-2.16-vs-2.17.json", "Intel-repeat-2.16-vs-2.17.json", "Hosted-2.16-vs-2.17.json", "Repeat-2.16-vs-2.17.json", "Rehearsal-2.17.json", "chord-preparation.md", "probe-spacing.md", "range_sources.md", "coverage-2.25.md",
                    "Windows-2.14-vs-2.15.json", "Intel-2.14-vs-2.15.json", "Intel-repeat-2.14-vs-2.15.json", "Hosted-2.14-vs-2.15.json", "Repeat-2.14-vs-2.15.json", "Rehearsal-2.15.json", "warm-start.md", "collections_review.md",
                    "Windows-2.13-vs-2.14.json", "Intel-2.13-vs-2.14.json", "Intel-repeat-2.13-vs-2.14.json", "Hosted-2.13-vs-2.14.json", "Repeat-2.13-vs-2.14.json", "Rehearsal-2.14.json", "Partial-macOS-15.json", "live-start.md", "acquisitions.md",
                    "partial-clock.md", "midi-wake.md", "edit-feedback.md", "byte_comparison.md", "Windows-2.12-vs-2.13.json", "Intel-2.12-vs-2.13.json", "Intel-repeat-2.12-vs-2.13.json", "Hosted-2.12-vs-2.13.json", "Repeat-2.12-vs-2.13.json", "Rehearsal-2.13.json",
                    "Intel-2.11-vs-2.12.json", "Intel-repeat-2.11-vs-2.12.json", "Repeat-2.11-vs-2.12.json", "Hosted-2.11-vs-2.12.json", "Windows-2.11-vs-2.12.json", "Rehearsal-2.12.json", "output-check.md", "queued-phrases.md", "coverage_compare.md",
                    "Intel-2.10-vs-2.11.json", "Intel-repeat-2.10-vs-2.11.json", "Repeat-2.10-vs-2.11.json", "Hosted-2.10-vs-2.11.json", "Windows-2.10-vs-2.11.json", "Rehearsal-2.11.json", "late-additions.md", "clock-stability.md", "reconnect.md", "coverage_review.md",
                    "Intel-2.7-vs-2.8.json", "Windows-2.7-vs-2.8.json", "Hosted-2.7-vs-2.8.json", "Repeat-2.7-vs-2.8.json", "first-audio.md", "stalls-2.9.md", "service_history.md", "install_check.md", "README.md", "distribution.md",
                    "restore.html", "keys.html", "fm.html", "replay.html", "monotribe.html", "solo.html", "bass.html", "keys-solo.html", "beats.html", "kick-solo.html", "nubass.html", "drum.html", "fm-solo.html",
                    "native.md", "ribbon-relay.png", "monotribe-scenes.md", "monotribe-original.md", "mac-timing-2.27.md", "mac-timing-2.28.md", "mac-timing-2.29.md", "guide-2.29.md", "active-step-2.29.png",
                    "guide-2.51.md", "guide-2.50.md", "guide-2.49.md", "guide-2.48.md", "guide-2.47.md", "guide-2.46.md", "guide-2.45.md", "guide-2.44.md", "guide-2.43.md", "guide-2.42.md", "guide-2.41.md", "guide-2.40.md", "guide-2.39.md", "guide-2.38.md", "guide-2.37.md", "guide-2.36.md", "guide-2.35.md", "guide-2.34.md", "guide-2.33.md", "guide-2.32.md", "guide-2.31.md", "ranges-2.31.png", "ranges-2.31.json", "mac-timing-2.31.md",
                    "guide-2.30.md", "compare-2.30.png", "mac-timing-2.30.md",
                    "monotribe-recovery.md", "guide-2.28.md", "scene-take-2.28.png", "calibration.md", "monotribe-studio.md", "monotribe-overdub.md",
                    "migration.md", "inspection.md", "archive_history.md", "record_compare.md", "timing_compare.md", "Controller-study.mid",
                    "archive_compare.md", "tribe_sync.md", "routing_checks.md", "Studio-2.5-rolls.json",
                    "Windows-2.6-vs-2.7.json", "Hosted-2.6-vs-2.7.json", "Repeat-2.6-vs-2.7.json",
                    "Windows-2.5-vs-2.6.json", "Hosted-2.5-vs-2.6.json", "Repeat-2.5-vs-2.6.json",
                    "check_history.py", "Studio-2.4-matched.json", "Studio-2.3-order.json", "Studio-2.1-timing.json", "Studio-2.2-timing.json", "protected.md", "open_backup.py", "automation.md", "intel.md", "bass_keys_records.md",
                    "crash.md", "instrument_records.md", "load.md",
                    "transaction.md", "fm_takes.md", "preservation_review.md", "rollback_evidence.md", "stall-recovery.md",
                    "librarian.md", "coverage_map.md", "fm_slots.md", "virtual-restore.md",
                    "restore_evidence.md", "keys_variant.md", "restore_previews.md",
                    "LICENSE.txt", "NOTICE.md", "manifest.json", "SHA256SUMS.txt",
                    "maps.md", "preflight.md", "benchmark.md", "stage.md", "repeat.md", "live.md", "live.png", "latency.md", "devices.md", "voices.md", "voices.png",
                    "kit.png", "fm.png", "modular.png", "samples.md", "synth.md", "comparison.md",
                    "loopback.md", "midi.md", "rendering.md", "lmms.md", "timing.md",
                    "rehearsal.md", "rehearsal.png", "setlist.md", "setlist.png", "pad.md", "pad.png",
                    "timing-editor.png", "reaper-7.86.txt", "hosts.md", "history.md", "beatgrid.md")))
            self.assertEqual(archive.read(package.NAME + "/studio.html"), bundle.render().encode())
        self.assertIn(b"MIT License", payload["LICENSE.txt"])
        self.assertIn(b"](monotribe.html#scenes)", payload["guide-2.28.md"])
        modes = {"midi-rack", "kick-solo", "fm-solo"}
        for mode in modes:
            self.assertIn(f"](studio.html?{mode})".encode(), payload["guide-2.49.md"])
        for name in (entry for entry in payload if entry.endswith(".md")):
            for url in re.findall(r"\]\(([^)]+)\)", payload[name].decode()):
                if not url.startswith(("https://", "#")):
                    path, query, mode = url.partition("#")[0].partition("?")
                    if query:
                        if mode == "finish=yellow":
                            self.assertIn(path, {"solo.html","monotribe.html"})
                        else:
                            self.assertEqual(path, "studio.html")
                            self.assertIn(mode, modes)
                    self.assertIn(path, payload.keys(), msg=f"{name} links to missing {path}")

    def test_companion_navigation_works_after_extraction(self):
        payload = package.payload()
        for name in package.COMPANIONS:
            with self.subTest(name=name):
                # A self-contained empty tab icon is not a navigation target.
                page = payload[name].decode().replace('<link rel="icon" href="data:,">', '')
                links = re.findall(r'href="([^"]+)"', page)
                self.assertIn("studio.html", links)
                for link in links:
                    if not link.startswith(("https://", "#")):
                        self.assertIn(link.partition("#")[0], list(payload))
        for kind, title in (("fm", "FM"), ("kick", "Kick"), ("nubass", "NuBass"), ("drum", "Drum")):
            name = kind + ("-solo" if kind in ("kick", "fm") else "") + ".html"
            self.assertEqual((bundle.SITE.parent / name).read_text(encoding="utf-8"), bundle.player(kind, title))
        self.assertIn(b'href="studio.html#librarian"', payload["fm.html"])
        self.assertIn(b'href="virtual-restore.md"', payload["restore.html"])
        self.assertIn(b"](coverage_map.md)", payload["librarian.md"])
        self.assertIn(b"](virtual-restore.md#which-copy-failed)", payload["librarian.md"])
        self.assertNotEqual(payload["rehearsal.md"], payload["virtual-restore.md"])

    def test_manifest_and_internal_checksums(self):
        payload = package.payload()
        lines = payload.pop("SHA256SUMS.txt").decode().splitlines()
        self.assertEqual(lines, [f"{sha256(payload[name]).hexdigest()}  {name}"
                                 for name in sorted(payload)])
        guide = payload["distribution.md"].decode()
        self.assertIn(f"all {len(lines)} entries", guide)
        self.assertIn(f"$entries.Count -ne {len(lines)})", guide)
        self.assertIn(f"Expected {len(lines)} checksums", guide)
        manifest = json.loads(payload.pop("manifest.json"))
        self.assertEqual(manifest["version"], package.VERSION)
        self.assertRegex(manifest["version"], r"^\d+\.\d+\.\d+$")
        self.assertIn(f"Studio {package.PUBLIC} Web", payload["START-HERE.txt"].decode())
        self.assertEqual(payload["studio.html"], (package.ROOT / "docs/index.html").read_bytes())
        self.assertEqual(manifest["entrypoint"], "studio.html")
        self.assertEqual(manifest["files"], {
            name: {"bytes": len(raw), "sha256": sha256(raw).hexdigest()}
            for name, raw in payload.items()})

    def test_reject_stale_page(self):
        with patch.object(bundle, "render", return_value="changed"):
            with self.assertRaisesRegex(ValueError, "Regenerate studio.html"):
                package.payload()
