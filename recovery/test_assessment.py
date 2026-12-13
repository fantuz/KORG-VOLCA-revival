"""Invented records, disposable files and both public chip profiles."""

from contextlib import redirect_stdout, redirect_stderr
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from librarian import catalog
from librarian.example import library
from . import assessment as review, evidence
from .test_snapshots import fixture


class Review(unittest.TestCase):
    def test_browser_cases_match_cli(self):
        page = Path(__file__).with_name("intake.html").read_text(encoding="utf-8")
        raw = page.split('<script type="application/json" id="templates">')[1].split("</script>")[0]
        forms = catalog.loads(raw.encode())
        self.assertEqual(forms, {m: review.template(m, m+"-1") for m in review.MODELS})
        for draft in forms.values():
            self.assertEqual(review.assess(draft)["status"], "gaps")
            for group in ("identity", "acquisition", "configuration", "independence"):
                for field in draft[group]:
                    self.assertIn(field + ":'", page)

    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def prepare(self, model="bass", after=True):
        root = self.root / model
        stages = ["first", "second"] + (["after"] if after else [])
        for stage, (info, parts) in zip(stages, fixture(model)):
            folder = root / stage
            folder.mkdir(parents=True)
            (folder / "identity.json").write_bytes(catalog.dumps(info))
            (folder / "coverage.json").write_bytes(catalog.dumps(
                {"main": ["read"] * 4, "panel": ["read"] * 64}))
            for name, data in parts.items():
                (folder / (name + ".bin")).write_bytes(data)
        case = review.template(model, "fixture")
        case["revision"] = "test"
        return case, dict(exports=root, trusted=evidence.pin(root))

    def test_cli(self):
        path = self.root / "case.json"
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(review.main(["template", "bass", "bass-a"]), 0)
        path.write_bytes(out.getvalue().encode())
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(review.main(["check", str(path)]), 1)
        result = json.loads(out.getvalue())
        self.assertEqual(result["ordinary_flash"], dict(main="unknown", panel="unknown"))
        self.assertIn("identity.revision", result["gaps"])
        self.assertIn("music.library", result["gaps"])
        path.write_bytes(b'{"model":"keys","model":"bass"}')
        with redirect_stderr(StringIO()) as err:
            self.assertEqual(review.main(["check", str(path)]), 2)
        self.assertIn("Duplicate", err.getvalue())
        with redirect_stdout(StringIO()) as out:
            self.assertEqual(review.main(["demo"]), 0)
        self.assertEqual(out.getvalue().count("synthetic gaps"), 2)

    def test_partial_and_conflicting_records(self):
        case = review.template("keys", "keys-1")
        case["acquisition"]["no_auto_erase"] = False
        case["cold_starts"][1]["slots"][6] = "changed"
        result = review.assess(case, bundle=catalog.pack(library()))
        self.assertEqual(result["status"], "conflicts")
        self.assertEqual(result["failures"], ["acquisition.no_auto_erase", "start2.slot7"])
        self.assertIn("configuration.product_information", result["gaps"])
        self.assertIn("start1.slot7", result["gaps"])
        self.assertIn("independence.failed_sync", result["gaps"])
        self.assertEqual(result["music"]["working"], "score_only")

    def test_invalid_claims(self):
        for value in [True, 1, "yes", "ref:", {}, "ref:../../path"]:
            case = review.template("bass", "bass-1")
            case["independence"]["failed_sync"] = value
            with self.subTest(value=value), self.assertRaises(ValueError):
                review.assess(case)
        case = review.template("keys", "keys-1")
        for start in case["cold_starts"]:
            start["report"] = "ref:same"
        with self.assertRaisesRegex(ValueError, "distinct"):
            review.assess(case)
        case["cold_starts"].pop()
        with self.assertRaises(ValueError):
            review.assess(case)
        for model, unit in (("fm", "fm-1"), ("bass", "Bass")):
            with self.assertRaises(ValueError):
                review.template(model, unit)

    def test_library_alias_duplicate_and_digest(self):
        demo = library()
        case = review.template("bass", "bass-1")
        result = review.assess(case, bundle=catalog.pack(demo))
        self.assertEqual(result["music"]["2"], "incomplete")
        demo["records"].append(dict(demo["records"][0], id="duplicate"))
        bundle = catalog.pack(demo)
        self.assertIn("music.1.multiple", review.assess(case, bundle=bundle)["gaps"])
        with self.assertRaisesRegex(ValueError, "unit"):
            review.assess(review.template("keys", "bass-1"), bundle=bundle)
        with self.assertRaisesRegex(ValueError, "digest"):
            review.assess(dict(case, library_sha256="0"*64), bundle=bundle)

    def test_incomplete_export_and_identity(self):
        case, args = self.prepare(after=False)
        report = review.assess(case, **args)
        self.assertEqual(report["ordinary_flash"]["panel"], "baseline_only")
        self.assertIn("flash.main.after", report["gaps"])
        with self.assertRaisesRegex(ValueError, "revision"):
            review.assess(dict(case, revision="another"), **args)
        with self.assertRaisesRegex(ValueError, "protected"):
            review.assess(case, **dict(args, trusted="a"*64))
        with self.assertRaises(ValueError):
            review.assess(case, exports=args["exports"])

    def test_changed_panel_separate_from_main(self):
        case, args = self.prepare("keys")
        (args["exports"] / "after/panel.bin").write_bytes(b"short")
        report = review.assess(case, **args)
        self.assertEqual(report["ordinary_flash"], dict(main="matched", panel="different"))
        self.assertEqual(report["failures"], ["flash.panel"])
        self.assertEqual(report["status"], "conflicts")

    def test_complete_synthetic_records_only_reach_manual_review(self):
        for model in review.MODELS:
            case, args = self.prepare(model)
            for group in ("identity", "acquisition", "independence", "configuration"):
                case[group] = dict.fromkeys(case[group], "ref:provider")
            for i, boot in enumerate(case["cold_starts"]):
                boot.update(report=f"ref:boot-{i}", slots=["match"] * 8,
                            checks=dict.fromkeys(boot["checks"], f"ref:boot-{i}"))
            pattern, program = [r for r in library()["records"]
                                if r["model"] == model and not r["missing"]]
            rows = [dict(program, unit="fixture")]
            for n in ("working", *range(1, 9)):
                file = f"take-{n}.wav"
                (self.root / file).write_bytes(b"test only " + str(n).encode())
                rows.append(dict(pattern, unit="fixture", id=f"p{n}",
                                 data=dict(pattern["data"], slot=n)))
                rows.append(dict(pattern, unit="fixture", id=f"a{n}", kind="performance",
                                 media=dict(audio=file), data=dict(pattern=f"p{n}", bpm=120,
                                 clock="virtual", start=0, program=program["id"])))
            bundle = catalog.pack(dict(format=catalog.FORMAT, records=rows), self.root)
            case["library_sha256"] = bundle["sha256"]
            args.update(bundle=bundle, media=self.root)
            result = review.assess(case, **args)
            self.assertEqual(result["status"], "manual_review")
            self.assertEqual(result["whole_instrument"], "unverified")
            self.assertEqual(result["physical_restore"], "unverified")
            (self.root / file).write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "Changed media"):
                review.assess(case, **args)
