"""Run with python -m unittest recovery.test_verify."""

from hashlib import sha256
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import zipfile

from recovery import verify


def record(name, raw):
    return dict(name=name, size=len(raw), sha256=sha256(raw).hexdigest())


class VerificationTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        (self.root / "private").mkdir()
        self.payload = b"test audio"
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w") as archive:
            archive.writestr("a/test.wav", self.payload)
        self.raw = buffer.getvalue()
        self.path = self.root / "private/test.zip"
        self.package = dict(**record("test.zip", self.raw), path="private/test.zip",
                            payloads=[record("a/test.wav", self.payload)])

    def test_valid_no_extraction(self):
        self.path.write_bytes(self.raw)
        verify.verify(self.package, self.root)
        self.assertEqual(list((self.root / "private").iterdir()), [self.path])
        self.assertEqual(self.path.read_bytes(), self.raw)

    def test_missing(self):
        with self.assertRaises(FileNotFoundError):
            verify.verify(self.package, self.root)

    def test_changed_package(self):
        for raw, reason in [(self.raw[:-2], "size"), (b"X" + self.raw[1:], "SHA-256")]:
            self.path.write_bytes(raw)
            with self.assertRaisesRegex(ValueError, reason):
                verify.verify(self.package, self.root)

    def test_crc_even_with_matching_archive_hash(self):
        damaged = self.raw.replace(self.payload, b"more audio")
        self.path.write_bytes(damaged)
        self.package.update(record("test.zip", damaged))
        with self.assertRaisesRegex(ValueError, "CRC"):
            verify.verify(self.package, self.root)

    def test_changed_inner_hash(self):
        self.path.write_bytes(self.raw)
        self.package["payloads"][0]["sha256"] = "0" * 64
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            verify.verify(self.package, self.root)

    def test_dmg(self):
        for marker in (b"koly", b"bad!"):
            raw = b"data" + marker + bytes(508)
            package = dict(**record("test.dmg", raw), path="private/test.dmg", payloads=[])
            (self.root / package["path"]).write_bytes(raw)
            if marker == b"koly":
                verify.verify(package, self.root)
            else:
                with self.assertRaisesRegex(ValueError, "DMG"):
                    verify.verify(package, self.root)

    def test_model_groups(self):
        packages = json.loads((verify.ROOT / "catalog.json").read_text(encoding="utf-8"))["packages"]
        self.assertEqual(len({p["path"] for p in packages}), 27)
        for name, count in (("monotribe", 3), ("sample2", 2), ("sample-okgo", 2),
                            ("fm", 3), ("fm2", 2), ("all", 27)):
            self.assertEqual(len(verify.select(packages, name)), count)


if __name__ == "__main__":
    unittest.main()
