"""Generated original FM inventories. No device data or audio."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from . import fm_slots as slots


class FMSlotTests(unittest.TestCase):
    def setUp(self):
        self.before = slots.example()
        self.after = deepcopy(self.before)

    def test_exact_order_and_stable_digest(self):
        self.assertEqual(slots.digest({"z": 0, "a": "clé"}),
                         sha256('{"a":"clé","z":0}'.encode("utf-8")).hexdigest())
        self.assertEqual(slots.compare(self.before, self.after),
                         dict(ok=True, programs=[], sequences=[], links=[], details=[],
                              physical_restore="unverified"))

    def test_swapped_sounds_change_no_notes(self):
        result = slots.compare(self.before, slots.example(case="swapped"))
        self.assertFalse(result["ok"])
        self.assertEqual(result["programs"], [1, 32])
        self.assertEqual(result["sequences"], [])
        self.assertEqual(result["links"], [1, 16])
        self.assertEqual(result["details"], [
            dict(sequence=1, before=1, after=1, voice="different", found_at=[32]),
            dict(sequence=16, before=32, after=32, voice="different", found_at=[1])])

    def test_missing_sound_and_repeated_users(self):
        after = slots.example(case="missing")
        for inventory in (self.before, after):
            inventory["sequences"][1]["program"] = 1
        result = slots.compare(self.before, after)
        self.assertFalse(result["ok"])
        self.assertEqual(result["links"], [1, 2])
        self.assertEqual(result["details"][0]["voice"], "unknown")
        self.assertEqual(result["details"][0]["found_at"], [])
        # Two identical gaps are still missing evidence.
        self.assertFalse(slots.compare(after, after)["ok"])

    def test_unknowns_on_either_side_never_count_as_a_match(self):
        self.before["programs"][-1] = None
        self.before["sequences"][0] = self.after["sequences"][0] = None
        self.after["sequences"][3] = None
        result = slots.compare(self.before, self.after)
        self.assertEqual(result["programs"], [32])
        self.assertEqual(result["sequences"], [1, 4])
        self.assertEqual(result["links"], [1, 4, 16])
        self.assertEqual(result["details"][1]["found_at"], [4])
        self.assertEqual(result["details"][2]["found_at"], [])

    def test_other_bank_retains_all_recorded_numbers(self):
        result = slots.compare(self.before, slots.example(case="other-bank"))
        self.assertEqual(result["programs"], list(range(1, 33)))
        self.assertEqual(result["sequences"], [])
        self.assertEqual(result["links"], list(range(1, 17)))
        self.assertTrue(all(d["found_at"] == [] for d in result["details"]))

    def test_relinked_voices_match_but_references_changed(self):
        result = slots.compare(self.before, slots.example(case="relinked"))
        self.assertFalse(result["ok"])
        self.assertEqual(result["sequences"], [1, 16])
        self.assertEqual(result["links"], [])
        self.assertEqual(result["details"][0],
                         dict(sequence=1, before=1, after=32, voice="same", found_at=[32]))

    def test_preserve_all_candidate_locations_without_editing_the_bank(self):
        for i in (17, 18):
            self.after["programs"][i] = self.before["programs"][0]
        self.after["programs"][0] = None
        saved = deepcopy(self.after)
        result = slots.compare(self.before, self.after)
        self.assertEqual(result["details"][0]["found_at"], [18, 19])
        self.assertEqual(self.after, saved)

    def test_unreferenced_slot_and_phrase_integrity(self):
        self.after["programs"][22] = None
        self.after["sequences"][10]["sha256"] = slots.digest("new phrase")
        result = slots.compare(self.before, self.after)
        self.assertFalse(result["ok"])
        self.assertEqual(result["programs"], [23])
        self.assertEqual(result["sequences"], [11])
        self.assertEqual(result["links"], [])

    def test_schema_unit_and_slot_count(self):
        for field, value in (("format", "revival-fm-slots/2"), ("unit", "fm-b"), ("unit", ""),
                             ("model", "fm2"), ("programs", [None] * 64), ("programs", [None] * 31),
                             ("programs", "x" * 32), ("sequences", [None] * 15), ("file", "abc")):
            with self.subTest(field=field), self.assertRaises(ValueError):
                slots.compare(self.before, {**self.after, field: value})

    def test_no_implicit_index_conversion_or_boolean_programs(self):
        for value in (0, 33, -1, True, 2.0, "1", None):
            self.after["sequences"][0]["program"] = value
            with self.subTest(value=value), self.assertRaises(ValueError):
                slots.compare(self.before, self.after)

    def test_require_exact_fingerprints_and_fields(self):
        for invalid in ("A" * 64, "g" * 64, "b" * 63, "name", {}, False):
            with self.subTest(invalid=invalid):
                after = deepcopy(self.before)
                after["programs"][0] = invalid
                with self.assertRaises(ValueError):
                    slots.compare(after, self.before)
                self.after["sequences"][1]["sha256"] = invalid
                with self.assertRaises(ValueError):
                    slots.compare(self.before, self.after)
        self.after["sequences"][1] = dict(self.before["sequences"][1], name="name")
        with self.assertRaises(ValueError):
            slots.compare(self.before, self.after)

    def test_cli_exact_different_invalid_and_no_overwrite(self):
        def run(*args):
            output = StringIO()
            with redirect_stdout(output), redirect_stderr(StringIO()):
                code = slots.main(list(map(str, args)))
            return code, output.getvalue()

        with TemporaryDirectory() as folder:
            before, other, exact = [Path(folder) / f"{name}.json" for name in ("a", "b", "c")]
            self.assertIn("other-bank", run("demo")[1])
            self.assertEqual(run("example", before)[0], 0)
            self.assertEqual(run("example", exact)[0], 0)
            self.assertEqual(run("example", other, "--case", "swapped")[0], 0)
            self.assertEqual(run("example", before, "--case", "missing")[0], 2)
            self.assertEqual(run("compare", before, exact)[0], 0)
            code, output = run("compare", before, other)
            self.assertEqual(code, 1)
            self.assertEqual(json.loads(output)["links"], [1, 16])
            self.assertNotIn(self.before["programs"][0], output)
            self.assertEqual(run("compare", before, before), (2, ""))
            duplicate = '{"model":"fm",' + before.read_text(encoding="utf-8")[1:]
            other.write_text(duplicate, encoding="utf-8")
            self.assertEqual(run("compare", before, other), (2, ""))
