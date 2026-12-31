"""Synthetic records only. The optional local check is separate."""
import unittest
from unittest.mock import patch
from hashlib import sha256

from . import source_review as review


class SourceReviewTests(unittest.TestCase):
    def test_scoped_component(self):
        image = bytes(57344) + bytes([1]) * 8192
        pair = (image, b"synthetic")
        with patch.object(review, "BASS_COMPONENT", sha256(image[57344:]).hexdigest()):
            self.assertTrue(review.bass_component(pair, pair)["matches_reference"])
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
