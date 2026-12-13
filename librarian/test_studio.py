"""Check that the audition uses reopened scores and that record text stays inert."""

from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import catalog, studio, volca
from .__main__ import main
from .example import library


def embedded(page):
    return json.loads(page.split(studio.MARKER)[1].split("</script>")[0])


class StudioTests(unittest.TestCase):
    def test_demo_matches_committed_and_private_cli_pages(self):
        self.assertEqual(studio.demo(), studio.PAGE.read_text(encoding="utf-8"))
        with TemporaryDirectory() as temp, redirect_stdout(StringIO()):
            index = Path(temp) / "show.vlib"
            index.write_bytes(catalog.dumps(catalog.pack(library())))
            page = Path(temp) / "show.private.html"
            self.assertEqual(main(["listen", str(index), str(page)]), 0)
            self.assertEqual(page.read_bytes(), studio.PAGE.read_bytes())

    def test_audition_matches_reopened_data(self):
        before = library()
        after = catalog.verify(catalog.loads(catalog.dumps(catalog.pack(before))))
        self.assertEqual(studio.session(before), studio.session(after))
        page = embedded(studio.PAGE.read_text(encoding="utf-8"))
        self.assertEqual(page["library"], after)
        traces = page["traces"]
        self.assertEqual(set(traces), {"sub", "chords", "eight", "seven"})
        bass, keys = traces["sub"], traces["chords"]
        self.assertEqual(len(bass["pads"]), 64)
        self.assertEqual(bass["pads"][7], [8, 4, 8])
        self.assertEqual(bass["tracks"][0][:2], [[0, 24, 36, 114], [24, 12, 39, 84]])
        self.assertFalse(any(n[2] == 58 for n in bass["tracks"][2]))
        self.assertEqual(len(keys["motion"]), studio.TICKS)
        self.assertEqual(keys["motion"][24], [24, 24, 24, 38])
        self.assertEqual(keys["tracks"][0][0][0], 3)
        self.assertTrue(any(n[1] > 96 for n in keys["tracks"][0]))
        for trace in traces.values():
            for track in trace["tracks"]:
                for start, length, pitch, level in track:
                    self.assertTrue(0 <= start < start + length <= studio.TICKS)
                    self.assertTrue(0 <= pitch <= 127 and 0 < level <= 127)

    def test_hat_rest_and_skip_in_the_actual_mix(self):
        a, b = (embedded(studio.PAGE.read_text(encoding="utf-8"))["traces"][name]
                for name in ("eight", "seven"))
        self.assertEqual(a["tracks"][:2], b["tracks"][:2])
        self.assertEqual((a["cycle"], b["cycle"]), (8, 56))
        for trace, count in ((a, 35), (b, 40)):
            self.assertEqual(sum(n[0] < 56 * 24 for n in trace["tracks"][2]), count)
            self.assertEqual(trace["pads"][56], [1, 1, 1])
        self.assertEqual(b["pads"][7], [8, 8, 1])

    def test_divided_timing_and_muted_vco(self):
        bass = studio.trace("bass", volca.example("bass"))
        self.assertFalse(bass["tracks"][1])
        for divisor in (1, 2, 4):
            score = dict(volca.example("keys"), divisor=divisor)
            keys = studio.trace("keys", score)
            self.assertEqual(len(keys["motion"]), studio.TICKS // divisor)
            self.assertEqual(keys["tracks"][0][0][0], 3 * divisor)

    def test_metadata_is_inert_and_partial_patterns_are_silent(self):
        row = library()["records"][2]
        row["title"] = "</script><b>music</b>"
        draft = dict(format=catalog.FORMAT, records=[row])
        page = studio.render(draft)
        self.assertNotIn(row["title"], page)
        self.assertEqual(embedded(page)["library"], draft)
        row["missing"] = ["Check pattern"]
        with self.assertRaises(ValueError):
            studio.render(draft)
        row["missing"] = []
        draft["records"] = [dict(row, id=f"a{i}") for i in range(25)]
        with self.assertRaises(ValueError):
            studio.render(draft)
