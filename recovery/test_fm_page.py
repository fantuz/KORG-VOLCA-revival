"""Regenerate the FM check from public data only."""

import json
import unittest

from . import fm_page


class FMPageTests(unittest.TestCase):
    def test_pair_and_releases(self):
        data = fm_page.reference()
        self.assertEqual([f["size"] for f in data["expected"]], [6237964, 5429708])
        for stage, expected in enumerate(data["expected"], 1):
            self.assertEqual(data["hashes"][expected["sha256"]], {
                "model": "fm", "version": "1.07", "size": expected["size"], "stage": stage})
        self.assertTrue(any(r["model"] == "fm2" for r in data["hashes"].values()))
        self.assertTrue(any(r["version"] == "1.03" for r in data["hashes"].values()))
        self.assertNotIn("private/", json.dumps(data))

    def test_page_is_current_and_passive(self):
        page = fm_page.page()
        self.assertTrue(fm_page.TARGET.read_text(encoding="utf-8") == page)
        self.assertIn("default-src 'none'", page)
        for token in ("<audio", "AudioContext", "requestMIDIAccess", "fetch(", "localStorage"):
            self.assertNotIn(token, page)
