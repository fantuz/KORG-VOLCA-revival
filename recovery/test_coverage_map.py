"""Exercise all saved locations, partial evidence and unit boundaries offline."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from librarian import catalog, example
from . import coverage_map as coverage, fm_slots


def observations(*rows):
    return dict(format=coverage.OBSERVATIONS, records=list(rows))


def note(unit, slot, kind="sequence"):
    return dict(unit=coverage.DEFAULTS[unit], model=unit.split("-")[0],
                kind=kind, slot=slot, sha256=fm_slots.digest([unit, slot]))


class CoverageTests(TestCase):
    def test_demo_distinct_populations(self):
        data = coverage.report(coverage.examples().values())
        self.assertEqual(data["format"], "revival-coverage/1")
        self.assertEqual(data["physical_restore"], "unverified")
        self.assertEqual(data["summary"]["slots"], dict(recorded=18, unknown=38, partial=1, conflict=1))
        self.assertEqual(data["summary"]["working"], dict(recorded=2, unknown=5, partial=0, conflict=0))
        self.assertEqual(data["summary"]["programs"], dict(recorded=31, unknown=1, partial=0, conflict=0))
        self.assertEqual(data["units"]["beats"]["slots"][-1], "recorded")
        self.assertEqual(data["units"]["kick"]["slots"][-1], "conflict")
        self.assertEqual(data["units"]["bass"]["slots"][1], "unknown")
        self.assertEqual(data["references"], [*range(1, 16), 32])
        repeats = [row for row in data["evidence"] if row.get("duplicate")]
        self.assertEqual([(row["source"], row["row"]) for row in repeats], [(3, 2)])

    def test_every_slot_is_reachable(self):
        expected = dict(bass=8, keys=8, beats=8, kick=16, fm=16)
        expected.update({"monotribe-a": 1, "monotribe-b": 1})
        records = [note(unit, "working") for unit in expected]
        for unit, total in expected.items():
            if unit != "fm":
                records.extend(note(unit, i + 1) for i in range(total))
        result = coverage.report([observations(*records), fm_slots.example()])
        self.assertEqual(result["summary"]["slots"]["recorded"], 58)
        self.assertEqual(result["summary"]["working"]["recorded"], 7)
        self.assertEqual(result["summary"]["programs"]["recorded"], 32)
        self.assertEqual(result["physical_restore"], "unverified")
        self.assertEqual({k: len(v["slots"]) for k, v in result["units"].items()}, expected)

    def test_no_hardware_or_performance_inference(self):
        context = observations(*(note("kick", None, kind) for kind in ("settings", "service", "audio")))
        report = coverage.report([context])
        self.assertEqual(report["summary"]["slots"]["unknown"], 58)
        self.assertEqual(report["summary"]["working"]["unknown"], 7)
        self.assertEqual([x["kind"] for x in report["evidence"]], ["settings", "service", "audio"])
        self.assertNotIn("sha256", json.dumps(report))

    def test_drafts_working_and_unknown_are_separate(self):
        draft = example.library()
        first = draft["records"][0]
        first["missing"] = ["Check ties"]
        draft["records"][-1]["data"]["slot"] = "unknown"
        result = coverage.report([draft])
        units = result["units"]
        self.assertEqual(units["bass"]["slots"][:2], ["partial", "unknown"])
        self.assertEqual(units["monotribe-a"]["slots"], ["recorded"])
        self.assertEqual(units["monotribe-a"]["working"], "unknown")
        self.assertEqual(units["monotribe-b"]["slots"], ["unknown"])
        self.assertEqual(units["monotribe-b"]["working"], "recorded")
        self.assertEqual(units["keys"]["slots"], ["unknown"] * 8)
        self.assertIsNone(result["evidence"][-1]["slot"])
        self.assertEqual(result["evidence"][-1]["row"], 8)

    def test_conflicting_hidden_scores_are_order_independent(self):
        draft = example.library()
        other = deepcopy(draft)
        other["records"][0]["data"]["score"]["lanes"][2]["events"][-1]["pitch"] += 1
        result = coverage.report([draft, other])
        self.assertEqual(result["units"]["bass"]["slots"][0], "conflict")
        self.assertEqual(result["units"], coverage.report([other, draft])["units"])
        self.assertEqual(result["summary"]["working"]["recorded"], 2)

    def test_index_checksums_and_private_media(self):
        draft = example.library()
        draft["records"][0]["media"]["audio"] = "unopened.wav"
        result = coverage.report([draft])
        self.assertEqual(result["evidence"][0]["media"], ["audio"])
        self.assertNotIn("unopened.wav", json.dumps(result))
        self.assertNotIn(draft["records"][0]["title"], json.dumps(result))
        bundle = catalog.pack(example.library())
        result = coverage.report([bundle])
        self.assertTrue(result["sources"][0]["index_checked"])
        bundle["library"]["records"][0]["data"]["slot"] = 3
        with self.assertRaisesRegex(ValueError, "checksum"):
            coverage.report([bundle])

    def test_fm_links_include_all_references_to_a_conflicting_voice(self):
        fm = fm_slots.example()
        fm["sequences"][1]["program"] = 1
        changed = deepcopy(fm)
        changed["programs"][0] = changed["programs"][1]
        result = coverage.report([fm, changed])
        self.assertEqual(result["programs"][0], "conflict")
        self.assertEqual(result["units"]["fm"]["slots"][:3], ["conflict", "conflict", "recorded"])
        self.assertEqual(result["references"][:2], [1, 1])
        result = coverage.report([fm_slots.example(), fm_slots.example(case="relinked")])
        self.assertEqual(result["summary"]["slots"]["conflict"], 2)
        self.assertEqual(result["references"][0], None)
        self.assertIsNone(result["references"][-1])

    def test_incomplete_inventories_do_not_fill_each_others_gaps(self):
        one = fm_slots.example(case="missing")
        two = fm_slots.example()
        two["sequences"][0] = None
        data = coverage.report([one, two])
        self.assertEqual(data["programs"][0], "partial")
        self.assertEqual(data["units"]["fm"]["slots"][0], "partial")
        self.assertEqual(data["references"][0], 1)
        both = coverage.report([two, two])
        self.assertEqual(both["units"]["fm"]["slots"][0], "unknown")
        self.assertIsNone(both["references"][0])

    def test_explicit_monotribe_assignment_and_strict_aliases(self):
        aliases = {**coverage.DEFAULTS, "monotribe-a": "tribe-b", "monotribe-b": "tribe-a"}
        result = coverage.report([example.library()], aliases)
        self.assertEqual(result["units"]["monotribe-a"]["working"], "recorded")
        self.assertEqual(result["units"]["monotribe-b"]["slots"], ["recorded"])
        for bad in ["", None, [], "A", "!", "tribe-a", "a" * 49, "missing"]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                coverage.report([example.library()], {**coverage.DEFAULTS, "monotribe-b": bad})
        with self.assertRaises(ValueError):
            coverage.report([example.library()], {"bass": "bass-1"})
        with self.assertRaises(ValueError):
            coverage.report([fm_slots.example(unit="bass-1")])

    def test_reject_wrong_locations_and_unsupported_sources(self):
        valid = note("beats", 8)
        for key, value in (("slot", True), ("slot", 2.0), ("slot", 9), ("slot", 0), ("model", "kick"),
                           ("slot", "unknown"), ("unit", "other"), ("kind", "audio"),
                           ("sha256", "F" * 64), ("sha256", "123"), ("path", "file")):
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                coverage.report([observations({**valid, key: value})])
        with patch("librarian.exchange.summary") as summary:
            for wrong in [None, observations(), observations(note("fm", 1)),
                          {"format": "revival-library/2"}, {"format": "revival-virtual-rig/1"}]:
                with self.subTest(data=wrong), self.assertRaises(ValueError):
                    coverage.report([wrong])
            summary.assert_not_called()
        with self.assertRaises(ValueError):
            coverage.report([])

    def test_cli_no_overwrite_utf8_and_bad_inputs(self):
        def invoke(*args):
            text = StringIO()
            with redirect_stdout(text), redirect_stderr(StringIO()):
                code = coverage.main(list(map(str, args)))
            return code, text.getvalue()

        with TemporaryDirectory() as temp:
            root = Path(temp) / "session"
            self.assertEqual(invoke("example", root), (0, ""))
            self.assertEqual(invoke("example", root), (2, ""))
            output = root / "map.private.json"
            aliases = root / "aliases.private.json"
            args = ["report", *(root / name for name in coverage.examples()), "--aliases", aliases,
                    "--output", output]
            self.assertEqual(invoke(*args), (0, ""))
            code, data = invoke("demo")
            self.assertEqual(code, 0)
            self.assertEqual(catalog.read(output), json.loads(data))
            self.assertEqual(invoke(*args), (2, ""))
            self.assertEqual(catalog.read(output), json.loads(data))
            aliases.write_text("null", encoding="utf-8")
            self.assertEqual(invoke(*args[:-2]), (2, ""))
            broken = root / "broken.json"
            broken.write_text('{"format":"draft","format":"draft"}', encoding="utf-8")
            self.assertEqual(invoke("report", broken), (2, ""))
