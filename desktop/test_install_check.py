"""Synthetic checks only. Never execute an installer or launch an app."""

from contextlib import redirect_stdout
import ctypes
from io import BytesIO, StringIO
import json
import os
from pathlib import Path
import subprocess
import time
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch
from zipfile import ZipFile

from . import install_check as checks
from . import file_users, guard, pack, progress, release, setup_steps, stage, upgrade


def probe_log(role, *codes):
    lines = []
    for i, code in enumerate(codes, 1):
        state = "waiting" if i < len(codes) else "ready" if code == 0 else "absent" if code in (2, 3) else "refused"
        lines.append(f"2026-12-20 11:05:28.911   {guard.MARKER}{role} {state} {i} {code}\r\n")
    return "".join(lines)


class InstallTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.build = self.root / "build"
        self.dist = self.build / "install/desktop/dist"
        self.dist.mkdir(parents=True)
        self.receipt = self.build / "install-receipt.json"
        self.github = {
            "GITHUB_ACTIONS": "true", "RUNNER_ENVIRONMENT": "github-hosted",
            "GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_REF": "refs/heads/main",
            "GITHUB_SHA": "e" * 40, "STUDIO_INSTALL_CHECK": "1",
            "RUNNER_OS": "Windows", "RUNNER_ARCH": "X64",
        }
        # Even with a broken guard, fail immediately if a test reaches a command.
        self.enterContext(patch("subprocess.Popen", side_effect=AssertionError("Real command attempted")))
        self.read_probe = self.enterContext(patch.object(guard, "exclusive_error", return_value=0))
        self.process_count = self.enterContext(patch.object(checks, "running_copy", return_value=0))
        self.manager = self.enterContext(patch.object(file_users, "_manager", side_effect=OSError("PRIVATE")))
        self.enterContext(redirect_stdout(StringIO()))  # Keep synthetic receipts out of job logs.
        self.enterContext(patch.object(pack, "BUILD", self.build / "desktop"))
        self.enterContext(patch.object(checks, "PACKAGE_DIR", self.dist))
        self.enterContext(patch.object(checks, "RECEIPT", self.receipt))

    def test_combined_run_is_bound_to_main_repository_push_and_head(self):
        import json
        path = self.build / "event.json"
        env = dict(self.github, GITHUB_EVENT_NAME="push", GITHUB_REPOSITORY="fantuz/KORG-VOLCA-revival",
                   GITHUB_EVENT_PATH=str(path))
        head = dict(id=env["GITHUB_SHA"], message="Studio 2.42 [studio-full] (#1)")
        path.write_text(json.dumps(dict(ref=env["GITHUB_REF"], head_commit=head)))
        self.assertTrue(checks.approved_event(env))
        for change in (dict(GITHUB_SHA="0"*40), dict(GITHUB_REPOSITORY="other/fork"), dict(GITHUB_REF="refs/heads/test")):
            self.assertFalse(checks.approved_event({**env, **change}))
        for title in ("Studio", "Studio\n[studio-full]"):
            path.write_text(json.dumps(dict(ref=env["GITHUB_REF"], head_commit=dict(head, message=title))))
            self.assertFalse(checks.approved_event(env))

    def test_refuse_local_self_hosted_unapproved_or_wrong_arch(self):
        with patch.object(checks.sys, "platform", "win32"), patch("platform.machine", return_value="AMD64"):
            self.assertEqual(checks.check_runner(self.github), "Windows-X64")
            for key in self.github:
                env = self.github.copy()
                del env[key]
                with self.subTest(missing=key), self.assertRaises(RuntimeError):
                    checks.check_runner(env)
            for wrong in ({"RUNNER_ENVIRONMENT": "self-hosted"}, {"RUNNER_ARCH": "ARM64"},
                          {"GITHUB_EVENT_NAME": "pull_request"}, {"GITHUB_REF": "refs/heads/feature"},
                          {"GITHUB_SHA": "deadbeef"}, {"STUDIO_INSTALL_CHECK": "0"}):
                with self.subTest(changed=wrong), self.assertRaises(RuntimeError):
                    checks.check_runner({**self.github, **wrong})
        with patch.dict(os.environ, {}, clear=True), self.assertRaises(RuntimeError):
            checks.main()
        self.assertFalse(pack.BUILD.exists())

    def test_inventory_is_exact_and_nonempty(self):
        file = self.dist / "tiny.zip"
        file.touch()
        for expected in ([], ["tiny.zip"], ["tiny.zip", "missing.deb"]):
            with self.subTest(expected=expected), self.assertRaises(ValueError):
                checks.inventory(self.dist, expected)
        file.write_bytes(b"synthetic")
        self.assertEqual(checks.inventory(self.dist, [file.name]), {file.name: pack.checksum(file)})

    def test_all_six_packages_bound_to_their_runner_version_and_commit(self):
        observed = {}
        for runner, names in release.native_files().items():
            with self.subTest(runner=runner), TemporaryDirectory(dir=self.build) as folder:
                root = Path(folder)
                receipt = root / "install-receipt.json"
                dist = root / "dist"
                dist.mkdir()
                for name in names:
                    (dist / name).write_bytes(name.encode())
                def fake(path, *_args):
                    observed[path.name] = runner
                    return {"loop": 32, "parts": 23}
                with (patch.dict(os.environ, self.github), patch.object(checks, "check_runner", return_value=runner),
                      patch.object(checks, "PACKAGE_DIR", dist), patch.object(checks, "RECEIPT", receipt),
                      patch.object(pack, "BUILD", root / "desktop"),
                      patch.object(checks, "run_upgrades", return_value={"tested": names}) as updates,
                      patch.multiple(checks, windows=fake, macos=fake, linux=fake, portable=fake)):
                    checks.main()
                    data = json.loads(receipt.read_text(encoding="utf-8"))
                    self.assertEqual(data["format"], "studio-install/1")
                    self.assertEqual((data["runner"], data["version"], data["commit"]),
                                     (runner, release.VERSION, self.github["GITHUB_SHA"]))
                    self.assertEqual(data["digests"], checks.inventory(dist, names))
                    self.assertEqual(set(data["launches"]), set(names))
                    self.assertEqual(data["upgrades"]["tested"], names)
                    updates.assert_called_once()
                    self.assertTrue(data["removed"] and data["projectPreserved"])
                    with self.assertRaises(FileExistsError):
                        checks.main()
        self.assertEqual(observed, {d.name: d.runner for d in release.downloads(release.VERSION) if d.runner})
        self.assertEqual(len(observed), 6)

    def test_windows_editions_run_and_publish_independent_evidence(self):
        runner = upgrade.WINDOWS
        names = release.native_files()[runner]
        for name in names:
            (self.dist / name).write_bytes(name.encode())
        full = checks.inventory(self.dist, names)
        commit = self.github["GITHUB_SHA"]
        checks_dir = self.build / "checks"
        prior = upgrade.previous_packages(runner)
        combined = None
        for edition, expected in (("setup", ".exe"), ("portable", ".zip")):
            name, = (n for n in names if n.endswith(expected))
            old = name.replace(pack.VERSION, upgrade.PREVIOUS)
            root = checks_dir / ("install-" + runner + "-" + edition)
            root.mkdir(parents=True)
            receipt = root / "install-receipt.json"
            valid = dict(fromVersion=upgrade.PREVIOUS, fromSha256=prior[old], toSha256=full[name],
                         samples=3, reopened=True, restarted=True, removed=True, checkpoint="c"*64,
                         project="a"*64, draft="d"*64, sampleDigest="1"*64, rolledBack=True, retried=True,
                         interruptedAt=upgrade.INTERRUPTED, snapshotSha256="b"*64, restoredSha256="b"*64,
                         verifiedExits=upgrade.STAGES)
            with (patch.dict(os.environ, self.github, STUDIO_INSTALL_EDITION=edition),
                  patch.object(checks, "check_runner", return_value=runner),
                  patch.object(checks, "RECEIPT", receipt), patch.object(pack, "BUILD", root / "desktop"),
                  patch.object(checks, "install", return_value=dict(loop=32, parts=23, restoreTrials=13)) as clean,
                  patch.object(checks, "run_upgrades", return_value={name: valid}) as update):
                checks.main()
            clean.assert_called_once()
            self.assertEqual(clean.call_args.args[0], self.dist / name)
            self.assertEqual(update.call_args.args[2:], ({name: full[name]}, edition))
            rows = [json.loads(row) for row in (root / "install-progress.jsonl").read_text().splitlines()]
            self.assertEqual((rows[0]["edition"], rows[-1]["state"]), (edition, "complete"))
            summary = progress.summary(root / "install-progress.jsonl")
            self.assertIn(f"Windows-X64 · {edition}", summary)
            self.assertIn(f"| clean-install | {name} | complete |", summary)
            data = json.loads(receipt.read_bytes())
            self.assertEqual(data["edition"], edition)
            if not combined:
                combined = data
                del combined["edition"]
                with self.assertRaisesRegex(ValueError, "separate Windows"):
                    stage.verify_receipts(checks_dir, runner, commit, full)
            else:
                for section in ("digests", "launches", "upgrades"):
                    combined[section].update(data[section])
        setup_record = checks_dir / ("install-" + runner + "-setup") / "install-receipt.json"
        setup = json.loads(setup_record.read_bytes())
        for steps in (None, setup_steps.STEPS[:-1], setup_steps.STEPS[::-1]):
            setup_record.write_text(json.dumps(dict(setup, setupSteps=steps)))
            with self.assertRaisesRegex(ValueError, "Windows setup steps"):
                stage.verify_receipts(checks_dir, runner, commit, full, split_windows=True)
        original = dict(treeSha256="1"*64, profileSha256="b"*64, shortcutSha256="2"*64)
        recheck = dict(fileRole="executable", codes=[32, 0], samplesMs=[0, 104], result="available")
        busy = dict(exitCode=7, guard=setup_steps.GUARD, projectReopened=True, readerControlCode=32,
                    before=original, after=original,
                    probe=guard.decision("executable", "refused", [32]*9), recheck=recheck)
        for wrong in [None, dict(busy, exitCode=0), dict(busy, guard="other"), dict(busy, after={}),
                      dict(busy, readerControlCode=0), dict(busy, readerControlCode=32.0),
                      dict(busy, probe=None), dict(busy, probe=guard.decision("metadata", "refused", [32]*9)),
                      dict(busy, probe=guard.decision("executable", "refused", [32]*5)),
                      dict(busy, projectReopened=False), dict(busy, recheck=None),
                      dict(busy, recheck=dict(recheck, codes=[32, 32])),
                      dict(busy, recheck=dict(recheck, codes=[5, 0])),
                      dict(busy, recheck=dict(recheck, samplesMs=[0])),
                      dict(busy, recheck=dict(recheck, samplesMs=[101, 100])),
                      dict(busy, recheck=dict(recheck, samplesMs=[2100, 2200])),
                      dict(busy, recheck=dict(recheck, samplesMs=[5, 2001])),
                      dict(busy, recheck=dict(recheck, fileRole="editor")),
                      dict(busy, recheck=dict(recheck, result="still-busy")),
                      dict(busy, probe=guard.decision("executable", "refused", [5]*5)),
                      dict(busy, after=dict(original, treeSha256="0"*64)),
                      dict(busy, after=dict(original, shortcutSha256="0"*64))]:
            setup_record.write_text(json.dumps(dict(setup, setupSteps=setup_steps.STEPS, busyDestination=wrong)))
            with self.assertRaisesRegex(ValueError, "busy Windows destination"):
                stage.verify_receipts(checks_dir, runner, commit, full, split_windows=True)
        files = [dict(fileRole=r, codes=[0], samplesMs=[4], result="available") for r in guard.ROLES]
        reads = [dict(stage=s, version=setup_steps.exit_version(s), observerDelayMs=5, lastAvailableMs=9,
                      appClosedMs=-2, driverDoneMs=12,
                      files=files) for s in setup_steps.EXIT_ORDER]
        verified = dict(setup, setupSteps=setup_steps.STEPS, busyDestination=busy)
        for wrong in (None, reads[:-1], reads[::-1],
                      [*reads[:3], *reads[5:]],  # Archival ten-exit sequence cannot approve 2.31.
                      [*reads[:3], reads[4], reads[3], *reads[5:]],
                      [reads[0], *reads[2:]],
                      [reads[0], reads[2], *reads[2:]],
                      [dict(reads[0], driverDoneMs=21000, appClosedMs=20001), *reads[1:]],
                      [dict(reads[0], lastAvailableMs=2006,
                            files=[dict(files[0], samplesMs=[2001]), *files[1:]]), *reads[1:]],
                      [dict(reads[0], driverDoneMs=-1), *reads[1:]],
                      [dict(reads[0], appClosedMs=None), *reads[1:]],
                      [dict(reads[0], appClosedMs=13), *reads[1:]],
                      [dict(reads[0], driverDoneMs=True), *reads[1:]],
                      [dict(reads[0], followup=[]), *reads[1:]],
                      [dict(reads[0], lastAvailableMs=5), *reads[1:]],
                      [dict(reads[0], files=files[::-1]), *reads[1:]],
                      [dict(reads[0], files=[dict(files[0], codes=[5]), *files[1:]]), *reads[1:]]):
            setup_record.write_text(json.dumps(dict(verified, exitReads=wrong)))
            with self.assertRaisesRegex(ValueError, "Windows exit reads"):
                stage.verify_receipts(checks_dir, runner, commit, full, split_windows=True)
        setup_record.write_text(json.dumps(dict(verified, exitReads=reads)))
        stage.verify_receipts(checks_dir, runner, commit, full, split_windows=True)
        for key, wrong in (("edition", "setup"), ("commit", "a"*40), ("digests", full), ("upgrades", {})):
            receipt.write_text(json.dumps({**data, key: wrong}))
            with self.subTest(key=key), self.assertRaises(ValueError):
                stage.verify_receipts(checks_dir, runner, commit, full)
        receipt.write_text(json.dumps(data))
        legacy = self.build / "legacy"
        folder = legacy / ("install-" + runner)
        folder.mkdir(parents=True)
        (folder / "install-receipt.json").write_text(json.dumps(combined))
        stage.verify_receipts(legacy, runner, commit, full)
        with self.assertRaisesRegex(ValueError, "separate Windows"):
            stage.verify_receipts(legacy, runner, commit, full, split_windows=True)
        (checks_dir / folder.name).mkdir()
        with self.assertRaisesRegex(ValueError, "separate Windows"):
            stage.verify_receipts(checks_dir, runner, commit, full)

    def setup_host(self):
        """Fake Inno and the Electron process. Exercise real handoffs, checks and cleanup."""
        source = self.root / "source"
        (source / "docs").mkdir(parents=True)
        (source / "docs/Prism-Circuit.mid").write_bytes(b"prism")
        (source / "desktop").mkdir()
        (source / "desktop/package.json").write_text(json.dumps(dict(version=pack.VERSION)))
        for resource in ["studio.html", "docs/monotribe.html", "docs/solo.html", "docs/bass.html", "docs/keys-solo.html", "docs/beats.html", "docs/kick-solo.html", "docs/nubass.html", "docs/drum.html", "docs/fm-solo.html", "desktop/solo_wake.cjs", "desktop/main.cjs", "LICENSE", "NOTICE.md"]:
            (source / resource).write_text(resource)
        self.enterContext(patch.object(pack, "ROOT", source))
        self.enterContext(patch.object(checks, "check_runner", return_value=upgrade.WINDOWS))
        self.enterContext(patch.dict(os.environ, self.github, STUDIO_INSTALL_EDITION="setup",
                                     GITHUB_RUN_ID="312", GITHUB_RUN_ATTEMPT="1",
                                     GITHUB_ENV=str(self.root / "handoff"), LOCALAPPDATA=str(self.root),
                                     APPDATA=str(self.root)))
        for name in release.native_files()[upgrade.WINDOWS]:
            (self.dist / name).write_bytes(name.encode())
        setup, = self.dist.glob("*.exe")
        old = setup.name.replace(pack.VERSION, upgrade.PREVIOUS)
        pin = pack.checksum(source / "NOTICE.md")
        self.enterContext(patch.object(upgrade, "previous_packages", return_value={old: pin}))
        def fetch(runner, work, edition):
            (work / old).write_text("NOTICE.md")
        self.enterContext(patch.object(upgrade, "fetch_previous", side_effect=fetch))
        self.enterContext(patch.object(upgrade, "EDITOR_SHA", pin))
        target = self.root / "Programs" / pack.TITLE
        shortcut = self.root / "Microsoft/Windows/Start Menu/Programs" / (pack.TITLE + ".lnk")
        shortcut.parent.mkdir(parents=True)
        self.installs = []
        self.registration = None
        self.busy_result = 7
        self.busy_message = probe_log("executable", *([32] * 9)) + setup_steps.GUARD
        self.busy_mutation = None
        self.enterContext(patch.object(setup_steps, "CONTROL_SECONDS", 0))
        def held(path):
            work = pack.BUILD / "setup-test"
            if (work / "reopen-reader-ready").exists() and not (work / "reopen-reader-finished").exists():
                self.assertEqual(path, target / checks.WIN_EXE)
                return 32
            return 0
        self.read_probe.side_effect = held
        self.enterContext(patch.object(checks, "windows_registration", side_effect=lambda: self.registration))

        def fake_uninstall(path, *flags, timeout):
            if path == target / "unins000.exe":
                self.installs.append("uninstall")
                target.rename(self.root / ("removed" + str(len(self.installs))))
                shortcut.unlink()
                self.registration = None
                return
            self.fail("Unexpected command")

        def fake_inno(path, log, timeout):
            self.assertIn(path.name, (setup.name, old))
            if timeout == 60:
                self.assertEqual(path, setup)
                self.assertEqual(self.registration, upgrade.PREVIOUS)
                self.assertTrue((pack.BUILD / "setup-test/reopen-reader-finished").is_file())
                self.assertTrue((pack.BUILD / "setup-test/reopen-ready").is_file())
                self.assertFalse((pack.BUILD / "setup-test/reopen-finished").exists())
                if self.busy_mutation:
                    self.busy_mutation(target)
                log.write_text(self.busy_message, encoding="utf-16")
                if self.busy_result:
                    raise subprocess.CalledProcessError(self.busy_result, "synthetic")
                return
            if path == setup:
                code = 0 if self.registration else 3
                initial = "".join(probe_log(role, code) for role in guard.ROLES)
                placed = "".join(f"{guard.PLACEMENT}{role} {state}\n"
                                 for role in guard.ROLES for state in ("begin", "complete"))
                log.write_text("Private path\n" + initial + initial.replace(guard.MARKER, guard.FINAL) + placed)
            self.registration = pack.VERSION if path == setup else upgrade.PREVIOUS
            self.installs.append(self.registration)
            app = target / "resources/app"
            app.mkdir(parents=True, exist_ok=True)
            shortcut.touch()
            (target / checks.WIN_EXE).touch()
            (target / "unins000.exe").touch()
            (app / "package.json").write_text(json.dumps(dict(version=self.registration)))
            for item in ["studio.html", "docs/monotribe.html", "docs/solo.html", "docs/bass.html", "docs/keys-solo.html", "docs/beats.html", "docs/kick-solo.html", "docs/nubass.html", "docs/drum.html", "docs/fm-solo.html", "desktop/solo_wake.cjs", "desktop/main.cjs", "LICENSE", "NOTICE.md"]:
                (app / Path(item).name).write_text(item)
            if path.name == old:
                (app / "studio.html").write_text("NOTICE.md")

        def fake_driver(trial, phase, version):
            work = trial.work
            if phase in setup_steps.REOPENS:
                self.assertEqual(version, upgrade.PREVIOUS)
                song = work / setup_steps.REOPENS[phase] / "song"
                self.assertEqual(song.read_bytes(), b"earlier")
                if phase != "reopen":
                    self.assertFalse((work / "reopened").exists())
                song.write_bytes(b"modified copy")
                (work / (phase + "-ready")).touch(exist_ok=False)
                deadline = time.monotonic() + 5
                while not (work / (phase + "-finished")).exists():
                    self.assertLess(time.monotonic(), deadline)
                    time.sleep(.005)
            stamp = work / (phase + "-exit-ms")
            scratch = stamp.with_suffix(".tmp")
            exited = time.time_ns() // 1_000_000
            scratch.write_text(str(exited))
            scratch.rename(stamp)
            (work / (phase + "-close-ms")).write_text(str(exited - 1))
            with (self.build / "exit-progress.jsonl").open("a") as handle:
                print(json.dumps(dict(state="exited", stage=phase, version=version)), file=handle)
            if phase == "seed":
                (work / "Performance.mid").write_bytes(b"external file")
                (work / "profile").mkdir()
                (work / "profile/song").write_bytes(b"earlier")
                data = dict(project=pack.checksum(work / "Performance.mid"), draft="d"*64, checkpoint="b"*64, sampleDigest="1"*64)
                (work / "earlier.json").write_text(json.dumps(data))
                return
            label = "pending" if phase == "open" else phase
            payload = dict(trial.before, samples=3)
            if phase in ("launch-only", "launch-repeat"):
                del payload["project"]
            (work / (label + ".json")).write_text(json.dumps(payload))

        self.enterContext(patch.object(pack, "smoke", return_value=dict(loop=32, parts=23, restoreTrials=13)))
        self.enterContext(patch.object(pack, "run", side_effect=fake_uninstall))
        self.enterContext(patch.object(checks.WindowsInstall, "invoke", side_effect=fake_inno))
        self.enterContext(patch.object(upgrade.Upgrade, "drive", fake_driver))
        return setup

    def run_setup_step(self, step):
        setup_steps.main(step)
        if step != "remove":
            key, value = (self.root / "handoff").read_text().splitlines()[-1].split("=")
            os.environ[key] = value

    def through_setup_step(self, step):
        self.setup_host()
        for current in setup_steps.STEPS[:setup_steps.STEPS.index(step) + 1]:
            self.run_setup_step(current)

    def test_busy_probe_rejects_an_ordinary_success(self):
        self.through_setup_step("seed")
        self.busy_result = 0
        with self.assertRaisesRegex(ValueError, "unexpectedly accepted"):
            self.run_setup_step("busy")
        self.assertFalse(self.receipt.exists())

    def test_busy_probe_rejects_an_unrelated_exit(self):
        self.through_setup_step("seed")
        self.busy_result = 5
        with self.assertRaises(subprocess.CalledProcessError) as err:
            self.run_setup_step("busy")
        self.assertEqual(err.exception.returncode, 5)
        self.assertFalse(self.receipt.exists())

    def test_busy_probe_requires_the_preflight_marker(self):
        self.through_setup_step("seed")
        self.busy_message = "Different preparation failure"
        with self.assertRaisesRegex(ValueError, "did not identify"):
            self.run_setup_step("busy")
        self.assertFalse(self.receipt.exists())

    def test_probe_parser_preserves_retry_codes_and_rejects_ambiguous_records(self):
        exe = probe_log("executable", 32, 33, 0)
        editor = probe_log("editor", 0)
        metadata = probe_log("metadata", 3)
        complete = exe + editor + metadata
        expected = [guard.decision("executable", "ready", [32, 33, 0]),
                    guard.decision("editor", "ready", [0]), guard.decision("metadata", "absent", [3])]
        for encoding in ("utf-8", "utf-16", "utf-16-le"):
            self.assertEqual(guard.parse(complete.encode(encoding)), expected)
        for broken in (exe, exe + exe + metadata, editor + exe + metadata,
                       complete.replace("ready 3", "ready 4"), complete.replace("waiting 2", "refused 2"),
                       complete.replace("absent 1 3", "absent 1 5"), complete + editor,
                       complete.replace("editor", "private"), complete.replace("33", "98765432123"),
                       complete.replace("ready 1 0", "ready 1 0 private")):
            self.assertEqual(guard.parse(broken.encode()), [])

    def test_only_uninterrupted_sharing_conflicts_get_the_extra_waits(self):
        def parse(*codes, legacy=False):
            return guard.parse(probe_log("executable", *codes).encode(), legacy=legacy)
        short, full = [32] * 5, [32] * 9
        self.assertFalse(parse(*short))
        self.assertTrue(parse(*short, legacy=True))
        self.assertFalse(parse(*full, legacy=True))
        self.assertTrue(parse(*full))
        self.assertFalse(parse(*full, 32))
        for other in (5, 33, 123):
            self.assertTrue(parse(other, *short[1:]))
            self.assertFalse(parse(other, *short))
            self.assertTrue(parse(*short, other))
            self.assertFalse(parse(*short, other, 32))

    def test_recheck_stops_on_non_lock_errors_or_at_observation_limit(self):
        for code in (2, 3, 5, 123, OSError("PRIVATE")):
            self.read_probe.side_effect = [code]
            obs = guard.observe(self.root, "metadata")
            self.assertEqual(obs["result"], "failed")
            self.assertEqual(obs["codes"], [-1 if isinstance(code, OSError) else code])
        self.read_probe.side_effect = None
        self.read_probe.return_value = 32
        with patch.object(guard, "time") as clock:
            clock.monotonic.side_effect = [0] + [i/10 for i in range(21)]
            obs = guard.observe(self.root, "editor")
            self.assertEqual(clock.sleep.call_count, 20)
            self.assertEqual(obs, dict(fileRole="editor", codes=[32]*21,
                                       samplesMs=list(range(0, 2001, 100)), result="still-busy"))

    def test_released_reader_after_ordinary_refusal_does_not_pass_or_repeat_setup(self):
        self.through_setup_step("restore")
        self.read_probe.reset_mock()
        self.read_probe.side_effect = [0, 32, 33, 0]  # pre-Setup executable, then editor checks

        def refused(package, log, timeout):
            log.write_text("PRIVATE LOG\n" + probe_log("executable", 0)
                           + probe_log("editor", *([32]*9)) + setup_steps.GUARD)
            raise subprocess.CalledProcessError(7, package.name)

        with (patch.object(checks.WindowsInstall, "invoke", side_effect=refused) as installer,
              self.assertRaises(subprocess.CalledProcessError) as exc):
            self.run_setup_step("retry")
        self.assertEqual(exc.exception.returncode, 7)
        installer.assert_called_once()
        self.assertEqual(self.read_probe.call_count, 4)
        self.assertEqual(self.read_probe.call_args_list[0].args[0], checks.WindowsInstall().executable)
        self.assertEqual(self.read_probe.call_args.args[0], checks.WindowsInstall().resources / "app/studio.html")
        journal = self.build / "install-progress.jsonl"
        events = [json.loads(line) for line in journal.read_text().splitlines()]
        obs = [r for r in events if r["phase"] == "setup-recheck"][-1]
        self.assertEqual((obs["state"], obs["fileRole"], obs["codes"]), ("available", "editor", [32, 33, 0]))
        self.assertIn("| setup-recheck | editor | available |", progress.summary(journal))
        self.assertNotIn("PRIVATE", journal.read_text())
        self.assertFalse(self.receipt.exists())

    def test_busy_control_with_no_confirmed_release_fails(self):
        self.through_setup_step("seed")
        self.read_probe.side_effect = [0]*12 + [32] + [0]*6 + [2]
        with self.assertRaisesRegex(ValueError, "busy Windows destination"):
            self.run_setup_step("busy")
        self.assertFalse(self.receipt.exists())

    def test_reader_control_must_observe_a_real_sharing_violation_before_setup(self):
        self.through_setup_step("seed")
        self.read_probe.side_effect = None
        with patch.object(checks.WindowsInstall, "invoke") as invoke, self.assertRaisesRegex(
                ValueError, "Reader did not prevent"):
            self.run_setup_step("busy")
        invoke.assert_not_called()
        self.assertFalse((pack.BUILD / "setup-test/step-busy.json").exists())
        self.assertFalse(self.receipt.exists())

    def test_launch_only_conflict_stops_before_import_or_setup(self):
        self.through_setup_step("seed")
        self.read_probe.side_effect = [5, 0, 0]
        with patch.object(checks.WindowsInstall, "invoke") as invoke, self.assertRaisesRegex(
                ValueError, "Exclusive access unavailable"):
            self.run_setup_step("busy")
        invoke.assert_not_called()
        self.process_count.assert_not_called()
        self.assertIn("launch-only · executable | failed", progress.summary(self.build / "install-progress.jsonl"))
        self.assertFalse((pack.BUILD / "setup-test/reopen-only-ready").exists())
        self.assertFalse(self.receipt.exists())

    def test_reference_reopen_conflict_stops_before_running_setup(self):
        self.through_setup_step("seed")
        self.read_probe.side_effect = [0, 0, 0, 5, 0, 0]
        with patch.object(checks.WindowsInstall, "invoke") as invoke, self.assertRaisesRegex(
                ValueError, "Exclusive access unavailable"):
            self.run_setup_step("busy")
        invoke.assert_not_called()
        self.process_count.assert_not_called()
        self.assertIn("reopen-only · executable | failed", progress.summary(self.build / "install-progress.jsonl"))
        self.assertFalse((pack.BUILD / "setup-test/step-busy.json").exists())

    def test_transient_exit_marker_access_is_bounded(self):
        marker = Path("only-the-driver-stamp")
        with patch.object(Path, "read_text", side_effect=[PermissionError(), "42"]), \
                patch.object(setup_steps.time, "sleep") as pause:
            self.assertEqual(setup_steps.read_exit_stamp(marker), 42)
            pause.assert_called_once_with(.01)
        with patch.object(Path, "read_text", side_effect=PermissionError()) as read, \
                patch.object(setup_steps.time, "sleep"), self.assertRaises(PermissionError):
            setup_steps.read_exit_stamp(marker)
        self.assertEqual(read.call_count, 6)
        with patch.object(Path, "read_text", return_value="invalid"), self.assertRaises(ValueError):
            setup_steps.read_exit_stamp(marker)

    def test_delayed_exit_stamp_keeps_the_original_timestamp(self):
        with patch.object(Path, "read_text", side_effect=[PermissionError()] * 5 + ["12345"]), \
                patch.object(setup_steps.time, "sleep") as pause:
            self.assertEqual(setup_steps.read_exit_stamp(Path("only-the-driver-stamp")), 12345)
        self.assertEqual([call.args[0] for call in pause.call_args_list], [.01, .02, .04, .08, .16])
        with patch.object(Path, "read_text", side_effect=FileNotFoundError()), \
                patch.object(setup_steps.time, "sleep") as pause, self.assertRaises(FileNotFoundError):
            setup_steps.read_exit_stamp(Path("only-the-driver-stamp"))
        pause.assert_not_called()

    def test_observer_rechecks_only_roles_still_busy(self):
        self.read_probe.side_effect = [32, 0, 33, 32, 0, 0]
        with patch.object(guard, "time") as clock:
            clock.monotonic.side_effect = [0, 0, 0, 0, .1, .1, .2]
            rows = guard.observe_roles(dict(zip(guard.ROLES, ["exe", "html", "json"], strict=True)))
        self.assertEqual([r["samplesMs"] for r in rows], [[0, 100, 200], [0], [0, 100]])
        self.assertEqual([c.args[0] for c in self.read_probe.call_args_list],
                         ["exe", "html", "json", "exe", "json", "exe"])

    def test_final_wake_must_finish_within_two_seconds(self):
        # Use the last short sleep to model an ordinary 16 ms overshoot,
        # a precise boundary and success past the deadline.
        for extra, accepted in ((16, True), (20, True), (21, False), (250, False)):
            now = 0

            def sleep(delay):
                nonlocal now
                now += round(delay * 1000)
                if now == guard.FINAL_READ_MS:
                    now += extra

            self.read_probe.side_effect = [32]*20 + [0]
            with patch.object(guard, "time") as clock:
                clock.monotonic.side_effect = lambda: now / 1000
                clock.sleep.side_effect = sleep
                row = guard.observe(self.root, "executable")
            self.assertEqual(row["samplesMs"][-1], 1980 + extra)
            self.assertEqual(row["result"], "available" if accepted else "late")
            self.assertEqual(guard.released(row), accepted)
            self.assertEqual(guard.released(dict(row, result="available")), accepted)

    def test_slow_success_on_first_read_cannot_pass_as_a_single_sample(self):
        with patch.object(guard.time, "monotonic", side_effect=[0, 2.0003]):
            row = guard.observe(self.root, "executable")
        self.assertEqual((row["codes"], row["result"]), ([0], "late"))
        self.assertFalse(guard.released(row))
        self.assertFalse(guard.released(dict(row, samplesMs=[5250], result="available")))

    def test_replay_227_refused_reopen_and_late_release_with_unknown_process_count(self):
        archive = Path(__file__).resolve().parents[1] / "workstation/windows-lock-2.27.json"
        events = json.loads(archive.read_bytes())["failedSetupJobs"][0]["events"]
        gate = [r for r in events if r["phase"] == "exit-read"]
        later, = [r for r in events if r["phase"] == "exit-followup"]
        self.assertEqual([r["fileRole"] for r in gate], list(guard.ROLES))
        self.assertEqual(later["samplesMs"][-2:], [5000, 5250])
        self.through_setup_step("seed")
        self.process_count.side_effect = subprocess.TimeoutExpired("PRIVATE", 8)
        # Five controls succeed without a competing installer. Replay all
        # recorded read results in order on the subsequent busy control.
        executable, editor, metadata = gate
        self.read_probe.side_effect = ([0]*12 + [32] + [0]*3 + [r["codes"][0] for r in gate]
                                       + executable["codes"][1:] + later["codes"] + [0, 0, 0] + [0, 32, 0])
        times = ([0]*15 + [r["samplesMs"][0] for r in gate] + executable["samplesMs"][1:])
        for previous, current in zip([times[-1], *later["samplesMs"][:-1]], later["samplesMs"], strict=True):
            times.extend([previous, current])
        with (patch.object(guard, "time") as clock,
              patch.object(setup_steps, "time", wraps=time) as driver_clock,
              self.assertRaisesRegex(ValueError, "Exclusive access unavailable")):
            driver_clock.monotonic.return_value = 10
            # Append synthetic post-snapshot reads to the unchanged historical trace.
            times.extend([times[-1] + lag for lag in (200, 325, 450, 700, 1200, 2200)])
            clock.monotonic.side_effect = [10 + ms/1000 for ms in times]
            self.run_setup_step("busy")
        journal = self.build / "install-progress.jsonl"
        records = [json.loads(line) for line in journal.read_text().splitlines()]
        observed = [r for r in records if r.get("stage") == "reopen" and
                    r["phase"] in ("exit-read", "exit-followup")]
        for actual, expected in zip(observed, [executable, editor, metadata, later], strict=True):
            for field in ("phase", "stage", "fileRole", "state", "codes", "samplesMs"):
                self.assertEqual(actual[field], expected[field])
        recurrence, = [r for r in records if r["phase"] == "exit-recurrence"]
        self.assertEqual(recurrence["codes"], [0, 32, 0])
        self.assertEqual(recurrence["samplesMs"], [5950, 6450, 7450])
        self.assertIn("Process count unavailable", progress.summary(journal))
        self.assertIn("Restart Manager unavailable", progress.summary(journal))
        self.assertNotIn("PRIVATE", journal.read_text())
        self.assertFalse((pack.BUILD / "setup-test/step-busy.json").exists())
        self.assertFalse(self.receipt.exists())

    def test_resource_query_keeps_only_counts_and_discards_process_details(self):
        self.assertEqual(ctypes.sizeof(file_users._Entry), 668)
        self.assertEqual(file_users._Entry.app_type.offset, 652)
        api = Mock()
        self.manager.side_effect = None
        self.manager.return_value = api
        api.RmStartSession.return_value = api.RmEndSession.return_value = api.RmRegisterResources.return_value = 0

        def users(handle, needed, count, entries, reasons):
            self.assertEqual(count._obj.value, len(entries))
            count._obj.value = 5
            for i, kind in enumerate([1, 2, 3, 5, 123456]):
                entries[i].app_type = kind
                entries[i].pid = 70200 + i
                entries[i].created[:] = [i + 1, 44444] if i != 4 else [0, 0]
                entries[i].app[0] = ord("X")
                entries[i].session = 11111
            return 0

        api.RmGetList.side_effect = users
        # One unknown start, one reused ID, one untracked user, one
        # exact match and a Restart Manager entry lacking a start time.
        with patch.object(file_users, "_created", side_effect=[OSError("PRIVATE"), (123, 44444), (4, 44444)]):
            known = file_users.test_processes(70200, 70201, 70203)
        lookup = file_users.snapshot(self.root / "PRIVATE", known=known)
        self.assertEqual(lookup, dict(state="observed", categories=dict(window=2, service=1, console=1, other=1),
                                      matches=dict(test=1, other=1, uncertain=3), verifiedTestProcesses=2))
        api.RmEndSession.assert_called_once()
        api.RmShutdown.assert_not_called()
        api.RmRestart.assert_not_called()

    def test_driver_uses_only_private_identity_frame_and_no_stale_identities(self):
        trial = setup_steps.ObservedUpgrade(None, self.root, {}, app=None, readings=[])
        fake = Mock(pid=70167)
        fake.poll.return_value = None
        for frame in [b"", b"VR31", b"bad!1234", b"VR31" + bytes(4), b"VR31" + (70205).to_bytes(4, "little")]:
            trial.known = {}
            fake.stdout = BytesIO(frame)
            with patch.object(file_users, "_created", return_value=(45, 56)):
                trial.identify_driver(fake)
            if len(frame) == 8 and frame.startswith(b"VR31") and any(frame[4:]):
                self.assertEqual(set(trial.known), {os.getpid(), fake.pid, 70205})
            else:
                self.assertEqual(trial.known, {})

    def test_setup_driver_capture_uses_private_pipe_and_preserves_exit_status(self):
        trial = setup_steps.ObservedUpgrade(None, self.root, {}, app=None, readings=[])
        trial.executable = self.root / "placeholder"
        for alive, status in [(True, 0), (False, 75)]:
            trial.known = {}
            fake = Mock(pid=70167, stdout=BytesIO(b"VR31" + (70205).to_bytes(4, "little")))
            fake.poll.return_value = None if alive else status
            fake.wait.return_value = status
            with (patch.object(subprocess, "Popen") as start,
                  patch.object(file_users, "_created", return_value=(45, 56)) as created):
                start.return_value.__enter__.return_value = fake
                if status:
                    with self.assertRaises(subprocess.CalledProcessError) as result:
                        trial.run_driver("open", pack.VERSION)
                    self.assertEqual(result.exception.returncode, 75)
                else:
                    trial.run_driver("seed", upgrade.PREVIOUS)
                self.assertIs(start.call_args.kwargs["stdout"], subprocess.PIPE)
                self.assertEqual(start.call_args.kwargs["env"]["STUDIO_SETUP_OBSERVER"], "pipe")
                self.assertEqual(created.call_count, 3 if alive else 0)
                self.assertEqual(len(trial.known), 3 if alive else 0)

    def test_missing_private_frame_never_classifies_a_user_as_known_or_other(self):
        entry = file_users._Entry(pid=123, app_type=4)
        entry.created[:] = [7, 9]
        self.assertEqual(file_users._counts([entry], {})["matches"], dict(test=0, other=0, uncertain=1))

    def test_unavailable_resource_query_closes_only_started_sessions(self):
        self.manager.side_effect = None
        for method, error in (("RmStartSession", 353), ("RmRegisterResources", 5),
                              ("RmGetList", 234), ("RmEndSession", 6)):
            api = Mock()
            self.manager.return_value = api
            for name in ("RmStartSession", "RmRegisterResources", "RmGetList", "RmEndSession"):
                getattr(api, name).return_value = error if method == name else 0
            self.assertEqual(file_users.snapshot(self.root / "PRIVATE"), dict(state="unknown", winerror=error))
            self.assertEqual(api.RmEndSession.call_count, int(method != "RmStartSession"))
        api.RmGetList.side_effect = OSError("PRIVATE")
        self.assertEqual(file_users.snapshot(self.root / "PRIVATE"), dict(state="unknown"))
        self.assertEqual(api.RmEndSession.call_count, 2)

    def test_release_snapshot_requires_confirmed_read_and_separate_intervals(self):
        paths = dict(zip(guard.ROLES, ("exe", "html", "json"), strict=True))
        gate = [dict(fileRole=role, startedMs=1990, endedMs=2010, state="observed",
                     categories={"console": 1}) for role in guard.ROLES]
        follow = [dict(fileRole="executable", result="still-busy", codes=[32], samplesMs=[2240]),
                  dict(fileRole="editor", result="available", codes=[32, 0], samplesMs=[2250, 2500]),
                  dict(fileRole="metadata", result="failed", codes=[5], samplesMs=[2275])]
        original = json.dumps([gate, follow])
        same = dict(state="observed", categories={"console": 1})
        empty = dict(state="observed", categories={})
        for ended, result, expected in [(2010, same, "same"), (2010, empty, "changed"),
                                        (2010, dict(state="unknown"), "unknown"),
                                        (2500, empty, "unknown"), (2510, same, "unknown")]:
            with self.subTest(ended=ended, result=result):
                samples = [dict(r, endedMs=ended) for r in gate]
                with (patch.object(file_users, "snapshot", return_value=result) as lookup,
                      patch.object(file_users, "time") as watch):
                    watch.monotonic.side_effect = [12.52, 12.56]
                    after, = file_users.after_release(paths, samples, follow, 10)
                lookup.assert_called_once_with("html", known=None)
                self.assertEqual(after, dict(fileRole="editor", startedMs=2520, endedMs=2560,
                                             firstFreeMs=2500, comparison=expected, **result))
        self.assertEqual(json.dumps([gate, follow]), original)
        self.assertEqual(file_users.after_release(paths, [], follow, 10), [])
        self.assertEqual(file_users.after_release(paths, gate, [], 10), [])

    def test_replay_230_sharing_windows_and_bracket_private_match_counts(self):
        archive = Path(__file__).resolve().parents[1] / "workstation/installations-2.30.json"
        attempts = json.loads(archive.read_bytes())["interruptedAttempts"]
        self.assertEqual([r["stage"] for r in attempts], ["restart", "retry-restart"])
        for attempt, first_free in zip(attempts, [5015, 6265], strict=True):
            events = [r for r in attempt["exitReads"] if r["stage"] == attempt["stage"]]
            gate = [r for r in events if r["phase"] == "exit-read"]
            later, = [r for r in events if r["phase"] == "exit-followup"]
            initial, = [r for r in events if r["phase"] == "exit-resources"]
            released, = [r for r in events if r["phase"] == "exit-resources-after"]
            self.assertFalse(guard.released(gate[0]))
            self.assertEqual(later["samplesMs"][-1], first_free)
            # 2.30 has no identity evidence. Exercise missing and synthetic
            # identities on its actual query intervals without attributing it.
            paths = {"executable": self.root / "PRIVATE"}
            timing = [r[k]/1000 for r in (initial, released) for k in ("startedMs", "endedMs")]
            for known, seen, outcome in [({}, (7, 8), "unknown"),
                                         ({123: (7, 8)}, (7, 8), "changed"),
                                         ({123: (7, 9)}, (7, 8), "unknown")]:
                user = file_users._Entry(pid=123, app_type=5)
                user.created[:] = seen
                before = file_users._counts([user], known)
                after = file_users._counts([], known)
                with (patch.object(file_users, "_query", side_effect=[before, after]) as lookup,
                      patch.object(file_users, "time") as clock):
                    clock.monotonic.side_effect = timing
                    hints = file_users.after_conflict(paths, gate, 0, known)
                    result, = file_users.after_release(paths, hints, [later], 0, known)
                    self.assertEqual([c.args[1] for c in lookup.call_args_list], [known, known])
                self.assertEqual((result["matchComparison"], result["deniedAgainMs"]), (outcome, 2250))
                self.assertEqual(result["comparison"], "changed")
                self.assertFalse(guard.released(gate[0]))
                if outcome == "changed":
                    report = self.root / f"{attempt['stage']}.jsonl"
                    with progress.recording(report, "host", "test"):
                        progress.event("exit-resources", stage=attempt["stage"], **hints[0])
                        progress.event("exit-resources-after", stage=attempt["stage"], **result)
                    self.assertIn("test 1 · other 0 · uncertain 0", progress.summary(report))
                    self.assertIn("test match counts changed", progress.summary(report))
                    self.assertNotIn("PRIVATE", report.read_text())
                    self.assertNotIn("pid", report.read_text())
                    # No intervening denial or overlapping queries cannot prove a change.
                    for end in (first_free-1, first_free):
                        with (patch.object(file_users, "_query", return_value=after),
                              patch.object(file_users, "time") as clock):
                            clock.monotonic.side_effect = timing[2:]
                            r, = file_users.after_release(paths, [dict(hints[0], endedMs=end)], [later], 0, known)
                        self.assertEqual((r["matchComparison"], r["deniedAgainMs"]), ("unknown", None))

    def test_replay_228_seed_lock_keeps_a_resource_hint_separate_from_the_failure(self):
        archive = Path(__file__).resolve().parents[1] / "workstation/installations-2.28.json"
        events = json.loads(archive.read_bytes())["interruptedAttempts"][0]["exitReads"]
        gate = [r for r in events if r["phase"] == "exit-read"]
        later, = [r for r in events if r["phase"] == "exit-followup"]
        self.assertEqual(later["samplesMs"][-2:], [4765, 5015])
        self.through_setup_step("clean")
        executable = gate[0]
        self.read_probe.side_effect = ([r["codes"][0] for r in gate]
                                       + executable["codes"][1:] + later["codes"] + [0, 0, 0] + [0, 32, 0])
        times = [r["samplesMs"][0] for r in gate] + executable["samplesMs"][1:]
        for previous, current in zip([times[-1], *later["samplesMs"][:-1]], later["samplesMs"], strict=True):
            times.extend([previous, current])
        # Synthetic category for the replay only. The original lock owner is unknown.
        synthetic = dict(state="observed", categories={"service": 2})
        def replay_follow(paths, gate, origin, known, follow):
            return follow(paths, gate, origin), []

        with (patch.object(file_users, "idle", return_value=dict(state="unknown", fileRole="executable",
                                                                startedMs=0, endedMs=2)),
              patch.object(file_users, "follow_during", side_effect=replay_follow),
              patch.object(file_users, "snapshot", side_effect=[synthetic, dict(state="observed", categories={})]) as lookup,
              patch.object(file_users, "time") as watch,
              patch.object(guard, "time") as clock, patch.object(setup_steps, "time", wraps=time) as driver_clock,
              self.assertRaisesRegex(ValueError, "Exclusive access unavailable")):
            watch.monotonic.side_effect = [11.984, 12.110, 15.019, 15.086]
            driver_clock.monotonic.return_value = 10
            # Append synthetic post-snapshot reads to the unchanged historical trace.
            times.extend([times[-1] + lag for lag in (200, 325, 450, 700, 1200, 2200)])
            clock.monotonic.side_effect = [10 + ms/1000 for ms in times]
            self.run_setup_step("seed")
        self.assertEqual([c.args for c in lookup.call_args_list], [(checks.WindowsInstall().executable,)] * 2)
        journal = self.build / "install-progress.jsonl"
        records = [json.loads(line) for line in journal.read_text().splitlines()]
        observed = [r for r in records if r["phase"] in ("exit-read", "exit-followup")]
        for actual, expected in zip(observed, [*gate, later], strict=True):
            for field in ("phase", "stage", "fileRole", "state", "codes", "samplesMs"):
                self.assertEqual(actual[field], expected[field])
        report = progress.summary(journal)
        self.assertIn("1984–2110 ms", report)
        self.assertIn("Restart Manager · service 2 · ownership unconfirmed", report)
        self.assertIn("first free read 5015 ms · category counts changed · original check failed", report)
        self.assertIn("5715 ms code 0 · 6215 ms code 32 · 7215 ms code 0", report)
        self.assertIn("three clear reads · 5215 → 0, 5340 → 0, 5465 → 0", report)
        after, = [r for r in records if r["phase"] == "exit-resources-after"]
        self.assertEqual((after["startedMs"], after["endedMs"], after["categories"]), (5019, 5086, {}))
        self.assertNotIn(str(self.root), journal.read_text())
        self.assertFalse((pack.BUILD / "setup-test/step-seed.json").exists())
        self.assertFalse(self.receipt.exists())

    def test_followup_only_for_unresolved_sharing_and_stops_on_changed_reason(self):
        gate = [dict(fileRole="executable", codes=[32], result="still-busy"),
                dict(fileRole="editor", codes=[33], result="still-busy"),
                dict(fileRole="metadata", codes=[32, 0], result="available")]
        paths = dict(zip(guard.ROLES, ["exe", "html", "json"], strict=True))
        before = json.dumps(gate)
        for reason in (0, 5, 33, 2, OSError("PRIVATE")):
            self.read_probe.reset_mock()
            self.read_probe.side_effect = [32, reason]
            with patch.object(guard, "time") as clock:
                clock.monotonic.side_effect = [12, 12.25, 12.25, 12.5]
                later, = guard.follow_sharing(paths, gate, 10)
            self.assertEqual([c.args[0] for c in self.read_probe.call_args_list], ["exe", "exe"])
            self.assertEqual(later["codes"], [32, -1 if isinstance(reason, OSError) else reason])
            self.assertEqual(later["samplesMs"], [2250, 2500])
            self.assertEqual(later["result"], "available" if reason == 0 else "failed")
            self.assertEqual(json.dumps(gate), before)

    def test_followup_shares_the_initial_deadline_and_has_a_sample_cap(self):
        gate = [dict(fileRole="editor", codes=[32], result="still-busy")]
        self.read_probe.return_value = 32
        with patch.object(guard, "time") as clock:
            clock.monotonic.return_value = 12
            later, = guard.follow_sharing({"editor": self.root}, gate, 10)
            self.assertEqual(later["result"], "still-busy")
            self.assertEqual(later["codes"], [32]*32)
            self.assertEqual(clock.sleep.call_count, 32)
        with patch.object(guard, "time") as clock:
            clock.monotonic.side_effect = [19.875, 20, 20]
            later, = guard.follow_sharing({"editor": self.root}, gate, 10)
            self.assertEqual(later["samplesMs"], [10000])
            clock.sleep.assert_called_once_with(.125)

    def test_late_release_retains_the_failed_checkpoint_and_cannot_restart(self):
        self.through_setup_step("busy")
        self.read_probe.reset_mock()
        self.read_probe.side_effect = [32, 0, 0] + [32]*20 + [32, 0] + [0, 32]
        # The observer's origin comes from setup_steps. Use a synthetic elapsed
        # clock so that the gate expires before the late release.
        with (patch.object(guard, "time") as clock,
              patch.object(setup_steps, "time", wraps=time) as driver_clock,
              self.assertRaisesRegex(ValueError, "Exclusive access unavailable")):
            driver_clock.monotonic.return_value = 10
            clock.monotonic.side_effect = [10]*3 + [10+i/10 for i in range(1, 21)] + [12, 12.25, 12.25, 12.5, 12.55, 12.675]
            self.run_setup_step("update")
        journal = self.build / "install-progress.jsonl"
        events = [json.loads(line) for line in journal.read_text().splitlines()]
        gate, later = [row for row in events if row["phase"] in ("exit-read", "exit-followup")
                       and row["stage"] == "open" and row["fileRole"] == "executable"]
        self.assertEqual((gate["phase"], gate["state"], gate["codes"]), ("exit-read", "still-busy", [32]*21))
        self.assertEqual((later["phase"], later["state"], later["codes"]), ("exit-followup", "available", [32, 0]))
        self.assertEqual(later["samplesMs"], [2250, 2500])
        self.assertEqual(later["appClosedMs"], -1)
        self.assertEqual(gate["driverDoneMs"], later["driverDoneMs"])
        after, = [row for row in events if row["phase"] == "exit-resources-after"]
        self.assertEqual((after["stage"], after["state"], after["comparison"], after["firstFreeMs"]),
                         ("open", "unknown", "unknown", 2500))
        self.assertEqual(after["recheck"]["result"], "busy again")
        self.assertEqual(after["recheck"]["codes"], [0, 32])
        self.assertNotIn("PRIVATE", journal.read_text())
        self.process_count.assert_called_once_with(checks.WindowsInstall().executable)
        counted, = [r for r in events if r["phase"] == "exit-processes"]
        self.assertEqual((counted["stage"], counted["matchingProcesses"]), ("open", 0))
        self.assertIn("Matching app processes 0", progress.summary(journal))
        self.assertIn("Original check failed", progress.summary(journal))
        self.assertFalse(any(r.get("stage") == "restart" for r in events))
        self.assertFalse((pack.BUILD / "setup-test/step-update.json").exists())
        self.assertFalse(self.receipt.exists())

    def test_after_exit_denial_preserves_evidence_and_stops_check(self):
        self.through_setup_step("clean")
        self.read_probe.side_effect = [0, 5, 0]
        with self.assertRaisesRegex(ValueError, "Exclusive access unavailable"):
            self.run_setup_step("seed")
        summary = progress.summary(self.build / "install-progress.jsonl")
        self.assertIn("seed · editor | failed", summary)
        self.assertFalse((pack.BUILD / "setup-test/step-seed.json").exists())

    def test_exit_seven_after_restore_retains_denial_without_paths(self):
        self.through_setup_step("restore")
        self.read_probe.reset_mock()
        journal = self.build / "install-progress.jsonl"
        message = "PRIVATE LOG\n" + probe_log("executable", 0) + probe_log("editor", 5, 5, 5, 5, 5)
        logs = []

        def failed(package, log, timeout):
            logs.append(log)
            log.write_text(message)
            raise subprocess.CalledProcessError(7, package.name)

        with (patch.object(checks.WindowsInstall, "invoke", side_effect=failed),
              self.assertRaises(subprocess.CalledProcessError)):
            self.run_setup_step("retry")
        self.assertFalse(logs[0].exists())
        self.read_probe.assert_called_once_with(checks.WindowsInstall().executable)
        events = [json.loads(line) for line in journal.read_text().splitlines()]
        linked = [r for r in events if r["phase"] == "setup-transition"][-1]
        self.assertEqual((linked["previous"], linked["step"], linked["beforeCode"], linked["codes"],
                          linked["exitCode"]), ("rollback", "retry", 0, [0], 7))
        probe = [r for r in events if r["phase"] == "setup-probe"][-1]
        self.assertEqual((probe["fileRole"], probe["reason"], probe["winerror"]), ("editor", "access-denied", 5))
        self.assertIn("access-denied", progress.summary(journal))
        self.assertNotIn("PRIVATE", journal.read_text())
        self.assertNotIn(str(self.root), journal.read_text())
        self.assertFalse(self.receipt.exists())
        self.assertFalse((pack.BUILD / "setup-test/step-retry.json").exists())

    def test_unknown_exit_seven_does_not_imply_a_lock(self):
        self.through_setup_step("busy")
        journal = self.build / "install-progress.jsonl"
        with (patch.object(checks.WindowsInstall, "invoke", side_effect=subprocess.CalledProcessError(7, "INNO")),
              self.assertRaises(subprocess.CalledProcessError)):
            self.run_setup_step("update")
        events = [json.loads(line) for line in journal.read_text().splitlines()]
        probe = [r for r in events if r["phase"] == "setup-probe"][-1]
        self.assertEqual(probe["state"], "unconfirmed")
        self.assertNotIn("winerror", probe)
        self.assertFalse(self.receipt.exists())

    def test_success_without_preflight_markers_does_not_authorize_update(self):
        self.through_setup_step("busy")
        with (patch.object(checks.WindowsInstall, "invoke", return_value=None),
              self.assertRaisesRegex(ValueError, "Missing Windows Setup")):
            self.run_setup_step("update")
        self.assertFalse(self.receipt.exists())

    def test_busy_control_requires_a_confirmed_executable_sharing_conflict(self):
        self.through_setup_step("seed")
        self.busy_message = probe_log("executable", 5, 5, 5, 5, 5) + setup_steps.GUARD
        with self.assertRaisesRegex(ValueError, "did not identify"):
            self.run_setup_step("busy")
        self.assertFalse(self.receipt.exists())

    def test_busy_probe_rejects_unrelated_new_file_in_the_installed_tree(self):
        self.through_setup_step("seed")
        # Even a name ignored by profile checks belongs to the program tree.
        self.busy_mutation = lambda target: (target / "SingletonCookie").write_bytes(b"unexpected")
        with self.assertRaisesRegex(ValueError, "changed installation"):
            self.run_setup_step("busy")
        self.assertFalse(self.receipt.exists())

    def test_busy_probe_rejects_a_modified_profile(self):
        self.through_setup_step("seed")
        profile = pack.BUILD / "setup-test/profile/song"
        self.busy_mutation = lambda _: profile.write_bytes(b"unexpected")
        with self.assertRaisesRegex(ValueError, "changed installation"):
            self.run_setup_step("busy")
        self.assertFalse(self.receipt.exists())

    def test_changed_installation_after_busy_check_cannot_be_overwritten(self):
        self.through_setup_step("busy")
        (self.root / "Programs" / pack.TITLE / "extra.dll").touch()
        with self.assertRaisesRegex(ValueError, "Original installation changed"):
            self.run_setup_step("update")
        self.assertEqual(self.installs[-1], upgrade.PREVIOUS)
        self.assertFalse(self.receipt.exists())

    def test_rollback_alone_cannot_authorize_retry(self):
        self.through_setup_step("rollback")
        self.assertEqual(self.registration, upgrade.PREVIOUS)
        self.assertFalse((pack.BUILD / "setup-test/recovered").exists())
        with self.assertRaises(FileNotFoundError):
            self.run_setup_step("retry")
        self.assertFalse(self.receipt.exists())

    def test_changed_exit_evidence_cannot_authorize_restart(self):
        self.through_setup_step("retry")
        log = self.build / "exit-progress.jsonl"
        exits = log.read_text().splitlines()
        self.assertEqual([json.loads(row)["stage"] for row in exits], setup_steps.EXIT_ORDER[:-1])
        log.write_text("\n".join(exits + [exits[-1]]) + "\n")
        with self.assertRaisesRegex(ValueError, "Windows process exits"):
            self.run_setup_step("restart")
        self.assertFalse(self.receipt.exists())

    def test_failed_restart_cannot_trigger_removal_or_a_receipt(self):
        self.through_setup_step("retry")
        installs = self.installs.copy()
        with (patch.object(upgrade.Upgrade, "drive", side_effect=RuntimeError("failed restart")),
              self.assertRaisesRegex(RuntimeError, "failed restart")):
            self.run_setup_step("restart")
        with self.assertRaises(FileNotFoundError):
            self.run_setup_step("remove")
        self.assertEqual(self.installs, installs)
        self.assertFalse(self.receipt.exists())

    def test_removal_timeout_cannot_create_a_receipt(self):
        self.through_setup_step("restart")
        journal = self.build / "install-progress.jsonl"
        restart = journal.read_bytes()
        with (patch.object(pack, "run", side_effect=subprocess.TimeoutExpired("uninstall", 90)),
              self.assertRaises(subprocess.TimeoutExpired)):
            self.run_setup_step("remove")
        self.assertTrue(journal.read_bytes().startswith(restart))
        self.assertIn("| setup-step | remove | failed |", progress.summary(journal))
        self.assertFalse(self.receipt.exists())

    def test_windows_step_boundaries_preserve_all_six_exits_and_one_receipt(self):
        setup = self.setup_host()
        journal = self.build / "install-progress.jsonl"
        for step in setup_steps.STEPS:
            self.assertFalse(self.receipt.exists())
            self.run_setup_step(step)
            summary = progress.summary(journal)
            self.assertIn(f"| setup-step | {step} | complete |", summary)
            if step != "remove":
                self.assertIn("Check incomplete", summary)
                self.assertEqual(len(self.installs), {"prepare": 0, "clean": 2, "seed": 3, "busy": 3,
                                                     "update": 4, "rollback": 5, "restore": 5,
                                                     "retry": 6, "restart": 6}[step])
        self.assertEqual(self.installs, [pack.VERSION, "uninstall", upgrade.PREVIOUS, pack.VERSION,
                                         upgrade.PREVIOUS, pack.VERSION, "uninstall"])
        self.assertIn("| job | — | complete", summary)
        self.assertFalse((pack.BUILD / "setup-test").exists())
        data = json.loads(self.receipt.read_bytes())
        self.assertEqual(data["setupSteps"], setup_steps.STEPS)
        self.process_count.assert_not_called()
        self.assertEqual([x["stage"] for x in data["exitReads"][:7]],
                         ["seed", "launch-only", "reopen-only", "reopen-repeat", "launch-repeat",
                          "reopen-reader", "reopen"])
        self.assertEqual(len(data["exitReads"]), 12)
        controls = {r["stage"]: r["lastAvailableMs"] for r in data["exitReads"]}
        comparison, = [json.loads(line) for line in journal.read_text().splitlines()
                       if json.loads(line)["phase"] == "reopen-comparison"]
        self.assertEqual(comparison["importAfterLaunchMs"], controls["reopen-only"] - controls["launch-only"])
        self.assertEqual(comparison["importBeforeLaunchMs"], controls["reopen-repeat"] - controls["launch-repeat"])
        self.assertIn("Import minus launch", summary)
        self.assertEqual(data["busyDestination"]["readerControlCode"], 32)
        self.assertEqual(data["busyDestination"]["before"], data["busyDestination"]["after"])
        self.assertTrue(data["busyDestination"]["projectReopened"])
        self.assertEqual([x["stage"] for x in data["exitReads"]], setup_steps.EXIT_ORDER)
        for x in data["exitReads"]:
            self.assertEqual(x["appClosedMs"], -1)
            self.assertGreaterEqual(x["driverDoneMs"], 0)
            self.assertEqual(x["lastAvailableMs"], x["observerDelayMs"] + max(
                row["samplesMs"][-1] for row in x["files"]))
            self.assertEqual([row["fileRole"] for row in x["files"]], list(guard.ROLES))
        self.assertEqual(data["upgrades"][setup.name]["verifiedExits"], upgrade.STAGES)
        stage.verify_install(self.receipt, upgrade.WINDOWS, self.github["GITHUB_SHA"],
                             {setup.name: pack.checksum(setup)}, "setup", require_steps=True)

    def test_windows_steps_reject_out_of_order_cross_attempt_and_altered_checkpoints(self):
        self.setup_host()
        self.run_setup_step("prepare")
        with self.assertRaises(FileNotFoundError):
            self.run_setup_step("seed")
        with patch.dict(os.environ, GITHUB_RUN_ATTEMPT="2"), self.assertRaisesRegex(ValueError, "Wrong setup"):
            self.run_setup_step("clean")
        path = pack.BUILD / "setup-test/step-prepare.json"
        path.write_text("{}")
        with self.assertRaisesRegex(ValueError, "altered setup"):
            self.run_setup_step("clean")
        self.assertEqual(self.installs, [])
        self.assertFalse(self.receipt.exists())

    def test_changed_setup_package_cannot_start_an_upgrade(self):
        setup = self.setup_host()
        for step in ["prepare", "clean", "seed", "busy"]:
            self.run_setup_step(step)
        setup.write_bytes(b"different")
        with self.assertRaisesRegex(ValueError, "package or Project MIDI"):
            self.run_setup_step("update")
        self.assertEqual(self.installs[-1], upgrade.PREVIOUS)
        self.assertFalse(self.receipt.exists())
        self.assertIn("Check incomplete", progress.summary(self.build / "install-progress.jsonl"))

    def test_changed_installed_editor_blocks_the_next_setup_step(self):
        self.setup_host()
        for step in ["prepare", "clean", "seed", "busy"]:
            self.run_setup_step(step)
        (self.root / "Programs" / pack.TITLE / "resources/app/studio.html").write_text("changed")
        with self.assertRaisesRegex(ValueError, "Installed Studio changed"):
            self.run_setup_step("update")
        self.assertEqual(self.installs[-1], upgrade.PREVIOUS)
        self.assertFalse(self.receipt.exists())

    def test_rollback_checks_installed_version_before_launching_installer(self):
        self.setup_host()
        for step in ["prepare", "clean", "seed", "busy", "update"]:
            self.run_setup_step(step)
        self.registration = "different"
        with self.assertRaisesRegex(RuntimeError, "unexpected installed version"):
            self.run_setup_step("rollback")
        self.assertEqual(self.installs[-1], pack.VERSION)
        self.assertFalse(self.receipt.exists())
        with self.assertRaisesRegex(ValueError, "progress log"):
            self.run_setup_step("rollback")

    def test_windows_stalled_update_retains_busy_check_and_refuses_to_advance(self):
        self.setup_host()
        for step in ["prepare", "clean", "seed", "busy"]:
            self.run_setup_step(step)
        journal = self.build / "install-progress.jsonl"
        seed = journal.read_bytes()
        with (patch.object(checks.WindowsInstall, "invoke", side_effect=subprocess.TimeoutExpired("setup", 120)),
              self.assertRaises(subprocess.TimeoutExpired)):
            self.run_setup_step("update")
        self.assertTrue(journal.read_bytes().startswith(seed))
        self.assertIn("| setup-step | update | failed |", progress.summary(journal))
        self.assertIn("TimeoutExpired (limit 120 s)", progress.summary(journal))
        with self.assertRaises(FileNotFoundError):
            self.run_setup_step("rollback")
        self.assertFalse(self.receipt.exists())

    def test_windows_altered_snapshot_cannot_reach_retry(self):
        self.setup_host()
        for step in ["prepare", "clean", "seed", "busy", "update", "rollback", "restore"]:
            self.run_setup_step(step)
        (pack.BUILD / "setup-test/snapshot/song").write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "Saved upgrade evidence changed"):
            self.run_setup_step("retry")
        self.assertEqual(self.installs[-1], upgrade.PREVIOUS)
        self.assertFalse(self.receipt.exists())

    def test_edition_limits_prior_download_and_rejects_invalid_selection(self):
        pinned = upgrade.previous_packages(upgrade.WINDOWS)
        for runner, edition in (("Linux-X64", "setup"), ("macOS-X64", "portable"),
                                (upgrade.WINDOWS, "unknown"), (upgrade.WINDOWS, "")):
            with self.assertRaises(ValueError):
                upgrade.fetch_previous(runner, self.root, edition)
        for edition, suffix in (("setup", ".exe"), ("portable", ".zip")):
            digest, = (value for n, value in pinned.items() if n.endswith(suffix))
            with (patch.object(pack, "run") as run,
                  patch.object(pack, "checksum", side_effect=[upgrade.HISTORY_SHA, digest])):
                upgrade.fetch_previous(upgrade.WINDOWS, self.root, edition)
                run.assert_called_once()
                self.assertTrue(run.call_args.args[-1].endswith(suffix))

    def test_incomplete_summary_cannot_imply_a_successful_upgrade(self):
        path = self.build / "install-progress.jsonl"
        self.assertIn("No installation phase log", progress.summary(path))
        with self.assertRaises(OSError), progress.recording(path, upgrade.WINDOWS, "a"*40, "portable"):
            with progress.phase("rename", action="promote"):
                raise OSError("blocked")
        with path.open("a") as handle:
            handle.write('{"interrupted":')
        summary = progress.summary(path)
        self.assertIn("| rename | promote | failed |", summary)
        self.assertIn("Check incomplete", summary)
        self.assertNotIn("| job | — | complete", summary)

    def test_requires_pinned_previous_packages_and_rejects_changed_downloads(self):
        for runner, names in release.native_files().items():
            expected = {name.replace(pack.VERSION, upgrade.PREVIOUS) for name in names}
            self.assertEqual(upgrade.previous_packages(runner).keys(), expected)
        with (patch.object(upgrade, "HISTORY_SHA", "a"*64),
              self.assertRaisesRegex(ValueError, "receipts")):
            upgrade.previous_packages("Linux-X64")

        def wrong(*args, timeout):
            self.assertIn(f"/releases/download/studio-v{upgrade.PREVIOUS}/", args[-1])
            self.assertEqual(timeout, 185)
            self.assertEqual(args[args.index("--max-time")+1], "90")
            args[-2].write_bytes(b"unverified")
        with (patch.object(checks, "check_runner", return_value="macOS-X64"),
              patch.object(pack, "run", side_effect=wrong), patch.object(checks, "install") as installer,
              self.assertRaisesRegex(ValueError, "Unverified prior")):
            checks.run_upgrades("macOS-X64", self.root, {})
        installer.assert_not_called()

    def test_upgrade_verification_binds_source_target_and_restart(self):
        runner = "macOS-ARM64"
        name, = release.native_files()[runner]
        prior, = upgrade.previous_packages(runner).values()
        digests = {name: "f"*64}
        item = dict(fromVersion=upgrade.PREVIOUS, fromSha256=prior, toSha256=digests[name],
                    samples=3, reopened=True, restarted=True, removed=True, checkpoint="c"*64,
                    project="a"*64, draft="d"*64, sampleDigest="1"*64, rolledBack=True, retried=True,
                    interruptedAt=upgrade.INTERRUPTED, snapshotSha256="b"*64, restoredSha256="b"*64,
                    verifiedExits=upgrade.STAGES)
        upgrade.verify(runner, digests, {name: item})
        for bad in (None, {}, {"other": item}, {name: []}):
            with self.assertRaises(ValueError):
                upgrade.verify(runner, digests, bad)
        for field in item:
            bad = {name: {**item, field: "0"*64 if "Sha" in field else False}}
            with self.subTest(field=field), self.assertRaises(ValueError):
                upgrade.verify(runner, digests, bad)
        with self.assertRaises(ValueError):
            upgrade.verify(runner, digests, {name: dict(item, snapshotSha256=None, restoredSha256=None)})
        for steps in (upgrade.STAGES[:-1], upgrade.STAGES[::-1]):
            with self.assertRaises(ValueError):
                upgrade.verify(runner, digests, {name: dict(item, verifiedExits=steps)})

    def test_snapshot_verifies_paths_and_bytes_and_never_merges_profiles(self):
        source = self.root / "profile"
        saved = self.root / "snapshot"
        restored = self.root / "recovered"
        source.mkdir()
        with self.assertRaisesRegex(ValueError, "Empty profile"):
            upgrade.copy_profile(source, saved)
        (source / "Local Storage").mkdir()
        (source / "Local Storage" / "draft").write_bytes(b"earlier")
        (source / "SingletonLock").write_bytes(b"ephemeral")
        digest = upgrade.copy_profile(source, saved)
        self.assertFalse((saved / "SingletonLock").exists())
        (source / "Local Storage" / "draft").write_bytes(b"updated")
        self.assertEqual(upgrade.copy_profile(saved, restored, digest), digest)
        self.assertEqual((restored / "Local Storage" / "draft").read_bytes(), b"earlier")
        self.assertNotEqual(upgrade.profile_digest(source), digest)
        with self.assertRaises(FileExistsError):
            upgrade.copy_profile(saved, source, digest)
        (saved / "Local Storage" / "draft").rename(saved / "moved")
        with self.assertRaisesRegex(ValueError, "snapshot changed"):
            upgrade.copy_profile(saved, self.root / "other", digest)
        self.assertFalse((self.root / "other").exists())

    def test_interruption_requires_the_expected_exit_and_pending_receipt(self):
        trial = upgrade.Upgrade(self.root / "old.zip", self.root, {})
        def interrupt(code):
            return subprocess.CalledProcessError(code, "synthetic")
        with patch.object(pack, "run") as run:
            with self.assertRaisesRegex(ValueError, "controlled interruption"):
                trial.drive("open", pack.VERSION)
            run.side_effect = interrupt(1)
            with self.assertRaises(subprocess.CalledProcessError):
                trial.drive("open", pack.VERSION)
            run.side_effect = interrupt(upgrade.INTERRUPT_EXIT)
            with self.assertRaisesRegex(ValueError, "interruption evidence"):
                trial.drive("open", pack.VERSION)
            (self.root / "pending.json").write_text("{}")
            proof = self.root / "open-exit.json"
            for code in (None, 1, 75):
                if code is not None:
                    proof.write_text(json.dumps(dict(stage="open", version=pack.VERSION, exitCode=code)))
                with self.assertRaisesRegex(ValueError, "clean Electron exit"):
                    trial.drive("open", pack.VERSION)
            proof.write_text(json.dumps(dict(stage="open", version=pack.VERSION, exitCode=0)))
            trial.drive("open", pack.VERSION)
            self.assertEqual(run.call_args.kwargs["timeout"], 150)
            with self.assertRaises(subprocess.CalledProcessError):
                trial.drive("restart", pack.VERSION)
            (self.root / "open.json").write_text("{}")
            with self.assertRaisesRegex(ValueError, "interruption evidence"):
                trial.drive("open", pack.VERSION)

    def test_replacement_rechecks_both_package_digests_on_each_pass(self):
        old, new = self.root / "old.zip", self.root / "new.zip"
        old.write_bytes(b"original")
        new.write_bytes(b"update")
        trial = upgrade.Upgrade(old, self.root, {p: pack.checksum(p) for p in (old, new)})
        self.assertEqual(list(checks.versions(new, None)), [(new, pack.VERSION)])
        steps = [(old, upgrade.PREVIOUS), (new, pack.VERSION)]
        self.assertEqual(list(checks.versions(new, trial)), steps * 2)
        for i, (path, _) in enumerate(steps):
            seq = checks.versions(new, trial)
            for _ in range(i + 2):
                next(seq)
            before = path.read_bytes()
            path.write_bytes(b"modified")
            with self.assertRaisesRegex(ValueError, "changed"):
                next(seq)
            path.write_bytes(before)

    def test_second_launch_must_read_the_original_project_and_checkpoint(self):
        app = self.root / "app"
        app.mkdir()
        info = app / "package.json"
        (app / "studio.html").write_bytes(b"earlier editor")
        trial = upgrade.Upgrade(self.root / "old.zip", self.root, {})
        (self.root / "profile").mkdir()
        (self.root / "profile/draft").write_bytes(b"earlier")
        earlier = dict(checkpoint="c"*64, project="a"*64, draft="d"*64)
        (self.root / "earlier.json").write_text(json.dumps(earlier))
        with (patch.object(trial, "drive") as drive,
              patch.object(upgrade, "EDITOR_SHA", pack.checksum(app / "studio.html"))):
            info.write_text(json.dumps({"version": upgrade.PREVIOUS}))
            trial.visit("Studio", self.root, upgrade.PREVIOUS)
            info.write_text(json.dumps({"version": pack.VERSION}))
            with self.assertRaisesRegex(ValueError, "original executable"):
                trial.visit("Other", self.root, pack.VERSION)
            valid = dict(earlier, samples=3)
            (self.root / "pending.json").write_text(json.dumps(valid))
            (self.root / "restart.json").write_text(json.dumps(dict(valid, project="b"*64)))
            with self.assertRaisesRegex(ValueError, "restart"):
                trial.visit("Studio", self.root, pack.VERSION)
            self.assertEqual([c.args[0] for c in drive.call_args_list], ["seed", "open", "restart"])

    def test_rollback_and_retry_require_verified_song_and_checkpoint(self):
        app = self.root / "app"
        app.mkdir()
        (app / "studio.html").write_bytes(b"prior")
        old, new = self.root / "old.zip", self.root / "new.zip"
        old.write_bytes(b"original")
        new.write_bytes(b"update")
        earlier = dict(checkpoint="c"*64, project="a"*64, draft="d"*64)
        for fail in ("rollback", "retry", "retry-restart", None):
            with self.subTest(fail=fail), TemporaryDirectory(dir=self.root) as temp:
                work = Path(temp)
                trial = upgrade.Upgrade(old, work, {p: pack.checksum(p) for p in (old, new)})
                def driver(action, version):
                    if action == "seed":
                        (work / "earlier.json").write_text(json.dumps(earlier))
                        (work / "profile").mkdir()
                        (work / "profile/draft").write_bytes(b"earlier")
                        return
                    if action == "open":
                        (work / "profile/draft").write_bytes(b"updated")
                    if action == "rollback":
                        self.assertEqual((work / "profile/draft").read_bytes(), b"updated")
                        self.assertEqual((work / "recovered/draft").read_bytes(), b"earlier")
                        (work / "recovered/draft").write_bytes(b"reopened")
                    result = dict(earlier, samples=3)
                    if fail == action:
                        result["checkpoint"] = "e"*64
                    label = "pending" if action == "open" else action
                    (work / (label + ".json")).write_text(json.dumps(result))
                def journey():
                    for _, version in checks.versions(new, trial):
                        (app / "package.json").write_text(json.dumps({"version": version}))
                        result = trial.visit("Studio", self.root, version)
                    return result
                with (patch.object(trial, "drive", side_effect=driver) as drive,
                      patch.object(upgrade, "EDITOR_SHA", pack.checksum(app / "studio.html"))):
                    if fail:
                        with self.assertRaisesRegex(ValueError, "survive " + fail):
                            journey()
                    else:
                        result = journey()
                        self.assertEqual(result["snapshotSha256"], result["restoredSha256"])
                        self.assertTrue(result["rolledBack"] and result["retried"])
                        self.assertEqual(result["verifiedExits"], upgrade.STAGES)
                        self.assertEqual([c.args[0] for c in drive.call_args_list],
                                         ["seed", "open", "restart", "rollback", "retry", "retry-restart"])
                        with self.assertRaisesRegex(ValueError, "order"):
                            trial.visit("Studio", self.root, pack.VERSION)

    def test_portable_replacement_at_same_path_drops_retired_files(self):
        target = self.root / "current"
        old = self.root / "old"
        new = self.root / "new"
        for step, source in enumerate((old, new, old, new)):
            source.mkdir()
            (source / source.name).touch()
            if step:
                with self.assertRaises(FileExistsError):
                    checks.replace_folder(source, target, False)
            checks.replace_folder(source, target, step)
            self.assertEqual(list(target.iterdir()), [target / source.name])

    def test_windows_folder_wait_rechecks_the_destination(self):
        old, new = self.root / "Current", self.root / "previous-1"
        old.mkdir()
        rename = Path.rename
        error = PermissionError("locked")
        error.winerror = 5
        attempts = []

        def delayed(source, target):
            attempts.append(1)
            if len(attempts) < 3:
                raise error
            return rename(source, target)

        with patch.object(Path, "rename", delayed), patch.object(checks.time, "sleep") as pause:
            checks.rename_folder(old, new)
            self.assertEqual(pause.call_count, 2)
            self.assertTrue(new.is_dir())
        with patch.object(Path, "rename", side_effect=error), patch.object(checks.time, "sleep", side_effect=lambda _: old.mkdir()):
            with self.assertRaises(FileExistsError):
                checks.rename_folder(new, old)
        self.assertTrue(new.is_dir())

    @unittest.skipUnless(os.name == "nt", "Windows directory sharing")
    def test_real_windows_handle_delays_the_portable_swap(self):
        import ctypes
        from ctypes import wintypes

        target, source = self.root / "Current", self.root / "replacement"
        target.mkdir()
        source.mkdir()
        (target / "earlier").touch()
        (source / "updated").touch()
        # Hold a handle on our own disposable directory without FILE_SHARE_DELETE.
        kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        acquire, close = kernel.CreateFileW, kernel.CloseHandle
        acquire.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, wintypes.LPVOID,
                            wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
        acquire.restype = wintypes.HANDLE
        close.argtypes = [wintypes.HANDLE]
        close.restype = wintypes.BOOL
        handle = acquire(str(target), 0x80000000, 3, None, 3, 0x02000000, None)
        if handle == wintypes.HANDLE(-1).value:
            raise ctypes.WinError(ctypes.get_last_error())

        def release(_):
            nonlocal handle
            self.assertTrue((target / "earlier").is_file())
            self.assertTrue(close(handle))
            handle = None

        try:
            with patch.object(checks.time, "sleep", side_effect=release) as pause:
                checks.replace_folder(source, target, 1)
                pause.assert_called_once_with(0.25)
        finally:
            if handle is not None:
                close(handle)
        self.assertTrue((target / "updated").is_file())
        self.assertTrue((self.root / "previous-1" / "earlier").is_file())

    def test_permanent_lock_leaves_the_installed_copy_intact(self):
        target, source = self.root / "Current", self.root / "replacement"
        target.mkdir()
        source.mkdir()
        (target / "original").touch()
        error = PermissionError("busy")
        error.winerror = 32
        with patch.object(Path, "rename", side_effect=error), patch.object(checks.time, "sleep") as pause:
            with self.assertRaises(PermissionError):
                checks.replace_folder(source, target, 1)
            self.assertEqual(pause.call_count, 40)
        self.assertTrue((target / "original").is_file())
        self.assertTrue(source.is_dir())

    def test_failed_promotion_puts_the_retired_tree_back(self):
        target, source = self.root / "Current", self.root / "replacement"
        target.mkdir()
        source.mkdir()
        (target / "original").touch()
        rename = Path.rename

        def fail_new(src, dest):
            if src == source:
                raise PermissionError("unrelated error")
            return rename(src, dest)

        with patch.object(Path, "rename", fail_new), patch.object(checks.time, "sleep") as pause:
            with self.assertRaisesRegex(PermissionError, "unrelated"):
                checks.replace_folder(source, target, 1)
            pause.assert_not_called()
        self.assertTrue((target / "original").is_file())
        self.assertTrue(source.is_dir())

    def test_occupied_target_prevents_rollback_without_overwriting_either_tree(self):
        target, source = self.root / "Current", self.root / "candidate"
        target.mkdir()
        source.mkdir()
        (source / "new").touch()
        (target / "original").touch()
        rename = Path.rename

        def occupy(src, dest):
            if src == source:
                target.mkdir()
                (target / "unexpected").touch()
                raise FileExistsError("occupied")
            return rename(src, dest)

        with patch.object(Path, "rename", occupy), self.assertRaisesRegex(FileExistsError, "occupied"):
            checks.replace_folder(source, target, 1)
        self.assertTrue((self.root / "previous-1/original").exists())
        self.assertEqual(list(target.iterdir()), [target / "unexpected"])
        self.assertTrue((source / "new").exists())

    def test_lock_during_rollback_never_discards_the_retired_tree(self):
        target, source = self.root / "Current", self.root / "candidate"
        target.mkdir()
        source.mkdir()
        (target / "original").touch()
        rename = Path.rename
        error = PermissionError("locked")
        error.winerror = 33

        def blocked(src, dest):
            if src == source:
                raise OSError("failed promotion")
            if dest == target:
                raise error
            return rename(src, dest)

        with patch.object(Path, "rename", blocked), patch.object(checks.time, "sleep") as pause:
            with self.assertRaisesRegex(PermissionError, "locked"):
                checks.replace_folder(source, target, 1)
            self.assertEqual(pause.call_count, 40)
        self.assertTrue((self.root / "previous-1/original").exists())
        self.assertTrue(source.exists())
        self.assertFalse(target.exists())

    def test_filesystem_deadline_writes_evidence_without_success(self):
        path = self.build / "progress.jsonl"
        with (patch.object(progress, "Timer") as timer, patch.object(os, "_exit", side_effect=SystemExit(124)),
              self.assertRaises(SystemExit), progress.recording(path, "Windows-X64", "f"*40)):
            with progress.phase("extract", 90):
                timer.return_value.start.assert_called_once_with()
                self.assertEqual(timer.call_args.args[0], 90)
                timer.call_args.args[1]()
        timer.return_value.cancel.assert_called_once_with()
        events = [json.loads(line) for line in path.read_text().splitlines()]
        self.assertIn(("extract", "timeout"), [(e["phase"], e["state"]) for e in events])
        self.assertNotIn("complete", [e["state"] for e in events])
        self.assertFalse(self.receipt.exists())

    def test_no_receipt_after_failed_upgrade(self):
        name, = release.native_files()["macOS-X64"]
        (self.dist / name).write_bytes(b"test")
        with (patch.dict(os.environ, self.github), patch.object(checks, "check_runner", return_value="macOS-X64"),
              patch.object(checks, "macos", return_value={}),
              patch.object(checks, "run_upgrades", side_effect=ValueError("lost project"))):
            with self.assertRaisesRegex(ValueError, "lost project"):
                checks.main()
            self.assertFalse(self.receipt.exists())
            rows = [json.loads(line) for line in (self.build / "install-progress.jsonl").read_text().splitlines()]
            self.assertEqual((rows[-2]["phase"], rows[-2]["state"]), ("cleanup", "complete"))
            self.assertEqual((rows[-1]["phase"], rows[-1]["state"]), ("job", "failed"))
            self.assertNotIn(str(self.root), str(rows))

    def test_no_receipt_if_package_or_external_project_changed(self):
        name, = release.native_files()["macOS-ARM64"]
        (self.dist / name).write_bytes(b"test")
        for changed in ("package", "project"):
            def simulate(archive, work, trial):
                victim = archive if changed == "package" else work / "Prism Circuit.mid"
                victim.write_bytes(b"changed")
            receipt = self.build / (changed + "-receipt.json")
            with (self.subTest(changed=changed), patch.dict(os.environ, self.github),
                  patch.object(checks, "RECEIPT", receipt),
                  patch.object(checks, "check_runner", return_value="macOS-ARM64"),
                  patch.object(pack, "BUILD", self.build / changed), patch.object(checks, "macos", simulate)):
                with self.assertRaisesRegex(ValueError, "changed"):
                    checks.main()
                self.assertFalse(receipt.exists())
            (self.build / "install-progress.jsonl").rename(self.build / (changed + "-progress.jsonl"))

    def test_no_receipt_after_failed_uninstall(self):
        name, = release.native_files()["macOS-X64"]
        (self.dist / name).write_bytes(b"test")
        with (patch.dict(os.environ, self.github), patch.object(checks, "check_runner", return_value="macOS-X64"),
              patch.object(checks, "macos", side_effect=FileExistsError("residue"))):
            with self.assertRaisesRegex(FileExistsError, "residue"):
                checks.main()
            self.assertFalse(self.receipt.exists())

    def test_install_launch_keeps_functional_checks_and_build_still_requires_timing(self):
        pack.BUILD.mkdir()
        receipt = dict(restoreTrials=13, fmReferences=16, rollbacks=10, trials=[],
                       interruptionVerified=True, routes=2, scanned=23, parts=23, bars=4,
                       midi=10, wav=45, loop=32, stems=3000001, sequence=1, rehearsal=26460,
                       cues=4, pitch="C3", halfSpeed=52920, csvRows=3, profiles=13, songs=3,
                       runtime=pack.ELECTRON, platform="linux", arch="x64")

        def simulate(args, *, env, **kwargs):
            self.assertEqual(args, ["synthetic", "--studio-smoke"])
            Path(env["STUDIO_SMOKE_RECEIPT"]).write_text(json.dumps(receipt), encoding="utf-8")

        with (patch.object(pack.sys, "platform", "linux"), patch("platform.machine", return_value="x86_64"),
              patch("subprocess.run", side_effect=simulate) as run):
            self.assertEqual(pack.smoke("synthetic", install_only=True)["loop"], 32)
            self.assertEqual(run.call_args.kwargs["env"]["STUDIO_INSTALL_CHECK"], "1")
            with self.assertRaisesRegex(ValueError, "timing receipt"):
                pack.smoke("synthetic")
            self.assertEqual(run.call_args.kwargs["env"]["STUDIO_INSTALL_CHECK"], "0")
            receipt["loop"] = 31
            with self.assertRaisesRegex(ValueError, "Unexpected Studio receipt"):
                pack.smoke("synthetic", install_only=True)

    def test_portable_checks_app_before_launch_and_removes_extracted_tree(self):
        path = self.dist / "Studio.zip"
        for changed in (False, True):
            with ZipFile(path, "w") as z:
                z.writestr("Studio/" + checks.WIN_EXE, b"placeholder")
                for src in ("studio.html", "docs/monotribe.html", "docs/solo.html", "docs/bass.html", "docs/keys-solo.html", "docs/beats.html", "docs/kick-solo.html", "docs/nubass.html", "docs/drum.html", "docs/fm-solo.html", "desktop/solo_wake.cjs", "desktop/main.cjs", "desktop/package.json", "LICENSE", "NOTICE.md"):
                    data = (pack.ROOT / src).read_bytes()
                    if changed and src == "desktop/main.cjs":
                        data += b"!"
                    z.writestr("Studio/resources/app/" + Path(src).name, data)
            with patch.object(pack, "smoke", return_value={"loop": 32}) as smoke:
                if changed:
                    with self.assertRaisesRegex(ValueError, "differs"):
                        checks.portable(path, self.root)
                    smoke.assert_not_called()
                else:
                    self.assertEqual(checks.portable(path, self.root), {"loop": 32})
                    self.assertTrue(smoke.call_args.kwargs["install_only"])
                    self.assertEqual(smoke.call_args.args[0].name, checks.WIN_EXE)
            self.assertFalse(list(self.root.glob("Studio portable *")))


if __name__ == "__main__":
    unittest.main()
