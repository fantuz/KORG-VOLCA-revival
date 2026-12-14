"""Exercise virtual receivers with invented byte streams and disposable scores."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from librarian import catalog, volca
from recovery import midilog
from . import replay
from .performance import Lane, Play


def capture(body):
    return midilog.parse(StringIO(midilog.HEADER + "\n" + body))


def payload(page):
    return json.loads(page.split('id="data">', 1)[1].split("</script>", 1)[0])


class ReplayTests(unittest.TestCase):
    def test_stopped_position_interleaved_with_clock_and_running_seek(self):
        rows = capture("""100,IN,F2
200,IN,01
300,IN,F8
400,IN,01
500,IN,FB
600,IN,F8
700,IN,F2
800,IN,03
900,IN,00
1000,IN,F8
""")
        run = replay.simulate(rows, replay.examples())
        # Position 129 starts at clock 774. The second seek is seen on the
        # wire but ignored by the running virtual receivers.
        self.assertEqual(run["controls"], [[300, "Position 129", 774, False],
                                           [400, "Continue", 774, True],
                                           [800, "Position 3", 775, True]])
        self.assertEqual(run["positions"], [[500, 2, 4, 5]])
        self.assertEqual(run["motion"][0][:2], [500, 24])
        self.assertEqual(run["next_clock"], 776)

    def test_timeout_at_clock_boundary_and_during_silence(self):
        for at in (10999, 11000, 19000):
            with self.subTest(at=at):
                rows = capture(f"0,IN,FA\n1000,IN,F8\n3000,IN,F8\n{at},IN,F8")
                run = replay.simulate(rows, replay.examples(), 8000)
                report = replay.summary(run)
                if at < 11000:
                    self.assertTrue(run["running"])
                    self.assertEqual(run["next_clock"], 3)
                    self.assertEqual(report["timeouts_us"], [])
                    self.assertEqual(report["still_open"], [0, 1, 1, 0, 3])
                else:
                    self.assertFalse(run["running"])
                    self.assertEqual(run["next_clock"], 2)
                    self.assertEqual(report["timeouts_us"], [11000])
                    self.assertEqual(report["attacks"], [0, 1, 1, 0, 3])
                    self.assertEqual(report["still_open"], [0] * 5)
                    self.assertEqual({s[1] for s in run["spans"]}, {11000})
                    self.assertEqual(run["motion"][-1][0], 9000)

    def test_timeout_before_out_byte_then_explicit_continue(self):
        rows = capture("""0,IN,FA
100,IN,F8
200,IN,F8
1100,OUT,FA
1300,OUT,F8
1400,IN,F8
1500,IN,FB
1600,IN,F8
1650,IN,FC
3000,IN,F8
""")
        run = replay.simulate(rows, replay.examples(), 1000)
        self.assertEqual(run["controls"], [[0, "Start", 0, True],
                                           [1200, "Clock timeout", 2, False],
                                           [1500, "Continue", 2, True],
                                           [1650, "Stop", 3, False]])
        self.assertEqual(run["clocks"], [100, 200, 1400, 1600, 3000])
        self.assertTrue(all(t < 1650 for t, *_ in run["motion"]))
        self.assertEqual(replay.simulate(rows, replay.examples())["next_clock"], 4)

    def test_overlapping_out_notes_keep_channel_and_wire_order(self):
        rows = capture("""0,IN,FA
