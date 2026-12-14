"""Keep the listening example tied to the actual virtual processors."""

import unittest
from . import keys_page


class KeysPage(unittest.TestCase):
    def test_published_session(self):
        self.assertTrue(keys_page.TARGET.read_text(encoding="utf-8") == keys_page.page(),
                        "Refresh docs/keys.html with python -m firmware.keys_page")
