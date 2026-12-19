"""Synthetic intake and return documents. No unit, provider or device files."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest

from . import assessment, board_records
from .test_cold_starts import example


def fixture(model="bass"):
    case, _ = example(model)
    record = board_records.template(case)
    bass = model == "bass"
    for stage in ("intake", "return"):
        record["main"][stage].update(
            board_alias="m-1", revision="M-01", assembly="KLM-3201" if bass else "KLM-3203",
            part="TMPM330FWFG" if bass else "TMPM330FYFG", ordinary_bytes=131072 if bass else 262144,
            single_boot_prefix="TMPM330FW" if bass else "TMPM330FD")
        record["panel"][stage].update(
            board_alias="p-1", revision="P-02", assembly="KLM-3200" if bass else "KLM-3202",
            part="CY8C20436A-24LQXIT" if bass else "CY8C20636A-24LQXIT", ordinary_bytes=8192,
            silicon_family="CY8C20436" if bass else "CY8C20636")
    for board in ("main", "panel"):
        record[board]["outcome"] = "retained"
    return case, record


class BoardRecords(unittest.TestCase):
    def test_both_models_consistent_never_verify_restore(self):
        for model in ("keys", "bass"):
            case, record = fixture(model)
            original = deepcopy((case, record))
            self.assertEqual(board_records.review(case, record), dict(
                status="manual_review", scope="board_records_only", gaps=[], failures=[],
                physical_restore="unverified", whole_instrument="unverified"))
            self.assertEqual((case, record), original)
            self.assertIn("flash.main", assessment.assess(case)["gaps"])

    def test_template_cannot_supply_missing_evidence(self):
        case = assessment.template("bass", "bass-1")
        record = board_records.template(case)
        result = board_records.review(case, record)
        self.assertEqual(result["status"], "gaps")
        for gap in ("identity.revision", "identity.panel_board", "independence.original_boards",
                    "main.intake.board_alias", "main.outcome", "panel.return.assembly"):
            self.assertIn(gap, result["gaps"])
        self.assertNotIn("main.intake.single_boot_prefix", result["gaps"])

    def test_matching_identifiers_do_not_supply_part_or_identity(self):
        case, record = fixture("keys")
        record["main"]["return"]["part"] = None
        record["panel"]["intake"].update(part=None, board_alias=None)
        record["panel"]["outcome"] = None
        result = board_records.review(case, record)
        self.assertEqual(result["status"], "gaps")
        self.assertCountEqual(result["gaps"], ["main.return.part", "panel.intake.part",
                                               "panel.intake.board_alias", "panel.outcome"])

    def test_keys_fd_product_report_does_not_explain_a_512k_payload(self):
        case, record = fixture("keys")
        for stage in ("intake", "return"):
            record["main"][stage]["ordinary_bytes"] = 524288
        result = board_records.review(case, record)
        self.assertEqual(result["status"], "conflicts")
        self.assertCountEqual(result["failures"], ["main.intake.ordinary_bytes.profile_mismatch",
                                                    "main.return.ordinary_bytes.profile_mismatch"])

    def test_matching_wrong_records_and_cross_model_labels(self):
        case, _ = fixture("bass")
        _, other = fixture("keys")
        wrong = dict(other, model="bass", unit=case["unit"])
        issues = board_records.review(case, wrong)["failures"]
        for field in ("main.intake.assembly", "main.return.part", "main.intake.single_boot_prefix",
                      "panel.return.assembly", "panel.intake.silicon_family"):
            self.assertIn(field + ".profile_mismatch", issues)

    def test_new_assembly_or_unknown_label_requires_evidence(self):
        case, record = fixture()
        for stage in ("intake", "return"):
            record["main"][stage].update(assembly="KLM-unknown", single_boot_prefix=None)
            record["panel"][stage].update(part="CY8C20436", silicon_family=None)
        result = board_records.review(case, record)
        self.assertEqual(result["status"], "gaps")
        self.assertEqual(len(result["gaps"]), 4)
        self.assertTrue(all(g.endswith(".unrecognized") for g in result["gaps"]))

    def test_alias_and_revision_change_survive_missing_report(self):
        case, record = fixture()
        record["panel"]["return"].update(board_alias="m-1", revision="P-03")
        record["panel"]["outcome"] = None
        result = board_records.review(case, record)
        self.assertEqual(result["status"], "conflicts")
        self.assertIn("panel.outcome", result["gaps"])
        self.assertCountEqual(result["failures"], ["panel.board_alias.changed", "panel.revision.changed",
                                                    "board_alias.shared_between_boards"])

    def test_replacement_and_case_conflicts_take_priority_over_hardware_labels(self):
        case, record = fixture("keys")
        record["main"]["outcome"] = "replaced"
        case["identity"]["panel_board"] = record["panel"]["report"] = False
        case["independence"]["original_boards"] = record["original_boards"] = False
        self.assertCountEqual(board_records.review(case, record)["failures"],
                              ["main.replaced", "identity.panel_board", "independence.original_boards"])

    def test_rejects_relinked_case_and_false_from_integer(self):
        case, record = fixture()
        for key in ("unit", "revision", "format", "original_boards", "model"):
            with self.assertRaises(ValueError):
                board_records.review(case, dict(record, **{key: "different"}))
        case["identity"]["main_board"] = False
        for value in ("ref:elsewhere", 0):
            record["main"]["report"] = value
            with self.assertRaises(ValueError):
                board_records.review(case, record)

    def test_invalid_fields_types_and_shape(self):
        for key, value in (("ordinary_bytes", False), ("ordinary_bytes", 0.0), ("ordinary_bytes", -1),
                           ("assembly", []), ("part", ""), ("revision", "a\nb"), ("board_alias", "@"),
                           ("silicon_family", "unexpected")):
            case, record = fixture()
            record["main"]["intake"][key] = value
            with self.assertRaises(ValueError):
                board_records.review(case, record)
        record["main"]["outcome"] = True
        with self.assertRaisesRegex(ValueError, "outcome"):
            board_records.review(case, record)

    def test_cli_status_duplicate_keys_and_private_output(self):
        case, record = fixture()
        with tempfile.TemporaryDirectory() as folder:
            path, data = (Path(folder) / name for name in ("case.json", "records.json"))
            path.write_text(json.dumps(case), encoding="utf8")
            with redirect_stdout(StringIO()) as out:
                self.assertEqual(board_records.main(["template", str(path)]), 0)
                self.assertEqual(json.loads(out.getvalue()), board_records.template(case))
            for code, outcome in ((0, "retained"), (1, "replaced")):
                record["main"]["outcome"] = outcome
                data.write_text(json.dumps(record), encoding="utf8")
                with redirect_stdout(StringIO()) as out:
                    self.assertEqual(board_records.main(["check", str(path), str(data)]), code)
                    for private in ("ref:receipt", "m-1", "M-01", "bass-1"):
                        self.assertNotIn(private, out.getvalue())
            data.write_text('{"unit": "other", ' + json.dumps(record)[1:], encoding="utf8")
            with redirect_stderr(StringIO()):
                self.assertEqual(board_records.main(["check", str(path), str(data)]), 2)
