"""Check the actual JavaScript scene export against the Python librarian."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from io import StringIO
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest

from librarian import catalog, exchange, studio
from librarian.__main__ import main
from monotribe.sequence import Pattern
from workstation.bundle import PAGE, SITE, render


def node(source):
    result = subprocess.run(
        ["node", "-e", "require('./project.js'); require('./library.js');\n" + source],
        cwd=Path(__file__).parent, stdout=subprocess.PIPE, check=True)
    return json.loads(result.stdout)


class StudioSnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original = node(r"""
          const p = Score.make(true)
          p.name = 'Late test'
          p.meta.notes = 'keep this private </script><script>throw 99</script>'
          p.linked = true
          p.chain = 'HHABC'
          p.fx.feedback = 71
          p.mix[13].send = 77
          p.scenes[0][4].steps[7].half = 127
          p.scenes[7][2].locks[15] = {cutoff:41,decay:16,color:11}
          console.log(JSON.stringify(exportLibrary(p)))
        """)

    def test_snapshot_round_trip_no_slots_or_attachments(self):
        draft = deepcopy(self.original)
        self.assertEqual(exchange.snapshot(draft["studio"]["project"]), draft)
        self.assertEqual(catalog.coverage(draft), {})
        bundle = catalog.pack(draft)
        self.assertEqual(bundle["files"], {})
        draft["studio"]["project"]["scenes"][0][4]["steps"][7]["half"] = 43
        reopened = catalog.verify(catalog.loads(catalog.dumps(bundle)))
        self.assertEqual(reopened, self.original)
        summary = exchange.summary(reopened)
        self.assertEqual([s["name"] for s in summary],
                         ["Volca Bass", "Volca Keys", "Monotribe A", "Monotribe B", "Volca Beats", "Volca Kick"])
        self.assertTrue(all(s["active"] for s in summary))
        self.assertTrue(summary[0]["locks"] and summary[2]["hidden"])

    def test_review_mixer_and_hidden_edits_and_detect_tampering(self):
        a = catalog.pack(self.original)
        update = deepcopy(self.original)
        project = update["studio"]["project"]
        project["mix"][12]["pan"] = -1
        project["scenes"][7][2]["locks"][15]["cutoff"] = 1
        b = catalog.pack(update)
        self.assertEqual(list(catalog.compare(a, b)), [("Studio", "mix, scene H")])
        a["library"]["studio"]["project"]["bpm"] = 100
        with self.assertRaisesRegex(ValueError, "checksum mismatch"):
            catalog.reopen(a)
        for key in ("stutter", "depth"):
            damaged = deepcopy(self.original)
            damaged["studio"]["project"]["scenes"][7][13]["steps"][0][key] = 129
            with self.assertRaisesRegex(ValueError, "Invalid Studio"):
                catalog.pack(damaged)
        with self.assertRaises(ValueError):
            catalog.pack(dict(self.original, records=[{"media": {"audio": "private.wav"}}]))

    def test_private_listening_page_has_inert_json_and_public_page_stays_clean(self):
        marker = '<script type="application/json" id="studio-snapshot">'
        private = studio.render(self.original)
        self.assertNotIn(marker, render())
        self.assertNotIn("<script>throw 99", private)
        embedded = private.split(marker)[1].split("</script>")[0]
        self.assertEqual(json.loads(embedded), self.original)

    def test_cli_snapshot_pack_verify_unpack_and_restore(self):
        with TemporaryDirectory() as tmp, redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()):
            project, draft, index, reopened, native = [
                Path(tmp) / name for name in ("song.volca.json", "song.revival.json", "song.vlib",
                                             "reopened.revival.json", "copy.volca.json")]
            project.write_bytes(catalog.dumps(self.original["studio"]["project"]))
            for action, args in [("snapshot", [project, draft]), ("pack", [draft, index]),
                                 ("show", [index]), ("verify", [index]), ("coverage", [index]),
                                 ("unpack", [index, reopened]), ("project", [index, native])]:
                self.assertEqual(main([action, *map(str, args)]), 0, action)
            self.assertIn("Volca Beats", out.getvalue())
            self.assertIn("No physical instrument slots", out.getvalue())
            self.assertEqual(main(["project", str(index), str(native)]), 2)
            self.assertEqual(catalog.read(reopened), self.original)
            self.assertEqual(native.read_bytes(), project.read_bytes())


class LibraryExportTests(unittest.TestCase):
    def test_standalone_page_is_current(self):
        self.assertEqual(PAGE.read_text(encoding="utf-8"), render())
        self.assertEqual(PAGE.read_bytes(), SITE.read_bytes())

    def test_all_scenes_pack_as_four_separate_working_scores(self):
        drafts = node("""
          const p = Score.make(true), saved = Score.clone(p)
          const drafts = p.scenes.map((_, i) => exportScene(p, i))
          require('node:assert/strict').deepEqual(p, saved)
          console.log(JSON.stringify(drafts))
        """)
        self.assertEqual(len(drafts), 8)
        for draft, root in zip(drafts, (36, 32, 34, 36, 39, 29, 31, 36)):
            restored = catalog.verify(catalog.loads(catalog.dumps(catalog.pack(draft))))
            self.assertEqual(restored, draft)
            rows = restored["records"]
            self.assertEqual([row["unit"] for row in rows],
                             ["web-bass", "web-keys", "web-tribe-a", "web-tribe-b"])
            for row in rows:
                self.assertEqual((row["kind"], row["data"]["slot"]), ("pattern", "working"))
                self.assertFalse(row["missing"] or row["media"])
            bass, keys, a, b = [row["data"]["score"] for row in rows]
            self.assertEqual(bass["lanes"][0]["events"][0]["pitch"], root)
            self.assertEqual(keys["events"][0]["tick"], 3)
            self.assertEqual([Pattern.from_dict(drum).cycle for drum in (a, b)], [8, 56])
            self.assertEqual(a["hat"], b["hat"] + [0])

    def test_skipped_bass_notes_and_keys_loop_boundary(self):
        draft = node(r"""
          const p = Score.make(), parts = p.scenes[1]
          p.name = 'Night\u200bset'
          parts[0].length = 2
          Object.assign(parts[0].steps[0], {note:0, velocity:1})
          Object.assign(parts[0].steps[15], {note:127, gate:6, slide:true})
          p.mix[0].mute = true
          p.mix[3].cutoff = 55
          parts[3].length = 3
          Object.assign(parts[3].steps[0], {note:120, chord:'Major', gate:96, offset:23, cutoff:0})
          Object.assign(parts[3].steps[1], {cutoff:127})
          Object.assign(parts[3].steps[2], {note:0, chord:'Fifth', gate:96, offset:1})
          parts[3].steps[3].note = 72
          const draft = exportScene(p, 1)
          parts[0].steps[15].note = 12
          console.log(JSON.stringify(draft))
        """)
        catalog.validate(draft)
        bass, keys = [row["data"]["score"] for row in draft["records"][:2]]
        self.assertEqual(bass["muted"], [])
        self.assertEqual(bass["lanes"][0], dict(active=[1, 2], events=[
            dict(step=1, pitch=0, gate=4, link=False, velocity=1, pad=None),
            dict(step=16, pitch=127, gate=6, link=True, velocity=100, pad=None)]))
        self.assertEqual(keys["cutoff"], [0, 127, 55])
        self.assertEqual([(e["tick"], e["pitches"], e["gate"]) for e in keys["events"]],
                         [(23, [120, 124, 127], 26), (49, [0, 7], 46)])

    def test_invalid_scene_or_project_cannot_export(self):
        self.assertTrue(node("""
          const assert = require('node:assert/strict')
          const p = Score.make()
          for (const i of [-1, 8, null, '1', 1.5]) assert.throws(() => exportScene(p, i))
          p.scenes[1][0].steps[15].note = 128
          assert.throws(() => exportScene(p, 1))
          console.log(true)
        """))
