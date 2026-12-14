"""Keep the listening example tied to the actual virtual processors."""

import unittest
from . import keys_page


class KeysPage(unittest.TestCase):
    def test_jump_includes_both_reentry_and_next_boundary(self):
        for divisor, peaks in [(1,[3,72,4]), (2,[4,96,10]), (4,[4,90,6])]:
            run = keys_page.session(divisor)
            first, last = run["resume_window"]
            self.assertEqual(run["phase"]["motion"][first][0], 3)
            self.assertEqual(run["phase"]["motion"][last][2] % 24, 0)
            self.assertEqual([run[m]["peak_jump"] for m in ("phase", "hold", "glide")], peaks)

    def test_published_session(self):
        self.assertTrue(keys_page.TARGET.read_text(encoding="utf-8") == keys_page.page(),
                        "Refresh docs/keys.html with python -m firmware.keys_page")
