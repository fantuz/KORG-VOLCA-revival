"""Synthetic, deliberately incomplete service copies. No device or private records."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import evidence, hexcompare
from .test_hexcheck import END, line, synthetic
from .test_snapshots import fixture


class PassChecks(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.dirs = [Path(temp.name) / stage for stage in ("first", "second", "after")]
        for path in self.dirs:
            path.mkdir()

    def prepare(self, model, part, files, declared=True):
        for folder, (identity, _), raw in zip(self.dirs, fixture(model), files, strict=True):
            (folder / "identity.json").write_bytes(evidence.encode(identity))
            if declared:
                (folder / "coverage.json").write_bytes(evidence.encode(
                    dict(main=["read"]*4, panel=["read"]*64)))
            (folder / (part + ".hex")).write_bytes(raw)

    def test_shared_partial_block_detects_both_original_dispute_and_later_change(self):
        for model, block in (("bass", 2), ("keys", 4)):
            self.prepare(model, "main", [line(0, 3, b"A\0BX")+END,
                                         line(0, 4, b"\0CYZ")+END,
                                         line(0, 3, b"A!BXZ")+END])
            report = hexcompare.compare("main", *self.dirs)
            self.assertEqual(report["status"], "differences")
            self.assertEqual(report["conflict_blocks"], [block])
            self.assertEqual(report["changed_blocks"], [block])
            self.assertEqual(report["first_conflict_offsets"], [5, 6])
            self.assertEqual(report["first_changed_offsets"], [4])
            self.assertEqual(report["original_bytes"]["first_only"], 1)
            self.assertEqual(report["original_bytes"]["second_only"], 1)
            self.assertEqual(report["after_bytes"]["matched"], 0)
            self.assertEqual(report["after_bytes"]["changed"], 1)
            self.assertIn(block, report["passes"][0]["read_but_incomplete"])

    def test_complementary_files_never_form_a_baseline(self):
        raw = fixture("bass")[0][1]["panel"]
        self.prepare("bass", "panel", [synthetic(raw[:4096]),
                                       b"".join(line(0, i, raw[i:i+128])
                                                for i in range(4096, 8192, 128))+END,
                                       synthetic(raw)])
        report = hexcompare.compare("panel", *self.dirs)
        self.assertEqual(report["status"], "incomplete")
        self.assertEqual(report["original_bytes"],
                         dict(agreed=0, conflict=0, first_only=4096, second_only=4096, unseen=0))
        self.assertEqual(report["after_bytes"]["no_consensus"], 8192)
        self.assertEqual(report["after_bytes"]["matched"], 0)

    def test_different_record_boundaries_and_order_same_observations(self):
        raw = fixture("keys")[0][1]["panel"]
        reordered = b"".join(line(0, i, raw[i:i+64]) for i in reversed(range(0,8192,64))) + END
        self.prepare("keys", "panel", [synthetic(raw), reordered, synthetic(raw, 0)])
        original = hexcompare.compare("panel", *self.dirs[:2])
        self.assertEqual(original["status"], "consistent")
        self.assertEqual(original["original_bytes"]["agreed"], 8192)
        self.assertIsNone(original["after_bytes"])
        self.assertEqual(original["independent_acquisition"], "unverified")
        self.assertNotEqual(*[p["source_sha256"] for p in original["passes"]])
        later = hexcompare.compare("panel", *self.dirs)
        self.assertEqual(later["status"], "incomplete")
        self.assertEqual(later["after_bytes"],
                         dict(matched=8064, changed=0, missing=128, no_consensus=0))

    def test_upper_bank_and_bounded_conflict_examples(self):
        raw = fixture("keys")[0][1]["main"]
        changed = bytearray(raw)
        for n in range(12):
            changed[262143-n] ^= 1
        self.prepare("keys", "main", [synthetic(raw), synthetic(changed), synthetic(raw)])
        result = hexcompare.compare("main", *self.dirs)
        self.assertEqual(result["conflict_blocks"], [2])
        self.assertEqual(result["original_bytes"]["conflict"], 12)
        self.assertEqual(result["first_conflict_offsets"], list(range(262132, 262140)))
        self.assertEqual(result["after_bytes"]["no_consensus"], 12)

    def test_missing_claims_unknown_status_and_uniform_fill_require_review(self):
        raw = synthetic(fixture("bass")[0][1]["panel"])
        self.prepare("bass", "panel", [raw]*3, declared=False)
        report = hexcompare.compare("panel", *self.dirs)
        self.assertEqual(report["status"], "review")
        self.assertEqual(report["passes"][2]["unconfirmed_blocks"], list(range(64)))
        self.prepare("bass", "panel", [raw]*3)
        path = self.dirs[1] / "coverage.json"
        claim = json.loads(path.read_bytes())
        claim["panel"][6] = "unknown"
        path.write_bytes(evidence.encode(claim))
        report = hexcompare.compare("panel", *self.dirs)
        self.assertEqual(report["status"], "review")
        self.assertEqual(report["passes"][1]["unconfirmed_blocks"], [6])
        self.prepare("bass", "panel", [synthetic(bytes(8192))]*3)
        report = hexcompare.compare("panel", *self.dirs)
        self.assertEqual(report["status"], "review")
        self.assertTrue(report["passes"][1]["repeated_halves"])
        self.assertEqual(report["passes"][0]["uniform_blocks"], list(range(64)))

    def test_reject_unrelated_units_reused_passes_and_invalid_evidence(self):
        raw = line(0, 1, b"z")+END
        self.prepare("keys", "panel", [raw]*3)
        path = self.dirs[2] / "identity.json"
        data = json.loads(path.read_bytes())
        for field, replacement in (("unit","x"), ("revision","y"), ("capture"," A ")):
            path.write_bytes(evidence.encode(dict(data, **{field:replacement})))
            with self.subTest(field=field), self.assertRaises(ValueError):
                hexcompare.compare("panel", *self.dirs)
        path.write_bytes(evidence.encode(data))
        claims = self.dirs[1] / "coverage.json"
        for bad in [b'{"main":[],"main":[]}', b'{"panel":[]}', b'{}']:
            claims.write_bytes(bad)
            with self.assertRaises(ValueError):
                hexcompare.compare("panel", *self.dirs)
        self.prepare("keys", "panel", [raw]*3)
        (self.dirs[0] / "panel.hex").write_bytes(raw+END)
        with self.assertRaises(ValueError):
            hexcompare.compare("panel", *self.dirs)

    def test_cli_without_writes(self):
        raw = synthetic(fixture("bass")[0][1]["panel"])
        self.prepare("bass", "panel", [raw]*3)
        a,b,c = map(str, self.dirs)
        args = ["compare", "panel", a,b, "--after", c]
        def files():
            return {f: f.read_bytes() for folder in self.dirs for f in folder.iterdir()}
        before = files()
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(hexcompare.main(args), 0)
        self.assertEqual(json.loads(out.getvalue())["physical_restore"], "unverified")
        self.assertEqual(before, files())
        (self.dirs[2] / "panel.hex").write_bytes(line(0, 0, b"z")+END)
        with redirect_stdout(StringIO()):
            self.assertEqual(hexcompare.main(args), 1)
            self.assertEqual(hexcompare.main(["demo"]), 0)
        with redirect_stderr(StringIO()):
            self.assertEqual(hexcompare.main(["compare","panel", a,a]), 2)
