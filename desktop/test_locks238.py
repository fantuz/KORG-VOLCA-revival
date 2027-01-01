"""Deterministic post-refusal diagnostics. No operating system locks required."""
import copy
import unittest
from unittest.mock import patch

from . import guard


class LateLock(unittest.TestCase):
    def test_retry_project_reader_releases_and_requires_both_frames(self):
        from io import BytesIO
        from unittest.mock import Mock
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from types import SimpleNamespace
        from .setup_steps import retry_reader
        with TemporaryDirectory() as tmp:
            editor = Path(tmp) / "studio.html"
            editor.write_bytes(b"unchanged")
            for frame in [b"", b"UI48END", b"UI48END8VR47"]:
                driver = SimpleNamespace(stdin=Mock(), stdout=BytesIO(frame))
                with patch.object(guard, "exclusive_error", side_effect=[0, 32, 0]):
                    result = retry_reader(driver, editor)
                if frame:
                    driver.stdin.write.assert_called_once_with(b"R")
                    driver.stdin.close.assert_called_once_with()
                else:
                    driver.stdin.write.assert_not_called()
                if frame.endswith(b"VR47"):
                    self.assertEqual(result, dict(beforeCode=0, readerCode=32, afterCode=0))
                    self.assertEqual(driver.stdout.read(), b"VR47")
                else:
                    self.assertIsNone(result)
                self.assertEqual(editor.read_bytes(), b"unchanged")
                editor.rename(Path(tmp) / "released").rename(editor)

    def test_real_retry_pipe_closes_without_waiting_for_process_exit(self):
        from pathlib import Path
        import shutil
        import subprocess
        import sys
        from tempfile import TemporaryDirectory
        from .setup_steps import retry_reader
        node = shutil.which("node")
        if not node:
            self.skipTest("Node required to exercise the observer pipe")
        program = ("require('./upgrade.cjs').waitForReader().then(() => "
                   "process.stdout.write('END8VR47'))")
        with TemporaryDirectory() as tmp:
            editor = Path(tmp) / "studio.html"
            editor.write_bytes(b"fixture")
            with subprocess.Popen([node, "-e", program], cwd=Path(__file__).resolve().parent,
                                  stdin=subprocess.PIPE, stdout=subprocess.PIPE) as driver:
                try:
                    if sys.platform == "win32":
                        result = retry_reader(driver, editor)
                        self.assertEqual(result["readerCode"], 32)
                    else:
                        with patch.object(guard, "exclusive_error", side_effect=[0, 32, 0]):
                            result = retry_reader(driver, editor)
                        self.assertEqual(result, dict(beforeCode=0, readerCode=32, afterCode=0))
                    self.assertTrue(driver.stdin.closed)
                    self.assertEqual(driver.wait(timeout=8), 0)
                    self.assertEqual(driver.stdout.read(), b"VR47")
                finally:
                    if driver.poll() is None:
                        driver.kill()

    def test_retry_reports_ui_project_and_optional_audio_in_order(self):
        from .setup_steps import retry_readiness
        from struct import pack
        frame = pack("<4sIII", b"VR47", 301, 529, 547)
        self.assertEqual(retry_readiness(frame),
                         dict(signalToUiMs=301, signalToProjectMs=529, signalToAudioMs=547))
        muted = retry_readiness(pack("<4sIII", b"VR47", 301, 529, 0xffffffff))
        self.assertIsNone(muted["signalToAudioMs"])
        for bad in [frame[:11], b"VR31" + frame[4:], pack("<4sIII", b"VR47", 22, 21, 40),
                    pack("<4sIII", b"VR47", 21, 22, 19)]:
            self.assertIsNone(retry_readiness(bad))

    def test_reader_arrives_after_clear_read_and_stops_before_process_start(self):
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from . import recovery_fixture, setup_steps
        with TemporaryDirectory() as folder:
            work = Path(folder)
            exe = work / "program"
            exe.write_bytes(b"test")
            song = work / "Performance.mid"
            song.write_bytes(b"intact")
            before = dict(project=setup_steps.pack.checksum(song))
            for stage, codes in [(False, [32]), (True, [0, 33])]:
                with patch.object(guard, "exclusive_error", side_effect=codes) as reads:
                    row = recovery_fixture.before_launch(work, exe, before, after_read=stage)
                self.assertEqual(reads.call_count, len(codes))
                self.assertEqual(row, dict(winerror=codes[-1], launched=False, projectPreserved=True))
            with patch.object(guard, "exclusive_error", return_value=5):
                with self.assertRaisesRegex(RuntimeError, "verification"):
                    setup_steps.final_launch_read(exe)

    def test_recheck_after_failed_retry_preserves_original_reason(self):
        import json
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from unittest.mock import Mock
        from . import setup_steps as setup
        with TemporaryDirectory() as folder, patch.object(setup, "event") as event:
            work = Path(folder)
            song = work / "Performance.mid"
            launch = Mock()
            for stage, code, preserved in [("install", 0, False), ("before-launch", 32, True),
                                           ("before-launch", 5, True), ("launch", 0, None)]:
                song.write_bytes(b"original")
                before = dict(project=setup.pack.checksum(song))
                (work / "rollback.json").write_text(json.dumps(dict(before, samples=3)))
                original = OSError("initial refusal")

                def install():
                    if stage == "install":
                        song.write_bytes(b"changed")
                        raise original

                def start():
                    song.unlink()
                    raise original

                with patch.object(guard, "exclusive_error", return_value=code):
                    with self.assertRaises((OSError, RuntimeError)) as caught:
                        setup.retry_install(work, before, None, install, start if stage == "launch" else launch)
                if code:
                    self.assertIn(str(code), str(caught.exception))
                else:
                    self.assertIs(caught.exception, original)
                self.assertEqual(event.call_args.kwargs["stage"], stage)
                self.assertIs(event.call_args.kwargs["projectPreserved"], preserved)
            launch.assert_not_called()

    def test_later_observations_never_hide_a_returning_lock(self):
        for codes, status in [([0, 32, 0], "busy again"), ([33, 0, 33], "busy again"),
                              ([0, 5, 0], "unknown"), ([0, 0, 0], "clear at three later observations")]:
            with patch.object(guard, "time") as clock, patch.object(guard, "exclusive_error", side_effect=codes):
                clock.monotonic.side_effect = [8.25, 8.75, 9.75]
                trace = guard.quiet_samples(None, "executable", 0)
            self.assertEqual(trace["codes"], codes)
            self.assertEqual(trace["samplesMs"], [8250, 8750, 9750])
            self.assertEqual(trace["result"], status)
            self.assertFalse(guard.released(trace, "executable"))

    def test_refuse_changed_evidence_before_retry(self):
        import json
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from . import setup_steps
        with TemporaryDirectory() as folder:
            work = Path(folder)
            midi = work / "Performance.mid"
            midi.write_bytes(b"saved project")
            before = dict(project=setup_steps.pack.checksum(midi))
            report = work / "rollback.json"
            report.write_text(json.dumps(dict(before, samples=3)))
            setup_steps.verify_rollback(work, before)
            midi.write_bytes(b"changed")
            with self.assertRaises(ValueError):
                setup_steps.verify_rollback(work, before)
            midi.write_bytes(b"saved project")
            report.write_text(json.dumps(dict(before, samples=2)))
            with self.assertRaises(ValueError):
                setup_steps.verify_rollback(work, before)

    def follow(self, release, reason=0, initial=2000, frozen=False):
        gate = dict(fileRole="editor", codes=[32], samplesMs=[1990], result="still-busy")
        before = copy.deepcopy(gate)
        now = initial

        def sleep(delay):
            nonlocal now
            if not frozen:
                now += round(delay * 1000)

        with patch.object(guard, "time") as clock, patch.object(guard, "exclusive_error") as probe:
            clock.monotonic.side_effect = lambda: now / 1000
            clock.sleep.side_effect = sleep
            probe.side_effect = lambda _: 32 if now < release else reason
            rows = guard.follow_sharing({"editor": None}, [gate], 0)
        self.assertEqual(gate, before)
        self.assertFalse(guard.released(gate, "editor"))
        return rows, guard.release_window(gate, rows[0]) if rows else None

    def test_resolution(self):
        for release in (6719, 6734, 6750, 6765, 6767, 6890, 7016):
            rows, result = self.follow(release)
            self.assertEqual(rows[0]["samplesMs"][0], 2250)
            self.assertLess(result["lastBusyMs"], release)
            self.assertGreaterEqual(result["firstAvailableMs"], release)
            self.assertEqual(result["widthMs"], 25)

    def test_242_reopen_window_has_50ms_resolution_after_refusal(self):
        for release in (2251, 2299, 2314, 2438, 2499):
            rows, result = self.follow(release)
            self.assertEqual(result["widthMs"], 50)
            self.assertLess(result["lastBusyMs"], release)
            self.assertGreaterEqual(result["firstAvailableMs"], release)
            self.assertEqual(rows[0]["samplesMs"][0], 2250)
        self.assertLessEqual(len(self.follow(10001, initial=2300, frozen=True)[0][0]["codes"]), 37)

    def test_changed_error_and_exhausted_budget(self):
        for code in (33, 5):
            rows, result = self.follow(6890, code)
            self.assertIsNone(result)
            self.assertEqual(rows[0]["codes"][-1], code)
        self.assertEqual(self.follow(10001, initial=10002), ([], None))
        rows, result = self.follow(10001)
        self.assertIsNone(result)
        self.assertEqual(rows[0]["samplesMs"][-1], 10000)
        self.assertLessEqual(len(self.follow(10001, initial=6600, frozen=True)[0][0]["codes"]), 62)
