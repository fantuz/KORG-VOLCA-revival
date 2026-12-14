"""Service review against invented records in temporary folders."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
import shutil
import unittest

from librarian import catalog
from librarian.example import library
from . import assessment, evidence, sources, test_evidence


class StrictReview(unittest.TestCase):
    def setUp(self):
        # Reuse the independent block maps and witness forms from the file tests.
        self.files = test_evidence.EvidenceTests()
        self.files.setUp()
        self.addCleanup(self.files.doCleanups)

    def case(self, model):
        return dict(assessment.template(model, "fixture"), revision="test")

    def complete(self, model, root, digest):
        case = self.case(model)
        for name in ("identity", "acquisition", "configuration", "independence"):
            case[name] = dict.fromkeys(case[name], "ref:document")
        for index, boot in enumerate(case["cold_starts"]):
            ref = f"ref:boot-{index}"
            boot.update(report=ref, slots=["match"] * 8, checks=dict.fromkeys(boot["checks"], ref))
        pattern, program = [r for r in library()["records"] if r["model"] == model and not r["missing"]]
        rows = [dict(program, unit="fixture")]
        for slot in ("working", *range(1, 9)):
            filename = f"take-{slot}.wav"
            (root / filename).write_bytes(f"synthetic-{slot}".encode())
            rows.append(dict(pattern, unit="fixture", id=f"p{slot}", data=dict(pattern["data"], slot=slot)))
            rows.append(dict(pattern, unit="fixture", id=f"a{slot}", kind="performance",
                             media=dict(audio=filename), data=dict(pattern=f"p{slot}", bpm=120,
                             clock="virtual", start=0, program=program["id"])))
        bundle = catalog.pack(dict(format=catalog.FORMAT, records=rows), root)
        case["library_sha256"] = bundle["sha256"]
        return dict(case=case, exports=root, trusted=digest, bundle=bundle, media=root)

    def test_legacy_matches_are_insufficient(self):
        for model, prepare, expected in (("bass", self.files.prepare, "read_sources"),
                                         ("keys", self.files.sourced, "addressed_blocks")):
            root = prepare(model)
            args = self.complete(model, root, evidence.pin(root))
            legacy = assessment.assess(**args)
            self.assertEqual(legacy["status"], "manual_review")
            self.assertNotIn("strict_review", legacy)
            audit = assessment.assess(**args, strict=True)
            self.assertEqual(audit["ordinary_flash"], {"main": "matched", "panel": "matched"})
            self.assertEqual(audit["status"], "gaps")
            self.assertEqual(audit["gaps"], ["flash." + expected])

    def test_well_documented_pair_and_readback(self):
        for model in assessment.MODELS:
            root = self.files.mapped(model)
            args = self.complete(model, root, evidence.pin(root, require_blocks=True))
            audit = assessment.assess(**args, strict=True)
            self.assertEqual(audit["strict_review"], dict(provenance="addressed_blocks",
                             repeat_groups=dict(main=0, panel=0), witness="not_required"))
            self.assertEqual(audit["status"], "manual_review")
            self.assertEqual(audit["physical_restore"], "unverified")
            self.assertEqual(audit["whole_instrument"], "unverified")
            with self.assertRaisesRegex(ValueError, "does not apply"):
                assessment.assess(**args, strict=True, report_sha256="0"*64)

    def test_cached_readback_stops_review(self):
        root = self.files.mapped()
        digest = evidence.pin(root)
        record = root / "after" / sources.FILENAME
        doc = catalog.read(record)
        doc["panel"]["ranges"][-1][-1] = "cache"
        record.write_bytes(catalog.dumps(doc))
        with self.assertRaisesRegex(ValueError, "cache"):
            assessment.assess(self.case("bass"), exports=root, trusted=digest, strict=True)

    def test_witness_conflicts_take_priority_over_missing_readback(self):
        root, digest, form = self.files.corroborated("keys")
        args = dict(case=self.case("keys"), strict=True, exports=root, trusted=digest)
        audit = assessment.assess(**args)
        self.assertIn("flash.repeats.witness", audit["gaps"])
        self.assertIn("flash.panel.after", audit["gaps"])
        self.assertEqual(audit["strict_review"]["repeat_groups"], dict(main=1, panel=1))
        form["panel"]["independent"] = False
        form["main"]["groups"][0]["expected"] = None
        pin = self.files.review(root, form)
        report = assessment.assess(**args, report_sha256=pin)
        self.assertEqual(report["status"], "conflicts")
        self.assertIn("flash.repeats.main.expected_at_0", report["gaps"])
        self.assertIn("flash.repeats.panel.independent", report["failures"])
        with self.assertRaisesRegex(ValueError, "Review SHA-256"):
            assessment.assess(**args, report_sha256="0"*64)

    def test_repeat_check_on_cli_requires_a_separate_readback(self):
        root, digest, form = self.files.corroborated()
        pin = self.files.review(root, form)
        args = self.complete("bass", root, digest)
        (root / "case.json").write_bytes(catalog.dumps(args["case"]))
        (root / "music.vlib").write_bytes(catalog.dumps(args["bundle"]))
        cmd = ["check", str(root / "case.json"), "--strict", "--exports", str(root), "--sha256",
               digest, "--media", str(root), "--library", str(root / "music.vlib"), "--report-sha256", pin]
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(assessment.main(cmd), 1)
        self.assertEqual(json.loads(out.getvalue())["status"], "gaps")
        after = root / "after"
        shutil.copytree(root / "witness", after)
        with redirect_stderr(StringIO()) as err:
            self.assertEqual(assessment.main(cmd), 2)
        self.assertIn("reuses the after capture", err.getvalue())
        source = catalog.read(after / sources.FILENAME)
        source["identity"]["capture"] = "separate"
        for part in ("main", "panel"):
            source[part]["session"] = part + "-separate"
        (after / "identity.json").write_bytes(catalog.dumps(source["identity"]))
        (after / sources.FILENAME).write_bytes(catalog.dumps(source))
        saved = {p: p.read_bytes() for p in root.rglob("*") if p.is_file()}
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(assessment.main(cmd), 0)
        result = json.loads(out.getvalue())
        self.assertEqual(result["strict_review"]["witness"], "manual_review")
        self.assertEqual(result["physical_restore"], "unverified")
        self.assertNotIn("ref:", out.getvalue())
        self.assertEqual(saved, {p: p.read_bytes() for p in root.rglob("*") if p.is_file()})

    def test_missing_evidence_and_inapplicable_option(self):
        case = self.case("bass")
        report = assessment.assess(case, strict=True)
        self.assertEqual(report["strict_review"]["provenance"], "unverified")
        self.assertIsNone(report["strict_review"]["repeat_groups"])
        self.assertEqual(report["status"], "gaps")
        with self.assertRaisesRegex(ValueError, "--strict"):
            assessment.assess(case, report_sha256="0"*64)
        with self.assertRaisesRegex(ValueError, "--exports"):
            assessment.assess(case, strict=True, report_sha256="0"*64)
