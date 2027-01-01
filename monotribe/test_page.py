import unittest

from . import page


class PageTests(unittest.TestCase):
    def test_published_panel_is_current(self):
        self.assertEqual(page.TARGET.read_text(encoding="utf-8"), page.page())

    def test_independent_voice_has_no_sequencer_or_external_scripts(self):
        src = page.instrument()
        self.assertEqual(page.SOLO.read_text(encoding="utf-8"), src)
        self.assertNotIn("<script src=", src)
        self.assertNotIn("TribePerformance", src)
        self.assertNotIn("TribeTransport", src)
        beats = page.instrument("beats")
        self.assertEqual(page.BEATS.read_text(encoding="utf-8"), beats)
        self.assertIn("globalThis.BeatsVoice=", beats)
        self.assertNotIn("<script src=", beats)
        self.assertNotIn("TribeTransport", beats)
        keys = page.instrument("keys")
        self.assertEqual(page.KEYS.read_text(encoding="utf-8"), keys)
        self.assertNotEqual(page.KEYS.name, "keys.html")
        self.assertIn("globalThis.KeysVoice=", keys)
        self.assertNotIn("<script src=", keys)
        self.assertNotIn("TribeTransport", keys)
        bass = page.instrument("bass")
        self.assertEqual(page.BASS.read_text(encoding="utf-8"), bass)
        self.assertNotIn("<script src=", bass)
        self.assertNotIn("globalThis.TribeAudio", bass)
        self.assertNotIn("TribeTransport", bass)
        self.assertIn("globalThis.BassVoice=", bass)
