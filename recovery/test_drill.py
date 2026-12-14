"""Exercise only fabricated files in temporary directories."""

from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from . import drill, evidence


class DrillTests(unittest.TestCase):
    def test_both_models_and_exact_block_locations(self):
        expected = {
            "bass": ((2, 3, 1, 0), (16384, 16384, 32768, 65536)),
            "keys": ((4, 5, 3, 2), (32768, 32768, 65536, 131072)),
        }
        found = []
        compare = evidence.compare_capture

        def record(*args, **kwargs):
            result = compare(*args, **kwargs)
            if result["differences"]:
                (part, report), = result["differences"].items()
                row, = report["changed_ranges"]
                found.append((result["identity"]["model"], part, row["block_id"],
                              row["offset"], row["bytes"]))
            return result

        with patch.object(evidence, "compare_capture", record), redirect_stdout(StringIO()) as output:
            drill.main([])
        reports = json.loads(output.getvalue())
        self.assertEqual([r["model"] for r in reports], list(expected))
        locations = []
        for result in reports:
            model = result["model"]
            ids, sizes = expected[model]
            self.assertEqual(result, dict(
                model=model, synthetic=True, sync="unavailable_in_scenario", archive="recovered",
                main_bytes=sum(sizes), panel_bytes=8192, ordinary_bytes=sum(sizes) + 8192,
                faults_tested=68, faults_localized=68, main_faults=4, panel_faults=64,
                wrong_unit_rejected=True, truncation_rejected=True, physical_restore="unverified",
                whole_instrument="unverified"))
            for index, number in enumerate(ids):
                locations.append((model, "main", number, sum(sizes[:index]), sizes[index]))
            locations.extend((model, "panel", i, i * 128, 128) for i in range(64))
        self.assertEqual(found, locations)

    def test_untrusted_or_damaged_mirror_never_used(self):
        with TemporaryDirectory() as temp:
            mirror, candidate = Path(temp) / "mirror", Path(temp) / "candidate"
            trusted = drill._make_mirror("bass", mirror)
            with self.assertRaisesRegex(ValueError, "protected record"):
                drill._recover(mirror, candidate, "0" * 64)
            self.assertFalse(candidate.exists())
            path = mirror / "first" / "panel.bin"
            path.write_bytes(path.read_bytes()[:-1])
            with self.assertRaisesRegex(ValueError, "Expected exactly"):
                drill._recover(mirror, candidate, trusted)
            self.assertFalse(candidate.exists())

    def test_unsupported_model_cannot_be_a_path(self):
        for model in ("records/", "fm", "bass/../keys", None, []):
            with self.assertRaises(ValueError):
                drill.run(model)
