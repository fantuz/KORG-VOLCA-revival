import unittest

from .partial_rehearsal import _digest, drum, fm, reconcile


class PartialRehearsal(unittest.TestCase):
    def test_disposable_copies_cover_uncertain_stopping_item(self):
        self.assertEqual(drum(), 69 * 3)

    def test_silent_damage_wrong_slot_and_mismatch_do_not_mutate_observations(self):
        backup = {"kit": b"one", "program": b"two"}
        previous = _digest(backup)
        observed = {"kit": b"partial", "program": b"two"}
        for other, state, scope in (
            ({"kit": b"one"}, observed, {"kit"}),
            ({"kit": b"two", "program": b"one"}, observed, {"kit"}),
            (backup, {"kit": b"one"}, {"kit"}),
            (backup, observed, {"program"}),
        ):
            with self.assertRaises(ValueError):
                reconcile(previous, other, state, scope)
        new, changed = reconcile(previous, backup, observed, {"kit"})
        self.assertEqual(changed, {"kit"})
        self.assertEqual(new, backup)
        self.assertEqual(observed["kit"], b"partial")

    def test_fm_bank_edges_and_indirect_effects(self):
        reports = fm()
        self.assertEqual(len(reports), 48)
        self.assertEqual(reports[31]["links"], [16])
        self.assertEqual(reports[31]["sequences"], [])
        self.assertEqual(reports[30]["links"], [])
        self.assertFalse(reports[30]["ok"])
        self.assertEqual(reports[47]["sequences"], [16])
        self.assertTrue(all(r["physical_restore"] == "unverified" for r in reports))
