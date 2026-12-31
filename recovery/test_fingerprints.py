"""Public comparisons only. No vendor payload or network required."""

from contextlib import redirect_stdout, redirect_stderr
from io import StringIO
import json
import unittest

from . import fingerprints as fp


class FingerprintTests(unittest.TestCase):
    def setUp(self):
        self.catalog = fp._catalog()
        self.register = json.loads((fp.ROOT / "fingerprints.json").read_text(encoding="utf-8"))
        self.entry = next(row for row in self.register["reviews"] if row["model"] == "beats")
        self.ref = self.entry["observations"][0]

    def test_report_keeps_absent_hashes_unknown(self):
        rows = fp.report(self.catalog, self.register)
        self.assertTrue(any(r["published"] == "published_match" and r["model"] == "beats"
                            for r in rows))
        self.entry["observations"].clear()
        rows = fp.report(self.catalog, self.register)
        self.assertEqual(next(r for r in rows if r["model"] == "beats")["published"], "unresolved")

    def test_nubass_member_and_bass_component_are_different_scopes(self):
        rows = fp.report(self.catalog, self.register)
        self.assertEqual({r["model"] for r in rows if r["published"] == "published_match"},
                         {"nubass", "beats"})
        self.assertEqual(next(r["published"] for r in rows if r["model"] == "bass"), "unresolved")
        nu = next(r for r in self.register["reviews"] if r["model"] == "nubass")
        nu["observations"][0]["file"] = nu["member"].split("/")[-1]
        with self.assertRaises(ValueError):
            fp.report(self.catalog, self.register)

    def test_conflict_does_not_erase_other_source(self):
        self.entry["observations"].append(dict(self.ref, source="https://example.net/other",
                                              sha256="1"*64))
        rows = fp.report(self.catalog, self.register)
        result = next(r for r in rows if r["model"] == "beats")
        self.assertEqual((result["published"], len(result["references"])), ("review_conflict", 2))

    def test_malformed_or_misplaced_observations(self):
        for changes in (dict(layer="package"), dict(file="other.wav"),
                        dict(sha256="123"), dict(reviewed="2100-11-01"),
                        dict(source="file:///download"), dict(source=self.entry["support"])):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                self.entry["observations"] = [dict(self.ref, **changes)]
                fp.report(self.catalog, self.register)
        self.entry["observations"] = [self.ref, self.ref]
        with self.assertRaisesRegex(ValueError, "separate"):
            fp.report(self.catalog, self.register)

    def test_exact_member_for_each_catalog_entry(self):
        for p in self.catalog:
            for layer, files in (("package", [p]), ("payload", p["payloads"])):
                for f in files:
                    self.assertEqual(fp.compare(self.catalog, p["model"], p["version"], layer,
                                                f["name"], f["sha256"].upper()), "matches_catalog")

    def test_fm_member_confusion_and_unknown_version(self):
        fm = fp._package(self.catalog, "fm", "1.07")
        a, b = fm["payloads"]
        for other in (fm, b):
            self.assertEqual(fp.compare(self.catalog, "fm", "1.07", "payload", a["name"],
                                        other["sha256"]), "other_artifact")
        for wrong in (("fm2","1.07","payload",a["name"]), ("fm","1.07","payload",a["name"].upper()),
                      ("fm","1.07","image",a["name"]), ("fm","1.07","package",a["name"])):
            with self.assertRaises(ValueError):
                fp.compare(self.catalog, *wrong, a["sha256"])

    def test_cli_exit_codes(self):
        args = ["compare", "beats", "1.04", "payload", self.ref["file"]]
        for digest, status in ((self.ref["sha256"], 0), ("f"*64, 1), ("bad", 2)):
            with redirect_stdout(StringIO()), redirect_stderr(StringIO()):
                self.assertEqual(fp.main(args+[digest]), status)
