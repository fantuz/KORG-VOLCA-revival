"""Synthetic tests. No vendor or instrument files required."""

import json
from pathlib import Path
from random import Random
from tempfile import TemporaryDirectory
import unittest

from . import snapshots as lab


def fixture(model="bass", panel=True):
    main_id, panel_id, sizes = lab.PROFILES[model]
    info = dict(model=model, unit="fixture", revision="test", main_chip=main_id,
                panel_chip=panel_id)
    rng = Random(10)
    parts = {"main": rng.randbytes(sum(sizes)*1024)}
    if panel:
        parts["panel"] = rng.randbytes(8192)
    return [(dict(info, capture=id_), parts.copy()) for id_ in ("a", "b", "c")]


class Snapshots(unittest.TestCase):
    def test_sizes_and_regions(self):
        for model, kib in (("bass", 128), ("keys", 256)):
            a, b, c = fixture(model)
            report = lab.compare(a, b, c)
            self.assertEqual(report["after"], "identical")
            self.assertEqual(report["whole_instrument"], "unverified")
            self.assertEqual(report["physical_restore"], "unverified")
            self.assertEqual(report["files"]["panel"]["bytes"], 8192)
            main = report["files"]["main"]
            self.assertEqual(main["bytes"], kib*1024)
            self.assertEqual([r["offset"] for r in main["ranges"]],
                             [0, kib*128, kib*256, kib*512])

    def test_partial_coverage(self):
        a, b, c = fixture(panel=False)
        report = lab.compare(a, b)
        self.assertEqual(report["panel"], "missing")
        self.assertEqual(report["after"], "not supplied")
        c[1]["panel"] = bytes(8192)
        with self.assertRaisesRegex(ValueError, "coverage"):
            lab.compare(a, b, c)

    def test_bad_claims(self):
        a, b, c = fixture()
        for field in lab.FIELDS:
            with self.subTest(field=field), self.assertRaises(ValueError):
                change = "a" if field == "capture" else "different"
                lab.compare(a, b, (dict(c[0], **{field: change}), c[1]))
        with self.assertRaises(ValueError):
            lab.compare(a, fixture("keys")[1])
        with self.assertRaisesRegex(ValueError, "required"):
            lab.compare(({}, a[1]), b)

    def test_wrong_length_blank_or_duplicate(self):
        for model in lab.PROFILES:
            a, b, _ = fixture(model)
            for part, raw in a[1].items():
                for bad in (raw[:-1], raw + b"X", raw[:len(raw)//2],
                            bytes(len(raw)), b"\xff"*len(raw), raw[:len(raw)//2]*2):
                    with self.subTest(model=model, part=part), self.assertRaises(ValueError):
                        lab.compare((a[0], dict(a[1], **{part: bad})),
                                    (b[0], dict(b[1], **{part: bad})))

    def test_single_bit_changes_at_every_boundary(self):
        for model in lab.PROFILES:
            a, b, c = fixture(model)
            for name, part in lab.compare(a, b)["files"].items():
                for region in part["ranges"]:
                    for offset in (region["offset"], region["offset"]+region["bytes"]-1):
                        damaged = bytearray(a[1][name])
                        damaged[offset] ^= 1
                        for stage in ("repeat", "after"):
                            match = f"{stage} {name} first mismatch at file offset {offset:#x}$"
                            bad = (c[0], dict(c[1], **{name: bytes(damaged)}))
                            with self.assertRaisesRegex(ValueError, match):
                                lab.compare(a, bad) if stage == "repeat" else lab.compare(a, b, bad)

    def test_folder_handling_and_reused_input(self):
        with TemporaryDirectory() as folder:
            paths = []
            for info, parts in fixture("keys"):
                path = Path(folder) / info["capture"]
                path.mkdir()
                paths.append(path)
                (path / "identity.json").write_text(json.dumps(info), encoding="utf-8")
                for name, data in parts.items():
                    (path / (name + ".bin")).write_bytes(data)
            before = {f: f.read_bytes() for p in paths for f in p.iterdir()}
            self.assertEqual(lab.audit(paths)["after"], "identical")
            with self.assertRaisesRegex(ValueError, "Same main"):
                lab.audit([paths[0], paths[0]])
            self.assertEqual(before, {f: f.read_bytes() for p in paths for f in p.iterdir()})

    def test_updater_hashes_when_available(self):
        from .check_signals import decoded, payload
        from .verify import ROOT
        if not any((ROOT / "private" / m / "current").is_dir() for m in lab.PROFILES):
            self.skipTest("No private stock packages")
        for model in lab.PROFILES:
            if (ROOT / "private" / model / "current").is_dir():
                raw = decoded(model, payload(model))[0]
                # The Keys updater happens to be the length of Bass main flash.
                with self.assertRaisesRegex(ValueError, "updater body"):
                    lab.inspect_part("main", raw, lab.PROFILES["bass"][2])
