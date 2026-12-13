"""Only synthetic service proposals. Never open hardware or provider systems."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from librarian import catalog
from . import assessment, offers, snapshots


def fixture(model="bass"):
    case = assessment.template(model, model + "-1")
    case["revision"] = "synthetic main + panel"
    case["identity"] = dict.fromkeys(case["identity"], "ref:example")
    proposal = offers.template(model, "example")
    proposal["revision"] = case["revision"]
    proposal["method"] = "independent"
    proposal["evidence"] = dict.fromkeys(proposal["evidence"], "ref:proposal")
    main, panel, sizes = snapshots.PROFILES[model]
    for name, chip, size in (("main", main, sum(sizes)*1024), ("panel", panel, 8192)):
        proposal[name].update(chip=chip, export=[[0, size]], restore_reference="ref:plan",
                              readback=[[size//2, size//2], [0, size//2]])
    return case, proposal


class Offers(unittest.TestCase):
    def test_proposed_ranges_never_verify_restore(self):
        for model in ("bass", "keys"):
            case, proposal = fixture(model)
            result = offers.compare(case, [proposal])["example"]
            self.assertEqual(result["status"], "manual_review")
            self.assertEqual(result["physical_restore"], "unverified")
            self.assertEqual(result["omitted"], {})
            case["revision"] = None
            self.assertIn("identity.revision", offers.compare(case, [proposal])["example"]["gaps"])

    def test_uncovered_and_distinct_stages(self):
        case, proposal = fixture("keys")
        proposal["main"]["export"] = [[128, 65536], [0, 64]]
        proposal["panel"]["readback"] = [[0, 8064]]
        proposal["evidence"]["product_information"] = None
        result = offers.compare(case, [proposal])["example"]
        self.assertEqual(result["status"], "gaps")
        self.assertIn("offer.product_information", result["gaps"])
        self.assertEqual(result["omitted"], {"main.export": [[64, 64], [65664, 196480]],
                                            "panel.readback": [[8064, 128]]})

    def test_no_pooling(self):
        case, a = fixture()
        _, b = fixture()
        b["provider"] = "another"
        a["main"]["readback"] = []
        b["panel"]["export"] = []
        result = offers.compare(case, [a, b])
        self.assertEqual(result["example"]["gaps"], ["main.readback"])
        self.assertEqual(result["another"]["gaps"], ["panel.export"])

    def test_method_chip_identity_and_negative_reports(self):
        for method in ("sync", "replacement"):
            case, proposal = fixture()
            proposal.update(method=method, revision="different")
            proposal["panel"]["chip"] = "another"
            proposal["main"]["restore_reference"] = False
            case["acquisition"]["no_auto_erase"] = False
            result = offers.compare(case, [proposal])["example"]
            self.assertEqual(result["status"], "conflicts")
            self.assertEqual(set(result["conflicts"]), {
                "case.acquisition.no_auto_erase", "offer.revision", "method."+method,
                "panel.chip", "main.restore_reference"})

    def test_reject_invalid_ranges_and_duplicate_provider(self):
        for bad in ([[-1, 10]], [[0, 0]], [[8192, 1]], [[0, True]], [[1, 0.5]],
                    [[0, 64], [63, 64]], [[1]], "all", None):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                offers.uncovered(bad, 8192)
        case, proposal = fixture()
        for items in ([], [proposal, proposal], [offers.template("keys", "wrong")],
                      [dict(proposal, method="unknown")], [dict(proposal, extra=None)]):
            with self.assertRaises(ValueError):
                offers.compare(case, items)

    def test_cli_only_reads_supplied_files(self):
        case, proposal = fixture()
        with TemporaryDirectory() as temp:
            a, b = (Path(temp) / name for name in ("case", "proposal"))
            a.write_bytes(catalog.dumps(case))
            b.write_bytes(catalog.dumps(proposal))
            args = ["compare", str(a), str(b)]
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(offers.main(args), 0)
            self.assertEqual(json.loads(out.getvalue())["example"]["status"], "manual_review")
            b.write_bytes(catalog.dumps(offers.template("bass", "blank")))
            with redirect_stdout(StringIO()):
                self.assertEqual(offers.main(args), 1)
                self.assertEqual(offers.main(["demo"]), 0)
            with redirect_stderr(StringIO()):
                self.assertEqual(offers.main([*args, str(b)]), 2)
            self.assertEqual(set(Path(temp).iterdir()), {a, b})
            self.assertEqual(a.read_bytes(), catalog.dumps(case))
            self.assertEqual(b.read_bytes(), catalog.dumps(offers.template("bass", "blank")))