1,IN,F8
2,OUT,90
3,OUT,24
4,OUT,44
5,OUT,24
6,OUT,45
7,OUT,81
8,OUT,24
9,OUT,50
10,OUT,80
11,OUT,24
12,OUT,60
13,IN,F8
14,IN,FC
""")
        run = replay.simulate(rows, replay.examples())
        self.assertEqual([s for s in run["spans"] if s[2] == 0],
                         [[4, 12, 0, 36, 68, 1, False], [6, 14, 0, 36, 69, 1, True]])
        self.assertEqual(run["unmatched"], [1, 0, 0, 0, 0])

    def test_invalid_transport_and_limits(self):
        basic = capture("0,IN,FA\n1,IN,F8\n2,IN,F8")
        for rows, timeout in (
            (capture("0,IN,FA\n1,IN,F8"), None),
            (capture("0,IN,FA\n1,IN,F8\n1,IN,F8"), None),
            (capture("0,OUT,FA\n1,IN,F8\n2,IN,F8"), None),
            (capture("0,IN,FA\n1,IN,F8\n2,IN,F8\n3,IN,FF"), None),
            (capture("0,IN,FA\n1,IN,F8\n120000001,IN,F8"), None),
            (capture("0,IN,FA\n" + "1,IN,FE\n" * 8190 + "2,IN,F8\n3,IN,F8"), None),
            (basic, 0), (basic, 120000001),
        ):
            with self.subTest(length=len(rows), timeout=timeout), self.assertRaises(ValueError):
                replay.simulate(rows, replay.examples(), timeout)

    def test_published_demo_rebuilds_from_synthetic_capture(self):
        published = replay.HERE.parent / "docs" / "replay.html"
        with patch.object(catalog, "read", side_effect=AssertionError("Unexpected library")):
            page = replay.website()
        self.assertEqual(page, published.read_text(encoding="utf-8"))
        data = payload(page)
        self.assertEqual(data["sample"], replay.demo_csv())
        self.assertEqual(data["labels"], ["Example", "Example"])
        a, b = map(replay.summary, data["runs"])
        self.assertEqual((a["clocks"], b["clocks"]), (192, 192))
        self.assertEqual(a["longest_spacing_us"], 405000)
        self.assertEqual((a["timeouts_us"], b["timeouts_us"]), ([], [3017976]))
        self.assertEqual((a["next_clock"], b["next_clock"]), (138, 129))
        self.assertEqual(a["virtual_sha256"], b["virtual_sha256"])


class PrivateReplayTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.log = self.root / "local-take.csv"
        self.log.write_text("us,port,byte\n0,IN,FA\n100,IN,F8\n200,IN,F8\n300,IN,FC\n",
                            encoding="ascii")
        self.library = self.root / "private-patterns.vlib"
        self.page = self.root / "local.private.html"
        bass = volca.bass(Lane({1: Play((31,), 4)}), muted=(2, 3))
        keys = volca.keys({0: Play((73,), 6)})
        records = [dict(id=key, model=model, unit=model + "-unit", kind="pattern",
                        title="Local title", media={}, missing=missing, data=dict(slot=1, score=score))
                   for key, model, score, missing in (("secret-b", "bass", bass, []),
                                                      ("secret-k", "keys", keys, []),
                                                      ("partial", "keys", keys, ["Uncertain gate"]))]
        self.bundle = catalog.pack(dict(format=catalog.FORMAT, records=records))
        self.library.write_bytes(catalog.dumps(self.bundle))

    def command(self, *args, status=0):
        with redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
            result = replay.main(["run", str(self.log), *map(str, args)])
        self.assertEqual(result, status, err.getvalue())
        if status:
            self.assertEqual(out.getvalue(), "")
            self.assertIn("Stop.", err.getvalue())
        else:
            self.assertEqual(err.getvalue(), "")
            return json.loads(out.getvalue())

    def test_keys_comparison_uses_same_score_and_clock_policy(self):
        # One clock advances four ticks, so Continue resumes within step one.
        self.log.write_bytes((replay.HERE / "test_continue.csv").read_bytes())
        self.bundle["library"]["records"][1]["data"]["score"] = volca.keys(
            {0: Play((48, 52, 55), 8)}, steps=2, smooth=True, cutoff=[0, 120], delay_time=[120, 0])
        self.library.write_bytes(catalog.dumps(catalog.pack(self.bundle["library"])))
        result = self.command("--compare-keys", "--library", self.library, "--keys", "secret-k",
                              "--page", self.page, "--timeout-us", 500)
        self.assertEqual(result["motion"], dict(changed_samples=4, total_samples=8, first_change_us=200))
        a, b = payload(self.page.read_text(encoding="utf-8"))["runs"]
        self.assertEqual((a["timeout"], b["timeout"]), (500, 500))
        self.assertEqual((a["keys_resume"], b["keys_resume"]), ("phase", "hold"))
        self.assertEqual(a["spans"], b["spans"])
        self.assertNotEqual(a["code"]["keys"], b["code"]["keys"])
        self.assertEqual((a["motion"][4][2:], b["motion"][4][2:]), ([20, 100], [0, 120]))
        self.assertEqual(self.command("--compare-keys", "--library", self.library,
                                      "--keys", "secret-k")["runs"][0]["timeout_us"], None)

    def test_uninterrupted_keys_have_no_changed_samples(self):
        report = self.command("--compare-keys")
        self.assertIsNone(report["motion"]["first_change_us"])
        self.assertEqual(report["motion"]["changed_samples"], 0)

    def test_glide_private_comparison_with_shared_timeout(self):
        self.log.write_bytes((replay.HERE / "test_continue.csv").read_bytes())
        result = self.command("--compare-glide", "--timeout-us", 500, "--page", self.page)
        runs = payload(self.page.read_text(encoding="utf-8"))["runs"]
        self.assertEqual([r["keys_resume"] for r in runs], ["phase", "hold", "glide"])
        self.assertEqual([r["timeout"] for r in runs], [500] * 3)
        self.assertEqual(result["runs"], list(map(replay.summary, runs)))
        self.assertEqual(result["motion"]["hold"]["first_change_us"], 200)
        self.assertEqual(result["motion"]["glide"]["first_change_us"], 200)
        phase, hold, glide = runs
        self.assertEqual(glide["spans"], phase["spans"])
        self.assertEqual(glide["motion"][4][2:], glide["motion"][3][2:])
        self.assertNotEqual(hold["motion"][4][2:], glide["motion"][4][2:])

    def test_selected_scores_and_private_output(self):
        result = self.command("--library", self.library, "--bass", "secret-b", "--keys", "secret-k",
                              "--page", self.page, "--timeout-us", 250)
        page = self.page.read_text(encoding="utf-8")
        data = payload(page)
        self.assertIsNone(data["sample"])
        self.assertEqual(data["labels"], ["Library", "Library"])
        for value in ("secret-b", "secret-k", "Local title", self.library.name, self.log.name):
            self.assertNotIn(value, page)
        self.assertEqual(result["runs"], list(map(replay.summary, data["runs"])))
        self.assertEqual([r["timeout"] for r in data["runs"]], [None, 250])
        for run in data["runs"]:
            self.assertCountEqual([s[:4] for s in run["spans"]],
                                  [[100, 300, 1, 31], [100, 250, 4, 73]])
        mixed = replay.scores(self.library, None, "secret-k")
        self.assertEqual(mixed["bass"], replay.examples()["bass"])
        self.assertNotEqual(mixed["keys"], replay.examples()["keys"])

    def test_reject_incomplete_wrong_and_unsealed_scores_before_writing(self):
        for bass, keys in ((None, None), ("unknown", None), ("secret-k", None), (None, "partial")):
            with self.subTest(bass=bass, keys=keys), self.assertRaises(ValueError):
                replay.scores(self.library, bass, keys)
        with self.assertRaises(ValueError):
            replay.scores(None, "secret-b", None)
        self.bundle["library"]["records"][0]["title"] = "Changed"
        self.library.write_bytes(catalog.dumps(self.bundle))
        self.command("--library", self.library, "--bass", "secret-b", "--page", self.page, status=1)
        self.assertFalse(self.page.exists())

    def test_protect_existing_files_and_public_folder(self):
        self.page.write_bytes(b"original")
        self.command("--page", self.page, status=1)
        self.assertEqual(self.page.read_bytes(), b"original")
        public = self.root / "docs" / "nested"
        public.mkdir(parents=True)
        mock_source = self.root / "firmware"
        mock_source.mkdir()
        (mock_source / "replay.html").write_text("__REPLAY_DATA__", encoding="ascii")
        with patch.object(replay, "HERE", mock_source):
            for target in (self.root / "public.html", public / "secret.private.html"):
                self.command("--page", target, status=1)
                self.assertFalse(target.exists())
        self.assertEqual(self.library.read_bytes(), catalog.dumps(self.bundle))

    def test_invalid_log_never_creates_page_or_partial_report(self):
        self.log.write_bytes(self.log.read_bytes() + b"400,OUT,90\n")
        self.command("--page", self.page, status=1)
        self.assertFalse(self.page.exists())
