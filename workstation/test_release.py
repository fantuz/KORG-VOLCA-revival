"""Check the linked release template without downloading or publishing assets."""

import json
import re
import unittest

from desktop import release
from . import package


class ReleaseTests(unittest.TestCase):
    def test_browser_comparisons_target_the_package_version(self):
        workflow = (package.ROOT / ".github/workflows/studio-web.yml").read_text(encoding="utf8")
        commands = [line.split() for line in workflow.splitlines()
                    if line.strip().startswith("node workstation/") and '"$candidate"' in line]
        self.assertEqual(len(commands), 7)
        self.assertNotRegex(workflow, r"--studio[0-9]+")
        flag = "--studio" + package.PUBLIC.replace(".", "")
        for script in {command[1] for command in commands}:
            self.assertIn(flag, (package.ROOT / script).read_text(encoding="utf8"), script)

    def test_draft_uses_the_staged_inventory_and_pinned_guides(self):
        native = release.native_files()
        self.assertEqual(set(native), {"Windows-X64", "macOS-X64", "macOS-ARM64", "Linux-X64"})
        files = {name: 135_456_123 for names in native.values() for name in names}
        self.assertEqual(len(files), 6)
        files[package.NAME + ".zip"] = 535_321
        files["SHA256SUMS.txt"] = 808
        title, body = release.render(files)
        self.assertEqual(title.count(f"Studio {package.PUBLIC}"), 1)
        self.assertNotIn("Preview", title)
        self.assertNotIn("-beta.", title)
        self.assertNotIn("](../", body)
        self.assertNotIn(release.START, body)
        self.assertIn(f"/blob/{release.TAG}/workstation/README.md", body)
        base = f"{release.REPO}/releases/download/{release.TAG}/"
        links = re.findall(r"\]\((https://[^)]+/releases/download/[^)]+)\)", body)
        self.assertCountEqual(links, [base + name for name in files])
        self.assertEqual(body.count("135.5 MB"), 6)
        self.assertIn(package.NAME + ".zip", body)
        self.assertIn("535 KB", body)
        self.assertEqual(release.VERSION, package.VERSION)
        self.assertRegex(release.TAG, r"^studio-v\d+\.\d+\.\d+$")
        self.assertIn("synthetic", body.lower())

    def test_web_only_and_native_only_inventories_are_rejected(self):
        files = {d.name: 120 for d in release.downloads(release.VERSION)}
        files[release.CHECKSUMS] = 90
        for name in files:
            with self.subTest(missing=name), self.assertRaises(ValueError):
                release.render({k: v for k, v in files.items() if k != name})
        with self.assertRaises(ValueError):
            release.render({package.NAME + ".zip": 535_321, release.CHECKSUMS: 90})

    def test_synthetic_four_runner_stage(self):
        from hashlib import sha256
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        from desktop import setup_steps, stage, upgrade
        with TemporaryDirectory() as tmp:
            build = Path(tmp)
            payload = {package.NAME + ".zip": package.archive(package.payload())}
            for runner, names in release.native_files().items():
                root = build / "checks" / ("studio-" + runner)
                sums = root / "releases" / package.DEST.name / "sample" / release.CHECKSUMS
                sums.parent.mkdir(parents=True)
                sums.write_bytes(package.checksums(payload))
                dist = root / "desktop/dist"
                dist.mkdir(parents=True)
                for name in names:
                    (dist / name).write_bytes(("Synthetic " + name).encode())
                data = dict(format="studio-install/1", runner=runner, version=release.VERSION,
                            commit="a"*40, removed=True, projectPreserved=True,
                            digests={n: sha256((dist / n).read_bytes()).hexdigest() for n in names},
                            launches={n: dict(loop=32, parts=23, restoreTrials=13) for n in names})
                prior = upgrade.previous_packages(runner)
                data["upgrades"] = {
                    n: dict(fromVersion=upgrade.PREVIOUS, fromSha256=prior[n.replace(release.VERSION, upgrade.PREVIOUS)],
                            toSha256=data["digests"][n], samples=3, reopened=True, restarted=True, removed=True,
                            draft="a"*64, checkpoint="b"*64, project="c"*64, sampleDigest="f"*64,
                            snapshotSha256="d"*64, restoredSha256="d"*64,
                            interruptedAt=upgrade.INTERRUPTED, verifiedExits=upgrade.STAGES,
                            rolledBack=True, retried=True) for n in names}
                for edition in (("setup", "portable") if runner == upgrade.WINDOWS else ("all",)):
                    suffix = "" if edition == "all" else "-" + edition
                    receipt = build / "checks" / ("install-" + runner + suffix) / "install-receipt.json"
                    receipt.parent.mkdir()
                    record = data.copy()
                    if suffix:
                        record["edition"] = edition
                        for field in ("digests", "launches", "upgrades"):
                            record[field] = upgrade.select_packages(runner, data[field], edition)
                    if edition == "setup":
                        record["setupSteps"] = setup_steps.STEPS
                        record["exitReads"] = [
                            dict(stage=s, version=setup_steps.exit_version(s), observerDelayMs=5, appClosedMs=2, driverDoneMs=7, lastAvailableMs=5,
                                 files=[dict(fileRole=r, codes=[0], samplesMs=[0], result="available")
                                        for r in setup_steps.guard.ROLES]) for s in setup_steps.EXIT_ORDER]
                        original = dict(treeSha256="1"*64, profileSha256="d"*64, shortcutSha256="2"*64)
                        record["busyDestination"] = dict(exitCode=7, guard=setup_steps.GUARD, projectReopened=True,
                                                         readerControlCode=32,
                                                         probe=setup_steps.guard.decision("executable", "refused", [32]*9),
                                                         recheck=dict(fileRole="executable", codes=[0], samplesMs=[0], result="available"),
                                                         before=original, after=original)
                    receipt.write_text(json.dumps(record), encoding="utf8")
            with patch.dict("os.environ", {"GITHUB_OUTPUT": str(build / "summary"), "GITHUB_SHA": "a"*40,
                                           "STUDIO_SPLIT_WINDOWS": "1"}):
                (build / "failed").mkdir()
                from shutil import copytree
                copytree(build / "checks", build / "failed" / "checks")
                with self.assertRaisesRegex(ValueError, "undersized"):
                    stage.stage(build / "failed")
                # The real stage keeps the production size floor. This fixture
                # substitutes small bytes for the six native files only.
                with patch.object(stage, "MIN_NATIVE_SIZE", 16):
                    stage.stage(build)
            # Re-run the local handoff with a cache of the independent receipts.
            from desktop import handoff
            handoff_dir = build / "checks" / ("verified-" + release.TAG)
            (handoff_dir / "review").mkdir(parents=True)
            for name in ("manifest.json", "RELEASE.md", "review/SHA256SUMS.txt"):
                (handoff_dir / name).write_bytes((build / name).read_bytes())
            with patch.object(stage, "MIN_NATIVE_SIZE", 16):
                manifest = handoff.verify(build, "a"*40)
                self.assertEqual(len(manifest["files"]), 8)
                (handoff_dir / "RELEASE.md").write_text("altered")
                with self.assertRaisesRegex(ValueError, "workflow evidence"):
                    handoff.verify(build, "a"*40)
            folder = build / "review"
            paths = [folder / d.name for d in release.downloads(release.VERSION)]
            expected = [sha256(f.read_bytes()).hexdigest() + "  " + f.name for f in sorted(paths)]
            self.assertEqual((folder / release.CHECKSUMS).read_text().splitlines(), expected)
            self.assertEqual((build / "summary").read_text().splitlines()[0], "tag=" + release.TAG)
            self.assertEqual((build / "RELEASE.md").read_text(encoding="utf-8").count("/releases/download/"), 8)

    def test_install_receipt_must_match_build_and_removal(self):
        from desktop import stage
        from pathlib import Path
        from tempfile import TemporaryDirectory
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "install-receipt.json"
            values = {"package": "e"*64}
            commit = "a"*40
            fields = dict(format="studio-install/1", runner="Linux-X64", commit=commit,
                          version=release.VERSION, removed=True, projectPreserved=True, digests=values,
                          launches={"package": dict(loop=32, parts=23, restoreTrials=13)})
            for field, bad in [(None, None), ("removed", False), ("projectPreserved", False),
                               ("runner", "macOS-X64"), ("version", "2.7.0"), ("commit", "b"*40),
                               ("digests", {"package": "a"*64}), ("launches", {}),
                               ("launches", {"package": {"loop": 31}})]:
                if field:
                    path.write_text(json.dumps({**fields, field: bad}), encoding="utf8")
                with self.subTest(field=field), self.assertRaisesRegex(ValueError, "installation"):
                    stage.verify_install(path, "Linux-X64", commit, values)

    def test_missing_extra_or_empty_assets_stop_generation(self):
        files = {d.name: 120 for d in release.downloads(release.VERSION)}
        good = {**files, release.CHECKSUMS: 90}
        for bad in (files, {**good, "unexpected.exe": 5}, {**good, release.CHECKSUMS: 0}):
            with self.assertRaises(ValueError):
                release.download_table(release.VERSION, bad)

    def test_browser_native_and_debian_naming(self):
        for version, browser in (("2.0.0", "2.0"), ("1.0.0-rc.2", "1.0-rc.2"), ("1.2.0-beta.1", "1.2-beta.1"),
                                 ("1.3.0", "1.3"), ("1.3.1", "1.3.1")):
            table = release.download_table(version)
            self.assertEqual(table.count(f"/releases/download/studio-v{version}/"), 8)
            self.assertIn(f"/Volca-Revival-Studio-{browser}-portable.zip)", table)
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
        files = {d.name: 1_200_000 for d in release.downloads(release.VERSION)}
        files[release.CHECKSUMS] = 620
        title, body = release.render(files)
        self.assertIn(package.PUBLIC, title)
        self.assertIn("lack publisher signatures", body)
        tag = release.TAG
        for guide in ("librarian.md", "fm_slots.md", "coverage_map.md", "restore_previews.md",
                      "crash.md", "fm_takes.md", "instrument_records.md", "protected.md", "bass_keys_records.md",
                      "migration.md", "inspection.md", "archive_history.md", "record_compare.md", "archive_compare.md", "tribe_sync.md", "service_history.md", "board_records.md", "record_reconciliation.md", "coverage_review.md", "acquisitions.md"):
            self.assertIn(f"/blob/{tag}/recovery/{guide}", body)
        for guide in ("automation.md", "intel.md", "timing_compare.md", "routing_checks.md", "first-audio.md", "stalls-2.9.md", "startup.md", "long-rehearsal.md", "audio-recovery.md", "live-edits.md", "late-additions.md", "reconnect.md", "clock-stability.md", "live-start.md"):
            self.assertIn(f"/blob/{tag}/workstation/{guide}", body)
        self.assertIn("keys.html", body)
