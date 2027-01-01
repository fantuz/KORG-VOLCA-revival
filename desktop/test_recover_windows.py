"""Recovery checks using inert files only. No application or installer runs here."""
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from . import guard, install_check, pack, recover_windows as recovery, recovery_fixture, upgrade


class RecoveryTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve(strict=True)
        self.app, self.profile, self.song = recovery.members(self.root / "working")
        self.source = (self.app, self.profile, self.song)
        self.editor = self.app / "resources/app"
        self.editor.mkdir(parents=True)
        (self.app / install_check.WIN_EXE).write_bytes(b"inert")
        (self.app / "DevToolsActivePort").write_bytes(b"ordinary app file")
        (self.editor / "studio.html").write_text("<title>Volca Revival Studio 2.22</title></html>")
        (self.editor / "main.cjs").write_text("const releaseVersion = '2.22.0'")
        (self.editor / "package.json").write_text(json.dumps(dict(
            version="2.22.0", name="volca-revival-studio", main="main.cjs")))
        self.profile.mkdir()
        (self.profile / "draft").write_text("earlier")
        self.project = (pack.ROOT / "docs/Prism-Circuit.mid").read_bytes()
        self.song.write_bytes(self.project)
        self.snapshot = self.root / "snapshot"
        self.destination = self.root / "result"
        if os.name != "nt":
            probe = patch.object(guard, "exclusive_error", return_value=0)
            probe.start()
            self.addCleanup(probe.stop)
        self.before = recovery.save(*self.source, self.snapshot)
        self.digest = self.before["sha256"]

    def restore(self):
        return recovery.restore(self.snapshot, self.digest, self.destination)

    def test_missing_launcher_and_partial_copy_do_not_block_independent_restore(self):
        (self.editor / "main.cjs").rename(self.root / "unavailable")
        for role in ("studio.html", "package.json"):
            (self.editor / role).write_bytes(b"part")
        (self.profile / "draft").write_text("later")
        self.song.write_bytes(b"MThd-later")
        self.assertEqual(self.restore(), self.before)
        self.assertEqual(recovery.verify(self.destination, self.digest), self.before)
        self.assertEqual((self.destination / "profile/draft").read_text(), "earlier")
        self.assertEqual((self.destination / "Performance.mid").read_bytes(), self.project)
        self.assertEqual((self.profile / "draft").read_text(), "later")
        self.assertEqual(self.song.read_bytes(), b"MThd-later")
        self.assertEqual((self.editor / "studio.html").read_bytes(), b"part")
        self.assertFalse((self.editor / "main.cjs").exists())

    def test_reader_after_music_verification_preserves_both_before_the_app_copy(self):
        if os.name == "nt":
            receipt = recovery_fixture.before_copy(self.snapshot, self.digest, self.destination)
            self.assertEqual(receipt["code"], 32)
            self.assertFalse(receipt["applicationCopied"])
        else:
            source = self.snapshot / "application"
            def busy(path):
                if path == source and (self.root / "result.partial/profile/draft").exists():
                    raise recovery.Busy("executable", 32)
            with patch.object(recovery, "available", side_effect=busy), self.assertRaises(recovery.Busy):
                self.restore()
        self.assertFalse(self.destination.exists())
        self.assertFalse((self.root / "result.partial/application").exists())
        self.assertEqual(recovery.restore(self.snapshot, self.digest, self.root / "separate"), self.before)

    @unittest.skipUnless(os.name == "nt", "Windows sharing semantics")
    def test_final_reader_and_verification_reader_preserve_the_copy(self):
        final = recovery_fixture.during_copy(self.snapshot, self.digest, self.destination, last_block=True)
        self.assertEqual(final["bytesAtOpen"], 4)
        late = recovery_fixture.verification_reader(self.snapshot, self.digest, self.root / "verify-busy")
        for result in (final, late):
            self.assertEqual(result["code"], 32)
            self.assertTrue(result["snapshotPreserved"] and result["partialVerified"])
            self.assertFalse(result["promoted"])
        self.assertEqual(recovery.restore(self.snapshot, self.digest, self.root / "clean"), self.before)

    def test_reader_appears_while_the_executable_is_streaming(self):
        if os.name == "nt":
            receipt = recovery_fixture.during_copy(self.snapshot, self.digest, self.destination)
            self.assertEqual(receipt["bytesAtOpen"], 2)
        else:
            stage = self.root / "result.partial/application"
            def busy(path):
                if path == self.snapshot / "application" and (stage / install_check.WIN_EXE).is_file():
                    raise recovery.Busy("executable", 32)
            with patch.object(recovery, "available", side_effect=busy), self.assertRaises(recovery.Busy):
                self.restore()
        self.assertFalse(self.destination.exists())
        self.assertEqual(recovery.verify(self.root / "result.partial", self.digest), self.before)
        self.assertEqual(recovery.restore(self.snapshot, self.digest, self.root / "separate"), self.before)
        self.assertEqual(recovery.verify(self.root / "result.partial", self.digest), self.before)

    def test_check_all_bytes_and_digest_before_copying(self):
        for item in ("application/DevToolsActivePort", "profile/draft", "Performance.mid"):
            path = self.snapshot / item
            original = path.read_bytes()
            path.write_bytes(original + b"!")
            with self.assertRaises(ValueError):
                self.restore()
            path.write_bytes(original)
        with self.assertRaisesRegex(ValueError, "digest"):
            recovery.restore(self.snapshot, "0" * 64, self.destination)
        self.assertFalse(self.destination.exists())
        self.assertFalse((self.root / "result.partial").exists())

    def test_registered_path_and_version_required_only_for_the_installed_source(self):
        uninstaller = self.app / "unins000.exe"
        uninstaller.write_bytes(b"inert")
        for values in ((None,), (str(self.root),), (str(self.app), "2.21.0")):
            with patch.object(install_check, "windows_registration", side_effect=values):
                with self.assertRaisesRegex(ValueError, "registered"):
                    recovery.save(*self.source, self.destination)
            self.assertFalse((self.root / "result.partial").exists())
        with patch.object(install_check, "windows_registration", side_effect=[str(self.app), "2.22.0"]):
            saved = recovery.save(*self.source, self.destination, installed=True)
        # A restore must still work when the original registration is gone.
        restored = recovery.restore(self.destination, saved["sha256"], self.root / "recovered")
        self.assertEqual(restored, saved)

    def test_wrong_edition_cannot_masquerade_as_registered(self):
        with patch.object(install_check, "windows_registration", side_effect=[str(self.app), "2.22.0"]):
            with self.assertRaisesRegex(ValueError, "registered"):
                recovery.save(*self.source, self.destination, installed=True)

    def test_sequence_truncation_and_edited_embedded_song_rejected_before_copy(self):
        changed = bytearray(self.project)
        changed[changed.index(b"Volca Revival Studio/1:") + len(b"Volca Revival Studio/1:")] ^= 1
        sequence = (pack.ROOT / "docs/Controller-study.mid").read_bytes()
        for invalid in (self.project[:32], sequence, changed, b"MThd" + bytes(16 * 1024 * 1024)):
            for source in (self.song, self.snapshot / "Performance.mid"):
                source.write_bytes(invalid)
                with self.assertRaises(recovery.InvalidProject):
                    if source == self.song:
                        recovery.save(*self.source, self.destination)
                    else:
                        self.restore()
                self.assertFalse(self.destination.exists())
                self.assertFalse((self.root / "result.partial").exists())

    def test_partial_second_copy_retained_after_recovery_elsewhere(self):
        prior = recovery_fixture.partial_copy(self.snapshot, self.digest, self.destination)
        stage = self.root / "result.partial"
        self.assertEqual(recovery.review(self.snapshot, self.digest, stage),
                         dict(format="studio-windows-partial/1", action="preserve-and-retry",
                              application="missing", profile="missing", project="invalid"))
        self.assertEqual(recovery.restore(self.snapshot, self.digest, self.root / "fresh"), self.before)
        self.assertEqual(upgrade.profile_digest(stage, exclude_session=False), prior)
        self.assertEqual(recovery.verify(self.snapshot, self.digest), self.before)
        self.assertEqual(recovery.inspect(*self.source), self.before)

    def test_profile_cut_after_song_verification_and_fresh_retry(self):
        store = self.profile / "Local Storage/leveldb/000003.log"
        store.parent.mkdir(parents=True)
        store.write_bytes(b"synthetic score" * 9)
        snapshot = self.root / "full"
        saved = recovery.save(*self.source, snapshot)
        digest = saved["sha256"]
        cut = recovery_fixture.partial_profile(snapshot, digest, self.destination)
        self.assertEqual(cut["review"], dict(format="studio-windows-partial/1", action="preserve-and-retry",
                                             application="missing", profile="different", project="match"))
        self.assertEqual(cut["sourceBytes"], store.stat().st_size)
        self.assertEqual(cut["copiedBytes"], 32)
        self.assertEqual(cut["project"], saved["project"])
        fresh = self.root / "retry"
        self.assertEqual(recovery.restore(snapshot, digest, fresh), saved)
        self.assertEqual((fresh / "profile" / store.relative_to(self.profile)).read_bytes(), store.read_bytes())
        self.assertEqual(upgrade.profile_digest(self.root / "result.partial", exclude_session=False), cut["sha256"])
        self.assertEqual(recovery.verify(snapshot, digest), saved)

    def test_no_application_written_if_staged_song_or_profile_changes(self):
        original = recovery.new_file
        for item in ("Performance.mid", "profile/draft"):
            folder = self.root / ("test-" + Path(item).name)
            stage = self.root / (folder.name + ".partial")

            def copy(source, destination):
                original(source, destination)
                if Path(destination) == stage / item:
                    with open(destination, "ab") as output:
                        output.write(b"!")

            with patch.object(recovery, "new_file", copy), self.assertRaises(ValueError):
                recovery.restore(self.snapshot, self.digest, folder)
            self.assertFalse(folder.exists())
            self.assertFalse((stage / "application").exists())
            if item == "Performance.mid":
                self.assertFalse((stage / "profile").exists())
            self.assertEqual(recovery.verify(self.snapshot, self.digest), self.before)

    def test_review_requires_verified_snapshot_and_separate_staging(self):
        stage = self.root / "attempt.partial"
        stage.mkdir()
        with self.assertRaisesRegex(ValueError, "digest"):
            recovery.review(self.snapshot, "0" * 64, stage)
        with self.assertRaisesRegex(ValueError, "separate"):
            recovery.review(self.snapshot, self.digest, self.snapshot / "nested.partial")
        with self.assertRaisesRegex(ValueError, "staging"):
            recovery.review(self.snapshot, self.digest, self.root / "attempt")
        (stage / "profile").mkdir()
        self.assertEqual(recovery.review(self.snapshot, self.digest, stage)["profile"], "different")
        (stage / "unrelated").write_bytes(b"existing")
        with self.assertRaisesRegex(ValueError, "staging"):
            recovery.review(self.snapshot, self.digest, stage)
        self.assertEqual((stage / "unrelated").read_bytes(), b"existing")

    def test_full_staging_review_never_publishes_or_resumes(self):
        stage = self.root / "result.partial"
        self.assertEqual(recovery.restore(self.snapshot, self.digest, stage), self.before)
        self.assertEqual(recovery.review(self.snapshot, self.digest, stage),
                         dict(format="studio-windows-partial/1", action="preserve-and-retry",
                              application="match", profile="match", project="match"))
        self.assertFalse(self.destination.exists())
        with self.assertRaises(FileExistsError):
            self.restore()
        self.assertEqual(recovery.verify(stage, self.digest), self.before)

    def test_cross_volume_fixture_rejects_same_volume(self):
        with self.assertRaisesRegex(ValueError, "volume"):
            recovery_fixture.separate_volumes(self.snapshot, self.profile)

    def test_snapshot_waits_only_for_transient_exit_locks_then_probes_again(self):
        codes = iter((32, 33, 0, 0, 0))
        reads = []
        with patch.object(guard, "exclusive_error", side_effect=lambda path: next(codes, 0)):
            result = recovery.save(*self.source, self.destination, exit_reads=reads)
        self.assertEqual(result, self.before)
        self.assertEqual([r["codes"] for r in reads], [[32, 0], [33, 0], [0]])
        self.assertEqual([r["fileRole"] for r in reads], list(guard.ROLES))

    def test_snapshot_refuses_access_denied_or_a_new_reader_before_staging(self):
        for codes in ([5, 0, 0], [0, 0, 0, 32]):
            with patch.object(guard, "exclusive_error", side_effect=codes), self.assertRaises(recovery.Busy) as err:
                recovery.save(*self.source, self.destination)
            self.assertEqual(err.exception.code, max(codes))
            self.assertFalse(self.destination.exists())
            self.assertFalse((self.root / "result.partial").exists())

    def test_snapshot_never_ignores_a_persistent_reader(self):
        with patch.object(guard, "exclusive_error", return_value=32), self.assertRaises(recovery.Busy) as err:
            recovery.save(*self.source, self.destination)
        self.assertEqual(err.exception.code, 32)
        self.assertFalse((self.root / "result.partial").exists())

    def test_disposable_observer_retains_refusal_and_requires_confirmed_availability(self):
        rows = [dict(fileRole=role, result="still-busy" if i == 0 else "available")
                for i, role in enumerate(guard.ROLES)]
        later = [dict(fileRole="executable", result="available")]
        with (patch.object(guard, "observe_roles", return_value=rows),
              patch.object(recovery_fixture, "running_copy", return_value=0),
              patch.object(guard, "follow_sharing", side_effect=[[], later]),
              patch("builtins.print")):
            with self.assertRaisesRegex(ValueError, "still busy"):
                recovery_fixture.after_exit(self.app, "portable", "seed")
            result = recovery_fixture.after_exit(self.app, "portable", "seed")
            self.assertEqual(result, dict(stage="seed", files=rows, matchingProcesses=0, follow=later))

    def test_occupied_destination_or_staging_is_left_untouched(self):
        self.destination.mkdir()
        with self.assertRaises(FileExistsError):
            self.restore()
        stage = self.root / "new.partial"
        stage.mkdir()
        with self.assertRaises(FileExistsError):
            recovery.restore(self.snapshot, self.digest, self.root / "new")
        self.assertEqual(list(stage.iterdir()), [])
        self.assertEqual(list(self.destination.iterdir()), [])

    @unittest.skipUnless(os.name == "nt", "Windows directory promotion")
    def test_racing_destination_retains_both_trees(self):
        self.assertEqual(recovery_fixture.occupied(self.snapshot, self.digest, self.destination), self.before)
        self.assertEqual(recovery.verify(self.snapshot, self.digest), self.before)

    @unittest.skipUnless(os.name == "nt", "Windows sharing")
    def test_real_windows_reader_after_verification(self):
        for role in ("editor", "metadata"):
            self.assertEqual(recovery_fixture.late_reader(
                self.snapshot, self.digest, self.root / role, role), self.before)
        self.assertEqual(self.restore(), self.before)

    def test_changed_source_retains_staging_and_never_publishes(self):
        original = recovery.verify

        def intervene(folder, digest):
            result = original(folder, digest)
            if folder.name == "result.partial":
                (self.snapshot / "profile/draft").write_text("modified")
            return result

        with patch.object(recovery, "verify", intervene), self.assertRaisesRegex(ValueError, "changed"):
            self.restore()
        self.assertFalse(self.destination.exists())
        self.assertEqual(original(self.root / "result.partial", self.digest), self.before)

    def test_changed_disposable_copy_keeps_the_original_usable_for_two_retries(self):
        changed = recovery_fixture.source_change(self.snapshot, self.digest, self.destination)
        self.assertEqual(changed, dict(snapshotPreserved=True, partialVerified=True, changed=True, promoted=False))
        self.assertFalse(self.destination.exists())
        self.assertEqual(recovery.verify(self.root / "result.partial", self.digest), self.before)
        with self.assertRaises(FileExistsError):
            self.restore()
        for name in ("first", "second"):
            self.assertEqual(recovery.restore(self.snapshot, self.digest, self.root / name), self.before)
        self.assertEqual(recovery.verify(self.snapshot, self.digest), self.before)

    def test_invalid_sources_and_overlap(self):
        with self.assertRaises(ValueError):
            recovery.save(*self.source, self.profile / "nested")
        with self.assertRaises(ValueError):
            recovery.restore(self.snapshot, self.digest, self.snapshot / "nested")
        for name in ("main.cjs", "studio.html"):
            path = self.editor / name
            previous = path.read_bytes()
            path.write_bytes(b"2.21")
            with self.assertRaises(ValueError):
                recovery.save(*self.source, self.destination)
            path.write_bytes(previous)
        self.assertFalse(self.destination.exists())

    def test_guard_read_failure_does_not_create_staging(self):
        with patch.object(guard, "exclusive_error", return_value=5), self.assertRaises(recovery.Busy):
            self.restore()
        self.assertFalse((self.root / "result.partial").exists())

    def test_full_recovery_driver_cannot_launch_locally(self):
        with patch.dict(os.environ, RUNNER_ENVIRONMENT="local"), patch.object(upgrade, "fetch_previous") as fetch:
            with self.assertRaisesRegex(RuntimeError, "Hosted Windows"):
                recovery_fixture.main()
            fetch.assert_not_called()
