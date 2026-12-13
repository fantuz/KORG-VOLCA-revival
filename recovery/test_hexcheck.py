"""Read-only coverage audits of synthetic service files."""

from contextlib import redirect_stdout, redirect_stderr
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import evidence, hexcheck
from .test_snapshots import fixture


END = b":00000001FF\n"


def line(kind, start=0, payload=b""):
    record = bytes([len(payload), start >> 8, start & 255, kind]) + payload
    return b":" + (record + bytes([-sum(record) % 256])).hex().encode() + b"\n"


def synthetic(data, skip=None):
    lines = []
    for start in range(0, len(data), 128):
        if start % 65536 == 0:
            lines.append(line(4, payload=bytes([0, start >> 16])))
        if start != skip:
            lines.append(line(0, start % 65536, data[start:start+128]))
    return b"".join(lines) + END


class HexChecks(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def baseline(self, model):
        root = self.root / model
        for stage, (info, parts) in zip(("first", "second"), fixture(model)):
            folder = root / stage
            folder.mkdir(parents=True)
            (folder / "identity.json").write_bytes(evidence.encode(info))
            (folder / "coverage.json").write_bytes(evidence.encode(
                dict(main=["read"]*4, panel=["read"]*64)))
            for part, data in parts.items():
                (folder / (part + ".bin")).write_bytes(data)
        return dict(baseline=root, trusted=evidence.pin(root)), parts

    def test_match_all_blocks_both_models(self):
        for model in ("bass", "keys"):
            trusted, parts = self.baseline(model)
            for part, data in parts.items():
                raw = synthetic(data).upper().replace(b"\n", b"\r\n")
                result = hexcheck.audit(model, part, raw, **trusted)
                self.assertEqual(result["baseline_comparison"], "matched")
                self.assertEqual(result["missing_bytes"], 0)
                self.assertEqual(result["first_gaps"], [])
                self.assertEqual(result["source_identity"], "unverified")
                self.assertEqual(result["physical_restore"], "unverified")

    def test_sparse_readback_keeps_changed_regions_separate(self):
        for model, ids in (("bass", (2, 0)), ("keys", (4, 2))):
            trusted, parts = self.baseline(model)
            for part, expected in (("main", ids), ("panel", (0, 63))):
                data = bytearray(parts[part])
                data[-1] ^= 1
                result = hexcheck.audit(model, part, synthetic(data, skip=0), **trusted)
                self.assertEqual(result["baseline_comparison"], "different")
                self.assertEqual(result["incomplete_blocks"], [expected[0]])
                self.assertEqual(result["changed_blocks"], [expected[1]])
                self.assertEqual(result["first_gaps"], [[0, 128]])

    def test_missing_zero_bytes_are_never_filled(self):
        trusted, parts = self.baseline("bass")
        panel = parts["panel"]
        hole = panel.index(0)
        first = hole//128*128
        raw = synthetic(panel, skip=first)[:-len(END)]
        for i in range(first, first+128):
            if i != hole:
                raw += line(0, i, panel[i:i+1])
        result = hexcheck.audit("bass", "panel", raw+END, **trusted)
        self.assertEqual(result["first_gaps"], [[hole, 1]])
        self.assertEqual(result["changed_blocks"], [])
        self.assertEqual(result["baseline_comparison"], "incomplete")

    def test_linear_base_and_bounded_gap_report(self):
        raw = line(4, payload=b"\0\x03") + line(0, 65535, b"x")
        raw += line(4, payload=b"\0\0")
        raw += b"".join(line(0, i, b"y") for i in range(20, -1, -2))
        raw += line(5, payload=b"\0\0\0\0") + END
        result = hexcheck.audit("keys", "main", raw)
        self.assertEqual(result["missing_bytes"], 262144-12)
        self.assertEqual(result["gap_count"], 11)
        self.assertEqual(result["first_gaps"], [[i, 1] for i in range(1, 16, 2)])
        self.assertTrue(result["entry_metadata"])
        with self.assertRaises(ValueError):
            hexcheck.audit("bass", "main", raw)

    def test_refuse_malformed_ambiguous_or_outside_records(self):
        data = line(0, 0, b"x")
        entry = line(5, payload=b"\0"*4)
        for bad in [b"", END, data, data+END+data, data+END+END, data+data+END,
                    data+entry+entry+END, b":0200000000FF\n"+END, b":0100000000FFZ\n"+END,
                    data+b":00000001FE\n", data+line(1, 1), data+line(4, 1, b"\0\0")+END,
                    line(0, 8191, b"xx")+END, line(2, payload=b"\0\0")+data+END,
                    line(0, payload=b"")+data+END, data+b"comment\n"+END]:
            with self.subTest(raw=bad), self.assertRaises(ValueError):
                hexcheck.audit("bass", "panel", bad)
        with self.assertRaises(ValueError):
            hexcheck.audit("keys", "main", line(0, 65535, b"xx")+END)
        with self.assertRaises(ValueError):
            hexcheck.audit("keys", "main", b"x"*(hexcheck.LIMIT+1))

    def test_recheck_protected_baseline_and_model(self):
        trusted, parts = self.baseline("bass")
        raw = synthetic(parts["panel"])
        with self.assertRaisesRegex(ValueError, "model"):
            hexcheck.audit("keys", "panel", raw, **trusted)
        with self.assertRaisesRegex(ValueError, "together"):
            hexcheck.audit("bass", "panel", raw, baseline=trusted["baseline"])
        with self.assertRaisesRegex(ValueError, "protected"):
            hexcheck.audit("bass", "panel", raw, **dict(trusted, trusted="0"*64))

    def test_cli_exit_codes_and_no_output_files(self):
        path = self.root / "panel.hex"
        args = ["audit", "keys", "panel", str(path)]
        data = fixture("keys")[0][1]["panel"]
        for raw, expected in [(synthetic(data), 0), (synthetic(data, 256), 1),
                              (synthetic(data[:4096]*2), 1), (synthetic(bytes(8192)), 1),
                              (END, 2)]:
            path.write_bytes(raw)
            with redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()):
                self.assertEqual(hexcheck.main(args), expected)
            if expected != 2:
                self.assertEqual(json.loads(out.getvalue())["baseline_comparison"], "not_requested")
            self.assertEqual(path.read_bytes(), raw)
            self.assertEqual(list(self.root.iterdir()), [path])
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(hexcheck.main(["demo"]), 0)
        self.assertEqual(out.getvalue().count("first gap [2, 1]"), 4)
        self.assertIn("1 agreed, 2 conflicts, 8189 binary only", out.getvalue())

    def test_binary_includes_unknowns_and_conflicts_in_the_same_incomplete_block(self):
        data = bytearray(fixture("keys")[0][1]["main"])
        start = 0x30000
        # Identical byte sum despite a transposition and an omitted zero.
        data[start:start+4] = b"AB\x00C"
        raw = synthetic(data, skip=start)[:-len(END)]
        raw += line(0, 0, b"BA")+line(0, 3, data[start+3:start+128])+END
        out = hexcheck.audit("keys", "main", raw, binary=data)
        pair = out["binary_comparison"]
        self.assertEqual(pair["agreed_bytes"], 262144-3)
        self.assertEqual(pair["first_conflict_offsets"], [start, start+1])
        self.assertEqual(pair["conflict_bytes"], 2)
        self.assertEqual(pair["binary_only_bytes"], 1)
        self.assertEqual(pair["zeros_without_hex"], 1)
        self.assertEqual(out["first_gaps"], [[start+2, 1]])

    def test_binary_gaps_remain_unknown_for_every_fill_value(self):
        raw = line(0, 0, b"x")+END
        binary = b"x"+bytes([0, 255, 7])+bytes(8192-4)
        pair = hexcheck.audit("keys", "panel", raw, binary=binary)["binary_comparison"]
        self.assertEqual(pair["first_conflict_offsets"], [])
        self.assertEqual(pair["binary_only_bytes"], 8191)
        self.assertEqual(pair["ff_without_hex"], 1)
        self.assertEqual(pair["zeros_without_hex"], 8189)
        for bad in [binary[:-1], binary+b"x"]:
            with self.assertRaisesRegex(ValueError, "exactly"):
                hexcheck.audit("keys", "panel", raw, binary=bad)

    def test_binary_cli_exit_codes_and_bounded_conflicts(self):
        source = self.root / "main.hex"
        binary = self.root / "main.bin"
        data = fixture("bass")[0][1]["main"]
        source.write_bytes(synthetic(data))
        args = ["audit", "bass", "main", str(source), "--binary", str(binary)]
        for candidate, expected in ((data, 0), (data.translate(bytes(reversed(range(256)))), 1),
                                    (data[:-1], 2)):
            binary.write_bytes(candidate)
            with redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()):
                self.assertEqual(hexcheck.main(args), expected)
            if expected == 1:
                pair = json.loads(out.getvalue())["binary_comparison"]
                self.assertEqual(pair["conflict_bytes"], len(data))
                self.assertEqual(pair["first_conflict_offsets"], list(range(8)))
            self.assertEqual(binary.read_bytes(), candidate)
        self.assertEqual(source.read_bytes(), synthetic(data))
