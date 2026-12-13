"""Synthetic service exports only. No device access or manufacturer files."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import blocks, corroborate, evidence, snapshots, sources
from .test_hexcheck import END, line, synthetic
from .test_snapshots import fixture


class EvidenceTests(unittest.TestCase):
    def test_demo(self):
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(evidence.main(["demo"]), 0)
        self.assertEqual(out.getvalue().count("detected all 68"), 2)
        self.assertEqual(out.getvalue().count("256 bytes, first cache"), 2)
        self.assertEqual(out.getvalue().count("digest mismatch for block IDs"), 4)
        self.assertEqual(out.getvalue().count("review repeated"), 4)

    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def prepare(self, model="bass", panel=True, *, third="after"):
        root = self.root / model
        for stage, (info, parts) in zip(("first", "second", third), fixture(model, panel)):
            folder = root / stage
            folder.mkdir(parents=True)
            (folder / "identity.json").write_text(json.dumps(info), encoding="utf-8")
            coverage = {"main": ["read"] * 4, "panel": ["read"] * 64}
            (folder / "coverage.json").write_text(json.dumps(coverage), encoding="utf-8")
            for name, data in parts.items():
                (folder / (name + ".bin")).write_bytes(data)
        return root

    def sourced(self, model="bass", *, third="after"):
        root = self.prepare(model, third=third)
        for stage in ("first", "second", third):
            folder = root / stage
            rec = dict(format=sources.FORMAT, identity=json.loads((folder / "identity.json").read_bytes()))
            for name in ("main", "panel"):
                data = (folder / (name+".bin")).read_bytes()
                rec[name] = dict(session=name+"-"+stage, binary_sha256=snapshots.digest(data),
                                 ranges=[[1, len(data)-1, "device"], [0, 1, "device"]])
            (folder / sources.FILENAME).write_bytes(evidence.encode(rec))
        return root

    def mapped(self, model="bass", *, repeated=False, third="after", transform=None):
        root = self.sourced(model, third=third)
        # Independent transcription from the two device references. Present
        # the rows backwards to catch reliance on the order of the report.
        if model == "bass":
            main = [(2, 0, 16384), (3, 16384, 16384), (1, 32768, 32768), (0, 65536, 65536)]
        else:
            main = [(4, 0, 32768), (5, 32768, 32768), (3, 65536, 65536), (2, 131072, 131072)]
        panel = [(n, 128*n, 128) for n in range(64)]
        for stage in ("first", "second", third):
            folder = root / stage
            path = folder / sources.FILENAME
            doc = json.loads(path.read_bytes())
            doc["format"] = sources.BLOCK_FORMAT
            for part, view, rows in [("main", "user-boot-bytes", main), ("panel", "program-bytes", panel)]:
                data = (folder / (part + ".bin")).read_bytes()
                if repeated:
                    # Simulate a repeat at acquisition, before all provider hashes.
                    width = rows[0][2]
                    data = data[:-width] + data[:width]
                    if transform:
                        data = transform(stage, part, data, width)
                    (folder / (part + ".bin")).write_bytes(data)
                    doc[part]["binary_sha256"] = snapshots.digest(data)
                doc[part]["address_view"] = view
                doc[part]["blocks"] = [
                    dict(block_id=n, offset=i, bytes=size, sha256=snapshots.digest(data[i:i+size]))
                    for n, i, size in reversed(rows)]
            path.write_bytes(evidence.encode(doc))
        return root

    def corroborated(self, model="bass", transform=None):
        root = self.mapped(model, repeated=True, third="witness", transform=transform)
        digest = evidence.pin(root, require_blocks=True)
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(corroborate.main(["template", str(root), "--sha256", digest]), 0)
        form = json.loads(out.getvalue())
        form["pre_intervention"] = True
        form["witness_sources_sha256"] = snapshots.digest((root / "witness" / sources.FILENAME).read_bytes())
        for name in ("main", "panel"):
            form[name]["independent"] = "ref:method-" + name
            for group in form[name]["groups"]:
                group["expected"] = "ref:map-" + name
        return root, digest, form

    def review(self, root, form):
        raw = evidence.encode(form)
        (root / "witness" / "review.json").write_bytes(raw)
        return snapshots.digest(raw)

    def test_corroboration_read_only_and_limited(self):
        for model in ("bass", "keys"):
            root, digest, form = self.corroborated(model)
            report_digest = self.review(root, form)
            saved = {p: p.read_bytes() for p in root.rglob("*") if p.is_file()}
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(corroborate.main(["check", str(root), "--sha256", digest,
                                                   "--report-sha256", report_digest]), 0)
            self.assertNotIn("ref:", out.getvalue())
            self.assertNotIn("fixture", out.getvalue())
            result = json.loads(out.getvalue())
            self.assertEqual(result["status"], "manual_review")
            self.assertEqual(result["groups"], dict(main=1, panel=1))
            self.assertEqual(result["physical_restore"], "unverified")
            self.assertEqual(result["whole_instrument"], "unverified")
            self.assertEqual(saved, {p: p.read_bytes() for p in root.rglob("*") if p.is_file()})

    def test_corroboration_needs_specific_explanations(self):
        root, digest, form = self.corroborated()
        form["panel"]["independent"] = None
        form["main"]["groups"][0]["expected"] = None
        report = corroborate.check(root, digest, self.review(root, form))
        self.assertEqual(report["status"], "gaps")
        self.assertCountEqual(report["gaps"], ["panel.independent", "main.expected_at_0"])
        form["main"]["groups"][0]["expected"] = False
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(corroborate.main(["check", str(root), "--sha256", digest,
                                               "--report-sha256", self.review(root, form)]), 1)
        self.assertEqual(json.loads(out.getvalue())["status"], "conflicts")

    def test_corroboration_catches_disagreement_elsewhere(self):
        def change(stage, part, data, width):
            i = 2*width + 3
            return data[:i] + bytes([data[i] ^ 1]) + data[i+1:] if stage == "witness" else data
        root, digest, form = self.corroborated(transform=change)
        report = corroborate.check(root, digest, self.review(root, form))
        self.assertEqual(report["status"], "conflicts")
        self.assertCountEqual(report["conflicts"], ["main.bytes", "panel.bytes"])
        for name, number in (("main", 1), ("panel", 2)):
            self.assertEqual(report["differences"][name]["changed_ranges"][0]["block_id"], number)

    def test_corroboration_equal_surroundings_are_ambiguous(self):
        def duplicate(stage, part, data, width):
            return data[:2*width-64] + data[4*width-64:5*width+64] + data[3*width+64:]
        root, digest, form = self.corroborated("keys", duplicate)
        report = corroborate.check(root, digest, self.review(root, form))
        self.assertEqual(report["status"], "gaps")
        self.assertEqual(report["ambiguous_offsets"], dict(main=[65536, 131072], panel=[256, 512]))

    def test_corroboration_rejects_substitution_and_malformed_reports(self):
        root, digest, form = self.corroborated()
        with redirect_stderr(StringIO()):
            self.review(root, form)
            self.assertEqual(corroborate.main(["check", str(root), "--sha256", digest,
                                               "--report-sha256", "0"*64]), 2)
        group = form["main"]["groups"][0]
        for record, key, value in [(form, "baseline_sha256", "0"*64),
                                   (form, "witness_sources_sha256", "0"*64),
                                   (form, "pre_intervention", 1), (group, "expected", True),
                                   (group, "offsets", [False, 114688]), (form["main"], "groups", [])]:
            original, record[key] = record[key], value
            with self.subTest(key=key), self.assertRaises(ValueError):
                corroborate.check(root, digest, self.review(root, form))
            record[key] = original

    def test_corroboration_rejects_reused_sessions(self):
        root, digest, form = self.corroborated()
        path = root / "witness" / sources.FILENAME
        doc = json.loads(path.read_bytes())
        doc["main"]["session"] = "main-first"
        path.write_bytes(evidence.encode(doc))
        form["witness_sources_sha256"] = snapshots.digest(path.read_bytes())
        with self.assertRaisesRegex(ValueError, "Reused main service session"):
            corroborate.check(root, digest, self.review(root, form))

    def test_corroboration_rejects_later_readback(self):
        root, digest, form = self.corroborated()
        after = root / "after"
        after.mkdir()
        for path in (root / "witness").iterdir():
            (after / path.name).write_bytes(path.read_bytes())
        with self.assertRaisesRegex(ValueError, "after capture"):
            corroborate.check(root, digest, self.review(root, form))
        doc = json.loads((after / sources.FILENAME).read_bytes())
        doc["identity"]["capture"] = "d"
        (after / "identity.json").write_bytes(evidence.encode(doc["identity"]))
        (after / sources.FILENAME).write_bytes(evidence.encode(doc))
        with self.assertRaisesRegex(ValueError, "Reused main session in after"):
            corroborate.check(root, digest, self.review(root, form))
        for name in ("main", "panel"):
            doc[name]["session"] = name + "-after"
        (after / sources.FILENAME).write_bytes(evidence.encode(doc))
        # Mere copies with fresh aliases show why the paper trail still matters.
        self.assertEqual(corroborate.check(root, digest, self.review(root, form))["status"], "manual_review")

    def test_corroboration_requires_addressed_repeated_baseline(self):
        for root, reason in [(self.sourced(), "version 2"), (self.mapped("keys"), "No aligned")]:
            with self.assertRaisesRegex(ValueError, reason):
                corroborate.check(root, evidence.pin(root), "0"*64)

    def test_repeated_data_even_when_preassembly_records_match(self):
        for model, width, first, last in (("bass", 16384, 2, 0), ("keys", 32768, 4, 2)):
            root = self.mapped(model, repeated=True)
            digest = evidence.pin(root, require_blocks=True)
            saved = {p: p.read_bytes() for p in root.rglob("*") if p.is_file()}
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(evidence.main(["repeats", str(root), "--sha256", digest]), 1)
            report = json.loads(out.getvalue())
            self.assertEqual(report["status"], "review_repeats")
            self.assertEqual(report["physical_restore"], "unverified")
            repeats = report["baseline_repeats"]
            self.assertEqual(repeats["main"], dict(window_bytes=width, windows=8,
                             groups=[[dict(block_id=first, offset=0), dict(block_id=last, offset=7*width)]]))
            self.assertEqual(repeats["panel"], dict(window_bytes=128, windows=64,
                             groups=[[dict(block_id=0, offset=0), dict(block_id=63, offset=8064)]]))
            after = evidence.verify(root, digest, require_blocks=True)
            self.assertEqual(after["ordinary_flash"], "matched")
            self.assertEqual(after["readback_repeats"], repeats)
            self.assertEqual(saved, {p: p.read_bytes() for p in root.rglob("*") if p.is_file()})

    def test_every_single_aligned_repeat_pair(self):
        count = 0
        for model, width, ids in (("bass", 16384, [2, 3, 1, 1, 0, 0, 0, 0]),
                                  ("keys", 32768, [4, 5, 3, 3, 2, 2, 2, 2])):
            parts = fixture(model)[0][1]
            for part, size, numbers in (("main", width, ids), ("panel", 128, range(64))):
                data = parts[part]
                for i, a in enumerate(numbers):
                    for j in range(i+1, len(numbers)):
                        clone = data[:j*size] + data[i*size:(i+1)*size] + data[(j+1)*size:]
                        found = blocks.repeats(model, part, clone)
                        self.assertEqual(found["groups"], [[dict(block_id=a, offset=i*size),
                                                            dict(block_id=numbers[j], offset=j*size)]])
                        count += 1
        self.assertEqual(count, 4088)

    def test_exact_repeats_grouped_once_within_and_between_blocks(self):
        data = bytearray(fixture()[0][1]["main"])
        size = 16384
        for i, j in ((0, 1), (4, 5), (4, 7), (4, 6)):
            data[j*size:(j+1)*size] = data[i*size:(i+1)*size]
        data[7*size-1] ^= 1  # Window 6 differs from the others by one bit.
        groups = blocks.repeats("bass", "main", data)["groups"]
        self.assertEqual([[item["offset"]//size for item in group] for group in groups],
                         [[0, 1], [4, 5, 7]])
        for bad in (data[:-1], data + b"x"):
            with self.assertRaisesRegex(ValueError, "exactly"):
                blocks.repeats("bass", "main", bad)

    def test_repeat_review_uses_protected_baseline_only(self):
        root = self.prepare()
        digest = evidence.pin(root)
        panel = root / "after/panel.bin"
        data = panel.read_bytes()
        panel.write_bytes(data[:-128] + data[:128])
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(evidence.main(["repeats", str(root), "--sha256", digest]), 0)
        self.assertEqual(json.loads(out.getvalue())["status"], "no_aligned_repeats")
        result = evidence.verify(root, digest)
        self.assertEqual(result["ordinary_flash"], "different")
        self.assertEqual(len(result["readback_repeats"]["panel"]["groups"]), 1)
        with self.assertRaisesRegex(ValueError, "protected"):
            evidence.repeats(root, "0"*64)
        for stage in ("first", "second"):
            (root / stage / "panel.bin").write_bytes(panel.read_bytes())
        with self.assertRaisesRegex(ValueError, "pinned manifest"):
            evidence.repeats(root, digest)

    def test_addressed_reads_and_cli_pin(self):
        for model in ("bass", "keys"):
            root = self.mapped(model)
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(evidence.main(["pin", str(root), "--require-blocks"]), 0)
            digest = out.getvalue().split()[-1]
            originals = evidence.pinned(root, digest)["read_sources"]
            for record in [*originals.values(), evidence.verify(root, digest)["read_sources"]]:
                self.assertEqual(record["addressed_blocks"], {"main": 4, "panel": 64})
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(evidence.main(["verify", str(root), "--sha256", digest,
                                                "--require-blocks"]), 0)
            self.assertEqual(json.loads(out.getvalue())["physical_restore"], "unverified")
            # Even semantically harmless reordering changes the protected record.
            path = root / "second" / sources.FILENAME
            doc = json.loads(path.read_bytes())
            doc["panel"]["blocks"].reverse()
            path.write_bytes(evidence.encode(doc))
            with self.assertRaisesRegex(ValueError, "pinned manifest"):
                evidence.verify(root, digest)

    def test_swapped_blocks_in_both_exports_with_matching_whole_file_digests(self):
        for model, size, ids in (("bass", 16384, "2, 3"), ("keys", 32768, "4, 5")):
            root = self.mapped(model)
            for part, width, numbers in [("main", size, ids), ("panel", 128, "0, 1")]:
                for stage in ("first", "second"):
                    folder = root / stage
                    path = folder / (part + ".bin")
                    raw = path.read_bytes()
                    swapped = raw[width:2*width] + raw[:width] + raw[2*width:]
                    path.write_bytes(swapped)
                    rec = folder / sources.FILENAME
                    doc = json.loads(rec.read_bytes())
                    doc[part]["binary_sha256"] = snapshots.digest(swapped)
                    rec.write_bytes(evidence.encode(doc))
                reads = [snapshots.read_folder(root / s) for s in ("first", "second")]
                self.assertEqual(snapshots.compare(*reads)["repeat"], "identical")
                with self.assertRaisesRegex(ValueError, part + " digest mismatch for block IDs " + numbers):
                    evidence.pin(root)
                self.assertFalse((root / "baseline.json").exists())
                for stage in ("first", "second"):
                    folder = root / stage
                    (folder / (part + ".bin")).write_bytes(raw)
                    rec = folder / sources.FILENAME
                    doc = json.loads(rec.read_bytes())
                    doc[part]["binary_sha256"] = snapshots.digest(raw)
                    rec.write_bytes(evidence.encode(doc))

    def test_unknown_addresses_duplicate_ids_and_ambiguous_values(self):
        root = self.mapped("keys")
        digest = evidence.pin(root)
        path = root / "after" / sources.FILENAME
        raw = path.read_bytes()
        for patch, reason in [({"offset": 0x3F800000}, "offset"), ({"offset": 0}, "offset"),
                              ({"block_id": 4}, "repeated"), ({"block_id": 0}, "Unexpected"),
                              ({"bytes": 8192}, "length"), ({"bytes": 32768.0}, "fields"),
                              ({"block_id": True}, "fields"), ({"offset": False}, "fields"),
                              ({"sha256": "0"*64}, "digest mismatch"), ({"extra": 0}, "fields")]:
            doc = json.loads(raw)
            doc["main"]["blocks"][-2].update(patch)  # Keys block 5, expected offset 32768
            path.write_bytes(evidence.encode(doc))
            with self.subTest(patch=patch), self.assertRaisesRegex(ValueError, reason):
                evidence.verify(root, digest)
        doc = json.loads(raw)
        doc["main"]["address_view"] = "single-boot"
        path.write_bytes(evidence.encode(doc))
        with self.assertRaisesRegex(ValueError, "address view"):
            evidence.verify(root, digest)

    def test_incomplete_panel_and_changed_readback(self):
        root = self.mapped()
        digest = evidence.pin(root)
        path = root / "after" / sources.FILENAME
        doc = json.loads(path.read_bytes())
        path.write_bytes(evidence.encode(dict(doc, panel=dict(doc["panel"], blocks=doc["panel"]["blocks"][1:]))))
        with self.assertRaisesRegex(ValueError, "64 after/panel"):
            evidence.verify(root, digest)
        panel = root / "after" / "panel.bin"
        damaged = bytearray(panel.read_bytes())
        damaged[-1] ^= 1
        panel.write_bytes(damaged)
        doc["panel"]["binary_sha256"] = snapshots.digest(damaged)
        path.write_bytes(evidence.encode(doc))
        with self.assertRaisesRegex(ValueError, "block IDs 63"):
            evidence.verify(root, digest)
        doc["panel"]["blocks"][0]["sha256"] = snapshots.digest(damaged[-128:])
        path.write_bytes(evidence.encode(doc))
        # The service record agrees with its own export but the original differs.
        result = evidence.verify(root, digest)
        self.assertEqual(result["ordinary_flash"], "different")
        self.assertEqual(result["differences"]["panel"]["changed_ranges"][0]["block_id"], 63)

    def test_no_downgrade_between_passes_or_readback(self):
        root = self.mapped()
        path = root / "second" / sources.FILENAME
        second = path.read_bytes()
        for stage in ("second", "after"):
            path = root / stage / sources.FILENAME
            doc = json.loads(path.read_bytes())
            doc["format"] = sources.FORMAT
            for part in ("main", "panel"):
                del doc[part]["address_view"], doc[part]["blocks"]
            path.write_bytes(evidence.encode(doc))
        with self.assertRaisesRegex(ValueError, "same source record format"):
            evidence.pin(root)
        (root / "second" / sources.FILENAME).write_bytes(second)
        digest = evidence.pin(root)
        with self.assertRaisesRegex(ValueError, "same source record format"):
            evidence.verify(root, digest)
        legacy = self.sourced("keys")
        with self.assertRaisesRegex(ValueError, "block digests"):
            evidence.pin(legacy, require_blocks=True)
        with self.assertRaisesRegex(ValueError, "block digests"):
            evidence.verify(legacy, evidence.pin(legacy), require_blocks=True)

    def test_addressed_main_only_snapshot_stays_partial(self):
        root = self.mapped()
        for stage in ("first", "second"):
            path = root / stage / sources.FILENAME
            doc = json.loads(path.read_bytes())
            del doc["panel"]
            path.write_bytes(evidence.encode(doc))
            (root / stage / "panel.bin").unlink()
        result = snapshots.audit([root / "first", root / "second"], require_blocks=True)
        self.assertEqual(result["panel"], "missing")
        self.assertEqual(result["read_sources"]["a"]["addressed_blocks"], {"main": 4})
        with self.assertRaisesRegex(ValueError, "panel"):
            evidence.pin(root, require_blocks=True)

    def test_pinned_source_declarations_and_independent_readback(self):
        for model in ("bass", "keys"):
            root = self.sourced(model)
            digest = evidence.pin(root, require_sources=True)
            record = evidence.pinned(root, digest)["read_sources"]
            self.assertEqual(record["b"]["sessions"]["main"], "main-second")
            after = evidence.verify(root, digest, require_sources=True)
            self.assertEqual(after["read_sources"]["sessions"]["panel"], "panel-after")
            self.assertEqual(after["physical_restore"], "unverified")
            path = root / "second" / sources.FILENAME
            path.write_bytes(path.read_bytes()+b" ")
            with self.assertRaisesRegex(ValueError, "pinned manifest"):
                evidence.verify(root, digest)

    def test_matching_complete_binaries_and_hex_with_partial_cache(self):
        for model in ("bass", "keys"):
            root = self.sourced(model)
            for stage in ("first", "second"):
                for name in ("main", "panel"):
                    file = root / stage / (name+".bin")
                    file.with_suffix(".hex").write_bytes(synthetic(file.read_bytes()))
            path = root / "second" / sources.FILENAME
            original = json.loads(path.read_bytes())
            for name in ("main", "panel"):
                origin = "cache" if name == "main" else "restricted"
                size = (root / "second" / (name+".bin")).stat().st_size
                ranges = [[0, 127, "device"], [127, 2, origin], [129, size-129, "device"]]
                item = dict(original[name], ranges=ranges)
                path.write_bytes(evidence.encode(dict(original, **{name: item})))
                with self.subTest(model=model, part=name), self.assertRaisesRegex(
                        ValueError, f"second/{name} .*2 bytes, first {origin} at 0x7f"):
                    evidence.pin(root)
                self.assertFalse((root / "baseline.json").exists())

    def test_reused_session_even_under_a_new_capture_id(self):
        root = self.sourced()
        second = root / "second" / sources.FILENAME
        original = second.read_bytes()
        second.write_bytes(original.replace(b"panel-second", b"panel-first"))
        with self.assertRaisesRegex(ValueError, "Reused panel"):
            evidence.pin(root)
        second.write_bytes(original)
        digest = evidence.pin(root)
        after = root / "after" / sources.FILENAME
        after.write_bytes(after.read_bytes().replace(b"main-after", b"main-first"))
        with self.assertRaisesRegex(ValueError, "Reused main"):
            evidence.verify(root, digest)

    def test_reject_invalid_source_ranges_and_unaccounted_tail(self):
        for bad in (True, None, [-1, 1, "device"], [1, 0, "device"], [0, 100, "device"],
                    [0, 3.5, "device"], [False, 4, "device"], [0, 4, "read"],
                    [0, 4, []], [0, 4, "device", "extra"]):
            with self.subTest(row=bad), self.assertRaisesRegex(ValueError, "Invalid"):
                sources.check_ranges([bad], 4, "test")
        with self.assertRaisesRegex(ValueError, "Overlapping"):
            sources.check_ranges([[1, 2, "cache"], [0, 4, "device"]], 4, "test")
        with self.assertRaisesRegex(ValueError, "2 bytes, first missing at 0x1"):
            sources.check_ranges([[0, 1, "device"], [2, 1, "device"]], 4, "test")
        with self.assertRaisesRegex(ValueError, "1 byte, first missing at 0x3"):
            sources.check_ranges([[0, 3, "device"]], 4, "test")
        for origin in ("cache", "fill", "excluded", "restricted", "unknown"):
            with self.subTest(origin=origin), self.assertRaisesRegex(ValueError, "2 bytes, first "+origin):
                sources.check_ranges([[2, 2, "device"], [0, 2, origin]], 4, "test")

    def test_origin_document_bound_to_capture_and_binary(self):
        root = self.sourced("keys")
        digest = evidence.pin(root)
        after = root / "after" / sources.FILENAME
        original = json.loads(after.read_bytes())
        for doc, error in ((dict(original, identity=dict(original["identity"], unit="B")), "identity"),
                           (dict(original, panel=dict(original["panel"], binary_sha256="0"*64)), "binary"),
                           (dict(original, main=dict(original["main"], session=" ")), "alias"),
                           (dict(original, path="somefile"), "controller list")):
            after.write_bytes(evidence.encode(doc))
            with self.assertRaisesRegex(ValueError, error):
                evidence.verify(root, digest)
        after.unlink()
        with self.assertRaisesRegex(ValueError, "read-sources"):
            evidence.verify(root, digest)

    def test_legacy_optional_sources_and_strict_mode(self):
        root = self.prepare()
        with self.assertRaisesRegex(ValueError, "read-sources"):
            evidence.pin(root, require_sources=True)
        digest = evidence.pin(root)
        self.assertNotIn("read_sources", evidence.pinned(root, digest))
        self.assertIsNone(evidence.verify(root, digest)["read_sources"])
        with self.assertRaisesRegex(ValueError, "Baseline lacks"):
            evidence.verify(root, digest, require_sources=True)
        (root / "after" / sources.FILENAME).write_bytes(b"{}")
        with self.assertRaisesRegex(ValueError, "Baseline lacks"):
            evidence.verify(root, digest)
        (root / "second" / sources.FILENAME).write_bytes(b"{}")
        with self.assertRaisesRegex(ValueError, "first/read-sources"):
            snapshots.audit([root / "first", root / "second"])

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

    def test_reused_binary_despite_distinct_readback_session(self):
        for model, stage, filename in (("bass", "first", "main.bin"), ("keys", "second", "panel.bin")):
            root = self.sourced(model)
            digest = evidence.pin(root)
            readback = root / "after" / filename
            readback.unlink()
            try:
                readback.hardlink_to(root / stage / filename)
            except OSError as error:
                self.skipTest(str(error))
            with self.assertRaisesRegex(ValueError, f"Reused {filename} in readback"):
                evidence.verify(root, digest)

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
        report = json.loads(out.getvalue())
        self.assertIsNone(report["readback_repeats"]["panel"])
        self.assertEqual(report["readback_repeats"]["main"]["groups"], [])
        changes = report["differences"]
        self.assertEqual([r["offset"] for r in changes["main"]["changed_ranges"]],
                         [0, 16384, 65536])
        self.assertFalse(changes["main"]["length_mismatch"])
        self.assertTrue(changes["panel"]["length_mismatch"])
        self.assertEqual(changes["panel"]["changed_ranges"],
                         [{"block_id": 1, "offset": 128, "bytes": 128},
                          {"block_id": 63, "offset": 8064, "bytes": 128}])
