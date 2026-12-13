"""Synthetic service exports only. No device access or manufacturer files."""

from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import evidence
from .test_hexcheck import END, line, synthetic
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

    def test_pinned_hex_sources_and_separate_readback_for_each_model(self):
        for model in ("bass", "keys"):
            root = self.prepare(model)
            for stage in ("first", "second", "after"):
                folder = root / stage
                for part in ("main", "panel"):
                    raw = synthetic((folder / (part+".bin")).read_bytes())
                    (folder / (part+".hex")).write_bytes(raw.upper() if stage == "second" else raw)
            digest = evidence.pin(root)
            hashes = evidence.pinned(root, digest)["hex_sha256"]
            self.assertEqual(set(hashes), {"a", "b"})
            self.assertNotEqual(hashes["a"]["main"], hashes["b"]["main"])
            result = evidence.verify(root, digest)
            self.assertEqual(result["hex_sha256"], hashes["a"])
            self.assertEqual(result["physical_restore"], "unverified")
            path = root / "second/main.hex"
            # Reformatting an original leaves the data intact but changes the record.
            path.write_bytes(path.read_bytes().lower())
            with self.assertRaisesRegex(ValueError, "pinned manifest"):
                evidence.verify(root, digest)
            path.unlink()
            with self.assertRaisesRegex(ValueError, "pinned manifest"):
                evidence.verify(root, digest)

    def test_one_omitted_zero_stops_pin_despite_two_matching_binaries(self):
        root = self.prepare()
        folder = root / "second"
        data = (folder / "panel.bin").read_bytes()
        zero = data.index(0)
        start = zero // 128 * 128
        raw = synthetic(data, skip=start)[:-len(END)]
        raw += b"".join(line(0, i, data[i:i+1]) for i in range(start, start+128) if i != zero)
        (folder / "panel.hex").write_bytes(raw+END)
        with self.assertRaisesRegex(ValueError, "second/panel.hex .*missing bytes 1"):
            evidence.pin(root)
        self.assertFalse((root / "baseline.json").exists())

    def test_after_companion_must_match_the_readback_even_if_binaries_agree(self):
        root = self.prepare("keys")
        digest = evidence.pin(root)
        data = bytearray((root / "after/main.bin").read_bytes())
        data[-1] ^= 1
        path = root / "after/main.hex"
        path.write_bytes(synthetic(data, skip=0))
        with self.assertRaisesRegex(ValueError, "missing bytes 128, conflicts 1"):
            evidence.verify(root, digest)
        path.write_bytes(synthetic(data))
        with self.assertRaisesRegex(ValueError, "missing bytes 0, conflicts 1"):
            evidence.verify(root, digest)
        # If the after pair agrees but differs from the baseline, still report the damage.
        (root / "after/main.bin").write_bytes(data)
        result = evidence.verify(root, digest)
        self.assertEqual(result["ordinary_flash"], "different")
        self.assertEqual(result["differences"]["main"]["changed_ranges"][0]["block_id"], 2)

    def test_hard_linked_companions_are_one_file(self):
        root = self.prepare()
        path = root / "first/panel.hex"
        path.write_bytes(synthetic((root / "first/panel.bin").read_bytes()))
        try:
            (root / "second/panel.hex").hardlink_to(path)
        except OSError as error:
            self.skipTest(str(error))
        with self.assertRaisesRegex(ValueError, "Reused panel.hex"):
            evidence.pin(root)
        (root / "second/panel.hex").unlink()
        digest = evidence.pin(root)
        (root / "after/panel.hex").hardlink_to(path)
        with self.assertRaisesRegex(ValueError, "Reused panel.hex"):
            evidence.verify(root, digest)

    def test_no_ambiguous_capture_ids_or_duplicate_json_keys(self):
        root = self.prepare()
        path = root / "first/identity.json"
        original = path.read_bytes()
        path.write_bytes(b'{"model":"keys",'+original[1:])
        with self.assertRaisesRegex(ValueError, "Duplicate JSON key"):
            evidence.pin(root)
        path.write_bytes(evidence.encode(dict(json.loads(original), capture=" B ")))
        with self.assertRaisesRegex(ValueError, "distinct"):
            evidence.pin(root)
        path.write_bytes(original)
        digest = evidence.pin(root)
        path = root / "after/coverage.json"
        path.write_bytes(b'{"main":["unknown"],'+path.read_bytes()[1:])
        with self.assertRaisesRegex(ValueError, "Duplicate JSON key"):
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
        for field, value in (("capture", " A "), ("capture", "b"), ("unit", "another"),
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
