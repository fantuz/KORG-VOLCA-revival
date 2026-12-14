"""Verify the Studio preservation codec against the offline readers and CLI."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest

from librarian import catalog
from . import coverage_map, fm_slots, rehearsal


# Load the same two modules as Studio. No paths or data are evaluated as code.
NODE = """
require('../workstation/project.js')
require('./rig.js')
require('./preservation.js')
const P=Preservation
const jobs=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
const results=jobs.map(([action,...args])=>{
  try{return {ok:true,value:P[action](...args)}}
  catch(error){return {ok:false,error:error.message}}
})
process.stdout.write(JSON.stringify(results))
"""


def studio(jobs):
    result = subprocess.run(["node", "-e", NODE], input=json.dumps(jobs).encode(),
                            cwd=rehearsal.ROOT, check=True, stdout=subprocess.PIPE, timeout=30)
    return json.loads(result.stdout)


class PreservationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = coverage_map.report(coverage_map.examples().values())
        empty, imported = studio([["empty"], ["coverage", cls.source]])
        cls.book = empty["value"]
        cls.book["report"] = imported["value"]
        cls.book["bank"] = fm_slots.example()
        cls.book["comparison"] = fm_slots.example(case="relinked")
        cls.book["manual"]["keys"].update(working="partial", note="Écho 雨 \U0001f3b9\nTake 2")
        cls.book["manual"]["monotribe-b"]["slots"][0] = "recorded"

    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)

    def test_python_coverage_import_preserves_gaps_without_copying_sources(self):
        view = self.book["report"]
        self.assertEqual(view, {k: self.source[k] for k in ("units", "programs", "references")})
        self.assertEqual(view["units"]["fm"]["slots"][0], "partial")
        self.assertEqual(view["references"][0], 1)
        self.assertEqual(view["programs"][0], "unknown")
        self.assertEqual(view["units"]["kick"]["slots"][-1], "conflict")
        self.assertEqual(view["units"]["beats"]["slots"][-1], "recorded")
        self.assertEqual({k: v["alias"] for k, v in self.book["manual"].items()}, coverage_map.DEFAULTS)
        total, manual = studio([["summary", view["units"]], ["summary", self.book["manual"]]])
        self.assertEqual(total["value"], self.source["summary"]["slots"])
        self.assertEqual(sum(total["value"].values()), 58)
        self.assertEqual(manual["value"], {"recorded": 1, "unknown": 57, "partial": 0, "conflict": 0})

    def test_coverage_rejects_false_totals_bad_links_and_claims_of_restore(self):
        invalid = []
        for category in ("slots", "programs", "working"):
            data = deepcopy(self.source)
            data["summary"][category]["unknown"] += 1
            invalid.append(data)
        for key, value in (("format", "revival-coverage/2"), ("physical_restore", "verified"),
                           ("references", [33] * 16), ("programs", ["unknown"] * 31)):
            invalid.append({**self.source, key: value})
        self.assertRejected([["coverage", item] for item in invalid])

    def test_recorded_fm_phrase_requires_a_recorded_voice_in_coverage_only(self):
        source = coverage_map.report([fm_slots.example()])
        invalid = []
        for problem in (None, "unknown", "partial", "conflict"):
            data = deepcopy(source)
            if problem is None:
                data["references"][15] = None
            else:
                data["programs"][31] = problem
                data["summary"]["programs"]["recorded"] -= 1
                data["summary"]["programs"][problem] += 1
            invalid.append(["coverage", data])
            view = {key: data[key] for key in ("units", "programs", "references")}
            invalid.append(["validate", {**self.book, "report": view}])
        self.assertRejected(invalid)
        separate = deepcopy(self.book)
        separate["manual"]["fm"]["alias"] = "stage-fm"
        separate["manual"]["fm"]["slots"][0] = "recorded"
        self.assertEqual(studio([["validate", separate]])[0]["value"], separate)

    def assertRejected(self, jobs):
        results = studio(jobs)
        self.assertEqual(len(results), len(jobs))
        for i, result in enumerate(results):
            with self.subTest(case=i):
                self.assertFalse(result["ok"])
                self.assertTrue(result["error"])

    def test_fm_voice_links_agree_in_both_readers(self):
        before = fm_slots.example()
        pairs = {case: (before, fm_slots.example(case=case)) for case in fm_slots.CASES}
        duplicate = fm_slots.example(case="swapped")
        duplicate["programs"][20] = before["programs"][0]
        pairs["multiple destinations"] = before, duplicate
        missing = fm_slots.example(case="missing")
        missing["sequences"][1] = None
        pairs["same gaps"] = missing, missing
        pairs["missing baseline"] = missing, before
        changed = fm_slots.example()
        changed["sequences"][5]["sha256"] = fm_slots.digest("changed phrase")
        pairs["same voice, changed phrase"] = before, changed
        results = studio([["compare", a, b] for a, b in pairs.values()])
        for (name, (a, b)), result in zip(pairs.items(), results, strict=True):
            with self.subTest(case=name):
                expected = fm_slots.compare(a, b)
                actual = result["value"]
                for field in ("ok", "programs", "sequences", "links"):
                    self.assertEqual(actual[field], expected[field])
                self.assertEqual(len(actual["rows"]), 16)
                for detail in expected["details"]:
                    row = actual["rows"][detail["sequence"] - 1]
                    self.assertEqual((row["slot"], row["prior"], row["next"], row["voice"], row["found"]),
                                     (detail["sequence"], detail["before"], detail["after"],
                                      detail["voice"], detail["found_at"]))
                if name == "multiple destinations":
                    self.assertEqual(actual["rows"][0]["found"], [21, 32])
                if name == "relinked":
                    self.assertEqual(actual["rows"][0]["phrase"], "same")
                    self.assertEqual(actual["sequences"], [1, 16])
                    self.assertEqual(actual["links"], [])

    def test_malformed_records_and_incompatible_inventories(self):
        jobs = []
        for path, value in [
            (("format",), "revival-preservation/9"),
            (("manual", "monotribe-a", "alias"), "tribe-b"),
            (("manual", "bass", "alias"), "../other"),
            (("manual", "keys", "working"), True),
            (("manual", "fm", "note"), "x" * 401),
            (("manual", "fm", "note"), "x" * 399 + "\ud800"),
            (("manual", "bass", "note"), "x\udfff"),
            (("manual", "beats", "slots"), ["unknown"] * 9),
            (("manual", "kick", "slots", 15), "complete"),
            (("report", "references", 3), 0),
            (("report", "units", "fm", "slots", 15), "unread"),
            (("bank",), None),
            (("bank", "model"), "fm2"),
            (("bank", "programs", 0), "X" * 64),
            (("comparison", "unit"), "different"),
            (("comparison", "sequences", 0, "program"), True),
            (("comparison", "sequences", 1, "program"), 33),
            (("comparison", "sequences", 2, "name"), "extra"),
            (("evidence",), []),
        ]:
            book = deepcopy(self.book)
            obj = book
            for key in path[:-1]:
                obj = obj[key]
            obj[path[-1]] = value
            jobs.append(["validate", book])
        self.assertRejected(jobs)

    def test_cli_records_round_trip_includes_project_and_separate_virtual_inventory(self):
        records = self.root / "observations.private.json"
        records.write_bytes(catalog.dumps(self.book))
        project = self.root / "song.volca.json"
        raw = json.loads(rehearsal._codec("backup")["archive"])["studio"]
        project.write_bytes((raw + "\r\n").encode())
        folder, out = self.root / "saved", self.root / "restored"
        log = StringIO()
        with redirect_stdout(log):
            self.assertEqual(rehearsal.main(["backup", str(folder), "--project", str(project),
                                             "--records", str(records)]), 0)
        archive = folder / "rig.private.json"
        pin = json.loads(log.getvalue())["sha256"]
        self.assertEqual(sha256(archive.read_bytes()).hexdigest(), pin)
        data = catalog.read(archive)
        self.assertEqual(data["format"], "revival-virtual-rig/2")
        self.assertEqual(data["preservation"], self.book)
        restored = StringIO()
        with redirect_stdout(restored):
            self.assertEqual(rehearsal.main(["restore", str(archive), pin, str(out)]), 0)
        report = json.loads(restored.getvalue())
        self.assertEqual((report["files"], report["readback"], report["physical_restore"]),
                         (10, "matched", "unverified"))
        self.assertEqual((out / "restored.volca.json").read_bytes(), project.read_bytes())
        recovered = catalog.read(out / "preservation.private.json")
        self.assertEqual(recovered, self.book)
        self.assertEqual(studio([["validate", recovered]])[0]["value"], self.book)
        self.assertEqual(catalog.read(out / "fm-after.case.json"), rehearsal.inventory(data))
        self.assertNotEqual(catalog.read(out / "fm-after.case.json"), recovered["bank"])

    def test_legacy_archive_omits_records(self):
        folder, out = self.root / "saved", self.root / "restored"
        pin = rehearsal.backup(folder)["sha256"]
        archive = folder / "rig.private.json"
        data = catalog.read(archive)
        self.assertEqual(data["format"], "revival-virtual-rig/1")
        self.assertNotIn("preservation", data)
        self.assertEqual(rehearsal.restore(archive, pin, out)["files"], 9)
        self.assertFalse((out / "preservation.private.json").exists())

    def test_bad_records_fail_before_writing_anything(self):
        records, out = self.root / "records.json", self.root / "saved"
        for data in (b'{"manual":null,"manual":{}}', b"null", catalog.dumps(self.source),
                     catalog.dumps({**self.book, "comparison": fm_slots.example("other")})):
            records.write_bytes(data)
            with redirect_stderr(StringIO()):
                self.assertEqual(rehearsal.main(["backup", str(out), "--records", str(records)]), 2)
            self.assertFalse(out.exists())

    def test_external_digest_includes_the_private_notes(self):
        saved = rehearsal._codec("backup", preservation=self.book)
        archive, out = self.root / "rig.private.json", self.root / "restored"
        raw = saved["archive"].encode()
        self.assertIn(b"Take 2", raw)
        archive.write_bytes(raw.replace(b"Take 2", b"Take 3"))
        with self.assertRaisesRegex(ValueError, "SHA-256 mismatch"):
            rehearsal.restore(archive, saved["pin"], out)
        self.assertFalse(out.exists())

    def test_restore_rejects_malformed_archive_even_with_matching_digest(self):
        archive, out = self.root / "rig.private.json", self.root / "restored"
        valid = json.loads(rehearsal._codec("backup", preservation=self.book)["archive"])
        for fault in ("omit records", "wrong version", "bad slot"):
            state = deepcopy(valid)
            if fault == "omit records":
                del state["preservation"]
            elif fault == "wrong version":
                state["format"] = "revival-virtual-rig/1"
            else:
                state["preservation"]["manual"]["bass"]["slots"].pop()
            raw = json.dumps(state, ensure_ascii=False, separators=(",", ":")).encode()
            archive.write_bytes(raw)
            with self.subTest(fault=fault), self.assertRaises(ValueError):
                rehearsal.restore(archive, sha256(raw).hexdigest(), out)
            self.assertFalse(out.exists())
