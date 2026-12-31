"""Synthetic records only. The optional local check is separate."""
import unittest
from unittest.mock import patch
from hashlib import sha256

from . import source_review as review


class SourceReviewTests(unittest.TestCase):
    def test_saved_slots_do_not_prove_motion_settings_programs_or_power_on_state(self):
        for model, extra in [("beats-session", 3), ("kick-session", 4), ("fm-original-session", 33)]:
            rows = {r: dict(digest="a"*64, observed=True) for r in review.SCOPES[model]}
            slots = {r: v for r, v in rows.items() if r.startswith("slot-")}
            result = review.compare_records(model, dict(unit="A", records=rows), dict(unit="A", records=slots))
            self.assertEqual(len(result["exceptions"]), extra + 2)
            self.assertEqual(result["exceptions"]["startup-sequence"], "missing")
            self.assertEqual(result["exceptions"]["working"], "missing")
            self.assertEqual(result["physical_restore"], "unverified")

    def test_a_clear_and_a_saved_change_have_distinct_observations(self):
        for model in ("keys-session", "bass-session"):
            rows = {r: dict(digest="a"*64, observed=True) for r in review.SCOPES[model]}
            before = dict(unit="A", records=rows)
            after = dict(unit="A", records={**rows, "working": dict(observed=True, digest="b"*64)})
            self.assertEqual(review.compare_records(model, before, after)["exceptions"], {"working": "changed"})
            after["records"]["slot-8"] = after["records"]["working"]
            self.assertEqual(review.compare_records(model, before, after)["exceptions"],
                             {"working": "changed", "slot-8": "changed"})

    def test_startup_alone_cannot_validate_saved_state(self):
        model = "monotribe-session"
        rows = {r: dict(digest="a"*64, observed=True) for r in review.SCOPES[model]}
        for unit in ("A", "B"):
            result = review.compare_records(model, dict(unit=unit, records=rows),
                                            dict(unit=unit, records={r: rows[r] for r in ("working", "startup-sequence")}))
            self.assertEqual(result["exceptions"], {"saved": "missing", "startup-setting": "missing"})
            self.assertEqual(result["physical_restore"], "unverified")

    def test_scoped_component(self):
        image = bytes(57344) + bytes([1]) * 8192
        pair = (image, b"synthetic")
        with patch.object(review, "BASS_COMPONENT", sha256(image[57344:]).hexdigest()):
            self.assertTrue(review.bass_component(pair, pair)["matches_reference"])
            changed = (b"X" + image[1:], pair[1])
            result = review.bass_component(changed, changed)
            self.assertTrue(result["matches_reference"])
            self.assertEqual(result["outside_component_bytes"], 57344)
            self.assertEqual(result["full_wav_match"], "unconfirmed")
            other = (image[:-1] + b"X", pair[1])
            self.assertFalse(review.bass_component(other, other)["matches_reference"])
            for invalid in [(pair, other), (pair, (image, b"other")), ((image[1:], b""),) * 2]:
                with self.assertRaises(ValueError):
                    review.bass_component(*invalid)

    def test_every_required_role_needs_its_own_read(self):
        for model, roles in review.SCOPES.items():
            records = {r: dict(digest="a"*64, observed=True) for r in roles}
            before = dict(unit="A", records=records)
            def check(after):
                return review.compare_records(model, before, dict(unit="A", records=after))
            self.assertTrue(check(records)["listed_records_match"])
            for r in roles:
                missing = records.copy()
                del missing[r]
                self.assertEqual(check(missing)["exceptions"], {r: "missing"})
                for edit in (dict(observed=False), dict(digest="b"*64)):
                    changed = {**records, r: dict(records[r], **edit)}
                    self.assertFalse(check(changed)["listed_records_match"])
                with self.assertRaises(ValueError):
                    check({**records, r: dict(records[r], observed=1)})
            with self.assertRaises(ValueError):
                review.compare_records(model, before, dict(before, unit="B"))
            self.assertEqual(len(review.compare_records(model, dict(unit="A", records={}), before)
                                 ["exceptions"]), len(roles))

    def test_partial_delivery_and_startup_do_not_establish_preservation_or_stock_return(self):
        model = "acidtribe-v43-audio"
        rows = {r: dict(digest="a"*64, observed=True) for r in review.SCOPES[model]}
        copy = {r: rows[r] for r in ("second-stage", "startup")}
        for unit in ("A", "B"):
            result = review.compare_records(model, dict(unit=unit, records=rows), dict(unit=unit, records=copy))
            self.assertEqual(result["exceptions"], dict.fromkeys(("first-stage", "song", "ribbon", "stock-return"), "missing"))
            self.assertFalse(result["listed_records_match"])
            self.assertEqual(result["physical_restore"], "unverified")

    def test_visible_page_and_all_eight_page_digests_cannot_establish_clock_or_edit_choice(self):
        model = "acidtribe-v43"
        records = {role: dict(digest="a"*64, observed=True) for role in review.SCOPES[model]}
        replay = {**records, "edit-selection": dict(records["edit-selection"], observed=False),
                  "clock-multiplier": dict(digest="b"*64, observed=True)}
        result = review.compare_records(model, dict(unit="B", records=records), dict(unit="B", records=replay))
        self.assertEqual(result["exceptions"], {"edit-selection": "unobserved or default",
                                               "clock-multiplier": "changed"})
        self.assertFalse(result["listed_records_match"])
        self.assertEqual(result["physical_restore"], "unverified")
