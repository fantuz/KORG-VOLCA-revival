"""Check the linked release template without downloading or publishing assets."""

import re
import unittest

from desktop import release
from . import package


class ReleaseTests(unittest.TestCase):
    def test_draft_uses_the_staged_inventory_and_pinned_guides(self):
        native = release.native_files()
        self.assertEqual(set(native), {"Windows-X64", "macOS-X64", "macOS-ARM64", "Linux-X64"})
        files = {name: 135_456_123 for names in native.values() for name in names}
        self.assertEqual(len(files), 6)
        files["SHA256SUMS.txt"] = 808
        title, body = release.render(files)
        self.assertIn("Desktop Preview ", title)
        self.assertNotIn("-beta.", title)
        self.assertNotIn("](../", body)
        self.assertNotIn(release.START, body)
        self.assertIn(f"/blob/{release.TAG}/workstation/README.md", body)
        base = f"{release.REPO}/releases/download/{release.TAG}/"
        links = re.findall(r"\]\((https://[^)]+/releases/download/[^)]+)\)", body)
        self.assertCountEqual(links, [base + name for name in files])
        self.assertEqual(body.count("135.5 MB"), 6)
        self.assertNotIn(package.NAME + ".zip", body)

    def test_web_draft_is_stable_and_independent(self):
        files = {package.NAME + ".zip": 535_321, release.CHECKSUMS: 90}
        title, body = release.render(files, web=True)
        self.assertIn(" Web ", title)
        self.assertNotIn("Preview", title)
        self.assertNotIn("-beta", release.WEB_TAG)
        self.assertIn(f"/blob/{release.WEB_TAG}/workstation/README.md", body)
        self.assertIn("535 KB", body)
        base = f"{release.REPO}/releases/download/{release.WEB_TAG}/"
        links = re.findall(r"\]\((https://[^)]+/releases/download/[^)]+)\)", body)
        self.assertCountEqual(links, [base + name for name in files])
        with self.assertRaises(ValueError):
            release.render(files)
        with self.assertRaises(ValueError):
            release.render({**files, "installer.exe": 500}, web=True)

    def test_missing_extra_or_empty_assets_stop_generation(self):
        files = {d.name: 120 for d in release.downloads(release.VERSION) if d.runner}
        good = {**files, release.CHECKSUMS: 90}
        for bad in (files, {**good, "unexpected.exe": 5}, {**good, release.CHECKSUMS: 0}):
            with self.assertRaises(ValueError):
                release.download_table(release.VERSION, bad)

    def test_browser_native_and_debian_naming(self):
        for version, browser in (("2.0.0", "2.0"), ("1.0.0-rc.2", "1.0-rc.2"), ("1.2.0-beta.1", "1.2-beta.1"),
                                 ("1.3.0", "1.3"), ("1.3.1", "1.3.1")):
            table = release.download_table(version)
            self.assertEqual(table.count(f"/releases/download/studio-v{version}/"), 7)
            web = release.download_table(version, web=True)
            self.assertEqual(web.count(f"/releases/download/studio-v{version}/"), 2)
            self.assertIn(f"/Volca-Revival-Studio-{browser}-portable.zip)", web)
            self.assertIn(f"/Volca-Revival-Studio-{version}-windows-x64-setup.exe)", table)
            self.assertIn(f"/volca-revival-studio_{version}_amd64.deb)", table)
        with self.assertRaises(ValueError):
            release.download_table("1.0/other")

    def test_table_refresh_preserves_author_copy(self):
        old = f"Start\n{release.START}\nOld\n{release.END}\nEnd\n"
        new = release.update_table(old, "New")
        self.assertEqual(new, old.replace("Old", "New"))
        self.assertEqual(release.update_table(new, "New"), new)
        for bad in ("", old + old, release.END + release.START):
            with self.assertRaises(ValueError):
                release.update_table(bad, "New")

    def test_downloads_and_preservation_notes_use_the_same_release(self):
        for web, version, tag in ((True, package.VERSION, release.WEB_TAG),
                                  (False, release.VERSION, release.TAG)):
            files = {d.name: 1_200_000 for d in release.downloads(version) if bool(d.runner) != web}
            files[release.CHECKSUMS] = 400
            title, body = release.render(files, web=web)
            self.assertIn(package.PUBLIC, title)
            for guide in ("librarian.md", "fm_slots.md", "coverage_map.md", "restore_previews.md",
                          "crash.md", "fm_takes.md", "instrument_records.md", "protected.md", "bass_keys_records.md",
                          "migration.md", "inspection.md", "archive_history.md", "record_compare.md", "archive_compare.md", "tribe_sync.md"):
                self.assertIn(f"/blob/{tag}/recovery/{guide}", body)
            self.assertIn(f"/releases/tag/{release.TAG if web else release.WEB_TAG}", body)
            for guide in ("automation.md", "intel.md", "timing_compare.md", "routing_checks.md"):
                self.assertIn(f"/blob/{tag}/workstation/{guide}", body)
            self.assertIn("keys.html", body)
            if not web:
                self.assertIn("lack publisher signatures", body)
