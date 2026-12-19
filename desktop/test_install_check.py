"""Synthetic checks only. Never execute an installer or launch an app."""

from contextlib import redirect_stdout
from io import StringIO
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

from . import install_check as checks
from . import pack, release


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
        self.enterContext(redirect_stdout(StringIO()))  # Keep synthetic receipts out of job logs.
        self.enterContext(patch.object(pack, "BUILD", self.build / "desktop"))
        self.enterContext(patch.object(checks, "PACKAGE_DIR", self.dist))
        self.enterContext(patch.object(checks, "RECEIPT", self.receipt))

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
                      patch.multiple(checks, windows=fake, macos=fake, linux=fake, portable=fake)):
                    checks.main()
                    data = json.loads(receipt.read_text(encoding="utf-8"))
                    self.assertEqual(data["format"], "studio-install/1")
                    self.assertEqual((data["runner"], data["version"], data["commit"]),
                                     (runner, release.VERSION, self.github["GITHUB_SHA"]))
                    self.assertEqual(data["digests"], checks.inventory(dist, names))
                    self.assertEqual(set(data["launches"]), set(names))
                    self.assertTrue(data["removed"] and data["projectPreserved"])
                    with self.assertRaises(FileExistsError):
                        checks.main()
        self.assertEqual(observed, {d.name: d.runner for d in release.downloads(release.VERSION) if d.runner})
        self.assertEqual(len(observed), 6)

    def test_no_receipt_if_package_or_external_project_changed(self):
        name, = release.native_files()["macOS-ARM64"]
        (self.dist / name).write_bytes(b"test")
        for changed in ("package", "project"):
            def simulate(archive, work):
                victim = archive if changed == "package" else work / "Prism Circuit.mid"
                victim.write_bytes(b"changed")
            with (self.subTest(changed=changed), patch.dict(os.environ, self.github),
                  patch.object(checks, "check_runner", return_value="macOS-ARM64"),
                  patch.object(pack, "BUILD", self.build / changed), patch.object(checks, "macos", simulate)):
                with self.assertRaisesRegex(ValueError, "changed"):
                    checks.main()
                self.assertFalse(self.receipt.exists())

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
                for src in ("studio.html", "desktop/main.cjs", "desktop/package.json", "LICENSE", "NOTICE.md"):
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
