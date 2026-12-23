"""Exercise transition checks with inert files and no installer."""
from contextlib import redirect_stdout
from io import StringIO
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from . import guard, guard_fixture, install_check, progress, upgrade


def log(index, refused=False):
    records = []
    for i, role in enumerate(guard.ROLES):
        n = (guard.SHARING_ATTEMPTS if refused else 4) if i == index else 1
        records.extend(f"{guard.MARKER}{role} waiting {j} 32" for j in range(1, n))
        if i == index and refused:
            records.extend([f"{guard.MARKER}{role} refused {n} 32", guard.BUSY])
            break
        records.append(f"{guard.MARKER}{role} ready {n} 0")
    return "\n".join(records).encode()


class TransitionTests(unittest.TestCase):
    def test_held_metadata_requires_an_independent_denial_after_two_seconds(self):
        # Original Windows preflight 159024823503. Keep every original sample.
        times = [0, 109, 203, 312, 406, 515, 609, 718, 812, 906, 1015,
                 1109, 1218, 1312, 1422, 1515, 1609, 1718, 1812, 1922, 1968]
        row = dict(result="still-busy", samplesMs=times, codes=[32]*21)
        with (patch.object(guard_fixture, "time") as clock,
              patch.object(guard, "exclusive_error", return_value=32) as probe):
            clock.monotonic.side_effect = [1.968, 2.031]
            boundary = guard_fixture.held_boundary("test-metadata", 0)
        clock.sleep.assert_called_once()
        self.assertAlmostEqual(clock.sleep.call_args.args[0], .057)
        probe.assert_called_once_with("test-metadata")
        self.assertTrue(guard_fixture.held_through_deadline(row, boundary))
        for change in (dict(startedMs=1999), dict(code=0), dict(code=5)):
            self.assertFalse(guard_fixture.held_through_deadline(row, dict(boundary, **change)))
        for change in (dict(result="available"), dict(codes=[32]*20), dict(codes=[32]*20+[0])):
            self.assertFalse(guard_fixture.held_through_deadline(dict(row, **change), boundary))
        self.assertEqual(row["samplesMs"][-1], 1968)
        self.assertEqual(row["result"], "still-busy")

    def test_placement_pairs_allow_any_file_order_and_never_copy_raw_text(self):
        rows = [f"{guard.PLACEMENT}{role} {action}" for role in reversed(guard.ROLES)
                for action in ("begin", "complete")]
        for encoding in ("utf-16", "utf-8"):
            def parse(entries):
                return guard.placements("\n".join(["Private file name", *entries]).encode(encoding))
            self.assertEqual(parse(rows), dict.fromkeys(guard.ROLES, "complete"))
            self.assertEqual(parse(rows[:-1]), {"metadata": "complete", "editor": "complete",
                                                "executable": "interrupted"})
            for bad in [rows[1:], rows + rows[:2], [rows[0], rows[2]], [rows[0], rows[3]],
                        [rows[0] + " private path"], [rows[0], guard.FINAL + "metadata ready 1 0"],
                        [guard.PLACEMENT + "C:/private begin"]]:
                self.assertEqual(parse(bad), {})

    def test_incomplete_placement_cannot_pass_even_after_a_clean_external_recheck(self):
        probe = log(0)
        raw = probe + b"\n" + probe.replace(guard.MARKER.encode(), guard.FINAL.encode())
        raw += b"\nStudio file: executable begin\nStudio file: executable complete\nStudio file: editor begin"
        with TemporaryDirectory() as folder, patch.dict(os.environ, LOCALAPPDATA=folder, APPDATA=folder):
            path = Path(folder) / "setup.exe"
            app = install_check.WindowsInstall()
            def interrupted(package, report, timeout):
                report.write_bytes(raw)
                raise subprocess.CalledProcessError(5, package.name)
            with patch.object(app, "invoke", side_effect=interrupted) as invoke, \
                    patch.object(app, "recheck") as recheck, self.assertRaises(subprocess.CalledProcessError):
                app.setup(path, install_check.pack.VERSION)
            invoke.assert_called_once()
            recheck.assert_called_once_with(path, "editor")
            with patch.object(app, "invoke", side_effect=lambda package, report, timeout: report.write_bytes(raw)), \
                    self.assertRaisesRegex(ValueError, "replacement evidence"):
                app.setup(path, install_check.pack.VERSION)

    def test_both_inno_passes_must_complete_in_order_with_identical_presence(self):
        before = log(1)
        after = log(2).replace(guard.MARKER.encode(), guard.FINAL.encode())
        def matches(raw):
            return guard.confirmed(guard.parse(raw), guard.parse(raw, final=True))
        self.assertTrue(matches(before + b"\n" + after))
        for raw in (before, after, after + b"\n" + before,
                    before + b"\n" + after + b"\n" + after,
                    before + b"\n" + after.replace(b"executable ready 1 0", b"executable absent 1 2"),
                    before + b"\n" + after.replace(b"metadata ready 4 0", b"metadata ready 3 0")):
            self.assertFalse(matches(raw))

    def test_final_refusal_rechecks_but_cannot_turn_into_automatic_retry(self):
        blocked = log(1, True).replace(guard.MARKER.encode(), guard.FINAL.encode())
        with TemporaryDirectory() as folder, patch.dict(os.environ, LOCALAPPDATA=folder, APPDATA=folder):
            path = Path(folder) / "setup.exe"
            def refuse(package, report, timeout):
                report.write_bytes(log(0) + b"\n" + blocked)
                raise subprocess.CalledProcessError(4, package.name)
            app = install_check.WindowsInstall()
            with patch.object(app, "invoke", side_effect=refuse) as invoke, \
                    patch.object(app, "recheck") as observe, self.assertRaises(subprocess.CalledProcessError):
                app.setup(path, install_check.pack.VERSION)
            invoke.assert_called_once()
            observe.assert_called_once_with(path, "editor")

    def test_all_roles(self):
        for i in range(3):
            for refused in (False, True):
                rows = guard_fixture.check_transition(log(i, refused), i, refused)
                self.assertEqual(rows[i]["codes"], [32] * 9 if refused else [32, 32, 32, 0])

    def test_reject_missing_wrong_or_unexpected_lock(self):
        for data in (b"", log(2), log(1).replace(b" 32", b" 5"), log(1, True),
                     log(1).replace(b"waiting 2 32", b"waiting 2 33"),
                     log(1) + b"\n" + guard.BUSY.encode()):
            with self.assertRaises(ValueError):
                guard_fixture.check_transition(data, 1, False)
        with self.assertRaises(ValueError):
            guard_fixture.check_transition(log(1, True).replace(guard.BUSY.encode(), b""), 1, True)

    def test_late_handle_close_failure_invalidates_ready_sequence(self):
        for role in guard.ROLES:
            late = f"\n{guard.MARKER}{role} close-failed 1 6".encode()
            self.assertEqual(guard.parse(log(0) + late), [])

    def test_replay_rollback_read_results_without_promoting_the_failed_gate(self):
        archive = Path(__file__).resolve().parents[1] / "workstation/windows-rollback-2.19.json"
        events = [r for r in json.loads(archive.read_bytes())["events"]
                  if r.get("stage") == "rollback" and r.get("fileRole") == "executable"]
        initial, later = events
        release_ms = later["samplesMs"][-1]
        self.assertEqual(release_ms, 4250)
        clock = 0

        def sleep(delay):
            nonlocal clock
            clock += round(delay * 1000)

        paths = {k: k for k in guard.ROLES}
        with patch.object(guard.time, "monotonic", side_effect=lambda: clock / 1000), \
                patch.object(guard.time, "sleep", side_effect=sleep), \
                patch.object(guard, "exclusive_error", side_effect=lambda role:
                             32 if role == "executable" and clock < release_ms else 0):
            gate = guard.observe_roles(paths, start=0)
            followup, = guard.follow_sharing(paths, gate, 0)
        self.assertEqual(gate[0]["codes"], initial["codes"])
        self.assertEqual(gate[0]["samplesMs"][-1], guard.FINAL_READ_MS)
        self.assertLessEqual(gate[0]["samplesMs"][-1], initial["samplesMs"][-1])
        self.assertTrue(all(guard.released(r, r["fileRole"]) for r in gate[1:]))
        self.assertFalse(guard.released(gate[0]))
        self.assertEqual(followup["codes"], later["codes"])
        self.assertEqual(followup["samplesMs"], later["samplesMs"])


class PortableTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.current, self.next = self.root / "Current", self.root / "candidate"
        self.files = guard_fixture.text_tree(self.current, "prior")
        guard_fixture.text_tree(self.next, "next")
        self.earlier = upgrade.profile_digest(self.current)
        self.newer = upgrade.profile_digest(self.next)

    def swap(self):
        install_check.replace_folder(self.next, self.current, 1, check_portable=True)

    def intact(self):
        self.assertEqual(upgrade.profile_digest(self.current), self.earlier)
        self.assertEqual(upgrade.profile_digest(self.next), self.newer)
        self.assertFalse((self.root / "previous-1").exists())

    def test_one_budget_even_when_an_earlier_file_becomes_busy_again(self):
        journal = self.root / "progress.jsonl"
        # The editor releases, but a different reader has opened the executable.
        with patch.object(guard, "exclusive_error", side_effect=[0, 32] + [32] * 40) as probe, \
                patch.object(install_check.time, "sleep") as sleep, redirect_stdout(StringIO()), \
                self.assertRaises(PermissionError), progress.recording(journal, "Windows-X64", "f"*40):
            self.swap()
        self.assertEqual(sleep.call_count, 40)
        self.assertEqual([c.args[0] for c in probe.call_args_list],
                         [self.files["executable"], self.files["editor"]] + [self.files["executable"]] * 40)
        self.intact()
        summary = progress.summary(journal)
        self.assertIn("Attempt 41 · Windows code 32", summary)
        self.assertNotIn(str(self.root), summary)

    def test_file_access_denied_and_other_errors_do_not_retry_or_rename(self):
        for code in (5, 2, -1):
            with patch.object(guard, "exclusive_error", return_value=code), \
                    patch.object(install_check.time, "sleep") as sleep, self.assertRaises(PermissionError):
                self.swap()
            sleep.assert_not_called()
            self.intact()

    def test_new_reader_at_each_swap_boundary_leaves_original_in_place(self):
        for checks, action in ((3, "retire"), (6, "retired"), (9, "promote")):
            with self.subTest(action=action), patch.object(
                    guard, "exclusive_error", side_effect=[0] * checks + [32]), \
                    patch.object(install_check.time, "sleep") as sleep, \
                    self.assertRaisesRegex(PermissionError, f"before {action}, Windows error 32"):
                self.swap()
            sleep.assert_not_called()
            self.intact()

    def test_recheck_promotion_between_rename_attempts(self):
        original = Path.rename
        def temporary_lock(source, target):
            if source == self.next:
                exc = PermissionError("simulated folder conflict")
                exc.winerror = 32
                raise exc
            return original(source, target)
        with patch.object(Path, "rename", temporary_lock), \
                patch.object(guard, "exclusive_error", side_effect=[0] * 18 + [33]), \
                patch.object(install_check.time, "sleep") as sleep, \
                self.assertRaisesRegex(PermissionError, "before promote, Windows error 33"):
            self.swap()
        sleep.assert_called_once_with(.25)
        self.intact()

    def test_post_promotion_conflict_rolls_back_only_our_candidate(self):
        # File handles do not always prevent a directory from moving.
        with patch.object(guard, "exclusive_error", side_effect=[0]*14 + [32]), \
                self.assertRaisesRegex(PermissionError, "metadata unavailable at promoted"):
            self.swap()
        self.intact()

    def test_another_tree_blocks_undo_after_promotion_without_losing_the_retired_one(self):
        original = Path.rename
        def occupy(source, target):
            result = original(source, target)
            if source == self.next:
                self.next.mkdir()
                (self.next / "marker").write_bytes(b"other")
            return result
        with patch.object(Path, "rename", occupy), \
                patch.object(guard, "exclusive_error", side_effect=[0]*12 + [32]), \
                self.assertRaisesRegex(FileExistsError, "Retired installation retained"):
            self.swap()
        self.assertEqual((self.next / "marker").read_bytes(), b"other")
        self.assertEqual(upgrade.profile_digest(self.current), self.newer)
        self.assertEqual(upgrade.profile_digest(self.root / "previous-1"), self.earlier)

    def test_occupied_destination_does_not_absorb_the_rollback_tree(self):
        with patch.object(guard, "exclusive_error", return_value=0):
            guard_fixture.occupied_promotion(self.current, self.next)

    @unittest.skipUnless(os.name == "nt", "Windows sharing")
    def test_real_promotion_handle_after_final_read(self):
        for role in guard.ROLES:
            with self.subTest(role=role):
                retry, result = guard_fixture.blocked_portable_copy(self.current, self.next, role)
                self.assertEqual(result["placement"]["fileRole"], role)
                self.assertEqual(result["placement"]["winerror"], 32)
                self.intact()
        retry()
        self.assertEqual(upgrade.profile_digest(self.current), self.newer)
        self.assertEqual(upgrade.profile_digest(self.root / "previous-1"), self.earlier)

    @unittest.skipUnless(os.name == "nt", "Windows sharing")
    def test_real_late_reader_before_retirement_and_during_promotion(self):
        for role in guard.ROLES:
            for retired in (False, True):
                with self.subTest(role=role, retired=retired):
                    retry, result = guard_fixture.portable_arrival(self.current, self.next, role, 1, retired)
                    self.assertEqual(result["blocked"]["fileRole"], role)
                    self.assertEqual(result["restoredAfterRetire"], retired)
                    self.intact()
        retry()
        self.assertEqual(upgrade.profile_digest(self.current), self.newer)
        self.assertEqual(upgrade.profile_digest(self.root / "previous-1"), self.earlier)

    @unittest.skipUnless(os.name == "nt", "Windows sharing")
    def test_real_second_reader_invalidates_previous_success(self):
        file = self.files["metadata"]
        with file.open("rb"):
            self.assertEqual(guard.exclusive_error(file), 32)
        self.assertEqual(guard.exclusive_error(file), 0)
        with file.open("rb"), patch.object(install_check.time, "sleep"), self.assertRaises(PermissionError):
            self.swap()
        self.intact()
        self.swap()
        self.assertEqual(upgrade.profile_digest(self.current), self.newer)
        self.assertEqual(upgrade.profile_digest(self.root / "previous-1"), self.earlier)
