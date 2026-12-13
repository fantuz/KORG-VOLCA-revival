"""Synthetic service exports only. No device access or manufacturer files."""

from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import evidence
from .test_snapshots import fixture


class EvidenceTests(unittest.TestCase):
    def test_demo(self):
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(evidence.main(["demo"]), 0)
        self.assertEqual(out.getvalue().count("detected all 68"), 2)

    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def prepare(self, model="bass", panel=True):
        root = self.root / model
        for stage, (info, parts) in zip(("first", "second", "after"), fixture(model, panel)):
            folder = root / stage
            folder.mkdir(parents=True)
            (folder / "identity.json").write_text(json.dumps(info), encoding="utf-8")
            coverage = {"main": ["read"] * 4, "panel": ["read"] * 64}
            (folder / "coverage.json").write_text(json.dumps(coverage), encoding="utf-8")
            for name, data in parts.items():
                (folder / (name + ".bin")).write_bytes(data)
        return root

    def test_roundtrip_and_exclusive_creation(self):
        for model in ("bass", "keys"):
            root = self.prepare(model)
            digest = evidence.pin(root)
            files = json.loads((root / "baseline.json").read_bytes())["files"]
            self.assertEqual(len(files["main"]["ranges"]), 4)
            self.assertEqual([(r["offset"], r["block_id"]) for r in files["main"]["ranges"]],
                             [(0, 2), (0x4000, 3), (0x8000, 1), (0x10000, 0)] if model == "bass"
                             else [(0, 4), (0x8000, 5), (0x10000, 3), (0x20000, 2)])
            self.assertEqual(len(files["panel"]["ranges"]), 64)
            with self.assertRaises(FileExistsError):
                evidence.pin(root)
            report = evidence.verify(root, digest.upper())
            self.assertEqual(report["ordinary_flash"], "matched")
            self.assertEqual(report["physical_restore"], "unverified")
            self.assertEqual(report["whole_instrument"], "unverified")

    def test_manifest_or_both_originals_changed(self):
        root = self.prepare()
        digest = evidence.pin(root)
        path = root / "baseline.json"
        original = path.read_bytes()
        path.write_bytes(original + b" ")
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            evidence.verify(root, digest)
        path.write_bytes(original)
        for stage in ("first", "second"):
            path = root / stage / "panel.bin"
            path.write_bytes(path.read_bytes()[::-1])
        with self.assertRaisesRegex(ValueError, "Original captures"):
            evidence.verify(root, digest)

    def test_partial_coverage_and_uniform_block(self):
        with self.assertRaisesRegex(ValueError, "panel"):
            evidence.pin(self.prepare(panel=False))
        root = self.prepare("keys")
        for stage in ("first", "second"):
            path = root / stage / "main.bin"
            path.write_bytes(b"\xff" * 32768 + path.read_bytes()[32768:])
        with self.assertRaisesRegex(ValueError, "uniform"):
            evidence.pin(root)
        self.assertFalse((root / "baseline.json").exists())

    def test_coverage_requires_positive_evidence_for_all_three_captures(self):
        root = self.prepare()
        for stage, name in (("first", "main"), ("second", "panel"), ("after", "panel")):
            path = root / stage / "coverage.json"
            old = path.read_bytes()
            data = json.loads(old)
            data[name][-1] = "blocked"
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.subTest(stage=stage), self.assertRaisesRegex(ValueError, "confirmed"):
                if stage == "after":
                    evidence.verify(root, evidence.pin(root))
                else:
                    evidence.pin(root)
            path.write_bytes(old)

    def test_single_blank_panel_block(self):
        root = self.prepare()
        for stage in ("first", "second"):
            path = root / stage / "panel.bin"
            path.write_bytes(bytes(128) + path.read_bytes()[128:])
        with self.assertRaisesRegex(ValueError, "uniform panel"):
            evidence.pin(root)

    def test_identity_reuse_and_missing_panel(self):
        root = self.prepare()
        digest = evidence.pin(root)
        path = root / "after/identity.json"
        info = json.loads(path.read_text(encoding="utf-8"))
        for field, value in (("capture", "a"), ("capture", "b"), ("unit", "another"),
                             ("revision", "different"), ("panel_chip", "unknown")):
            path.write_text(json.dumps(dict(info, **{field: value})), encoding="utf-8")
            with self.subTest(field=field), self.assertRaises(ValueError):
                evidence.verify(root, digest)
        path.write_text(json.dumps(info), encoding="utf-8")
        (root / "after/panel.bin").unlink()
        with self.assertRaisesRegex(ValueError, "panel"):
            evidence.verify(root, digest)

    def test_multiple_regions_and_lengths(self):
        root = self.prepare()
        digest = evidence.pin(root)
        path = root / "after/main.bin"
        data = bytearray(path.read_bytes())
        for offset in (0, 16384, 131071):
            data[offset] ^= 1
        path.write_bytes(data)
        panel = root / "after/panel.bin"
        data = bytearray(panel.read_bytes()[:-1])
        data[128] ^= 1
        panel.write_bytes(data)
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(evidence.main(["verify", str(root), "--sha256", digest]), 1)
        changes = json.loads(out.getvalue())["differences"]
        self.assertEqual([r["offset"] for r in changes["main"]["changed_ranges"]],
                         [0, 16384, 65536])
        self.assertFalse(changes["main"]["length_mismatch"])
        self.assertTrue(changes["panel"]["length_mismatch"])
        self.assertEqual(changes["panel"]["changed_ranges"],
                         [{"block_id": 1, "offset": 128, "bytes": 128},
                          {"block_id": 63, "offset": 8064, "bytes": 128}])
