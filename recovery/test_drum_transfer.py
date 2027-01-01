"""Synthetic, item-level rehearsal of a documented community format."""
import unittest

from .drum_transfer import SCOPES, assess


class TransferTest(unittest.TestCase):
    def test_every_stop_keeps_the_unreached_suffix_and_can_roll_back_the_prefix(self):
        self.assertEqual(sum(map(len, SCOPES.values())), 69)
        for scope, items in SCOPES.items():
            for i, item in enumerate(items):
                with self.subTest(scope=scope, item=item):
                    exposure = assess(scope, item)
                    before = {k: "old-" + k for k in items}
                    state = before.copy()
                    for k in exposure.earlier:
                        state[k] = "new-" + k
                    self.assertEqual(tuple(k for k in state if state[k] != before[k]), items[:i])
                    self.assertEqual(state[item], before[item])
                    self.assertEqual(exposure.unreached, items[i+1:])
                    for k in reversed(exposure.earlier):
                        state[k] = before[k]
                    self.assertEqual(before, state)
            self.assertEqual(assess(scope, None).earlier, items)

    def test_saved_and_current_have_different_scopes(self):
        self.assertTrue(set(SCOPES["CALL"]).isdisjoint(SCOPES["MALL"]))
        self.assertEqual(len(assess("MALL", "program-01").earlier), 16)
        self.assertEqual(assess("CALL", "current-program").earlier, ("current-kit",))

    def test_unknown_boundaries_are_never_interpreted_as_an_empty_change(self):
        for scope, item in (("MALL", "header"), ("CPRT", "kit-01"), ("unknown", None)):
            with self.assertRaises(ValueError):
                assess(scope, item)
