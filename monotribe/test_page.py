import unittest

from . import page


class PageTests(unittest.TestCase):
    def test_published_panel_is_current(self):
        self.assertEqual(page.TARGET.read_text(encoding="utf-8"), page.page())
