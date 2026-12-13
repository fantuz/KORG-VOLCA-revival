"""Private music records, tested with disposable synthetic data and no devices."""

from contextlib import redirect_stderr, redirect_stdout
from copy import deepcopy
from hashlib import sha256
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from .__main__ import main
from .catalog import LIMIT, compare, coverage, dumps, loads, pack, read, reopen, validate, verify
from .example import library


def records(draft):
    return {row["id"]: row for row in draft["records"]}


class CatalogTests(unittest.TestCase):
    def setUp(self):
        self.draft = library()
        self.rows = records(self.draft)

    def test_round_trip_detached_scores_and_distinct_units(self):
        bundle = pack(self.draft)
        saved = dumps(bundle)
        self.rows["sub"]["data"]["score"]["muted"].append(1)
        restored = verify(loads(saved))
        self.assertEqual(restored, library())
        self.assertEqual(dumps(pack(restored)), saved)
        rows = records(restored)
        self.assertEqual(rows["chords"]["data"]["slot"], "working")
        self.assertNotEqual(rows["eight"]["unit"], rows["seven"]["unit"])
        self.assertEqual([len(rows[k]["data"]["score"]["hat"]) for k in ("eight", "seven")],
                         [8, 7])
        restored["records"].clear()
        self.assertEqual(reopen(bundle), library())

    def test_slots_and_incomplete_scores(self):
        for key, invalid in (("sub", (0, 9, True, "saved")), ("chords", (1.0, None)),
                             ("eight", (1, 8, "1"))):
            data = self.rows[key]["data"]
            for slot in invalid:
                data["slot"] = slot
                with self.subTest(key=key, slot=slot), self.assertRaises(ValueError):
                    validate(self.draft)
            data["slot"] = "working"
        self.rows["unseen"]["data"]["slot"] = "unknown"
        validate(self.draft)
        self.rows["unseen"]["missing"] = []
        for slot in ("unknown", 2):
            self.rows["unseen"]["data"]["slot"] = slot
            with self.assertRaises(ValueError):
                validate(self.draft)

    def test_coverage_tracks_unreviewed_and_conflicting_slots(self):
        slots = coverage(self.draft)
        self.assertEqual(slots["bass-1"][1], "scored")
        self.assertEqual(slots["bass-1"][2], "incomplete")
        self.assertEqual(slots["keys-1"][1], "unrecorded")
        self.assertEqual(slots["keys-1"]["working"], "scored")
        self.assertEqual(slots["tribe-a"], dict(working="unrecorded", saved="scored"))
        self.assertEqual(slots["tribe-b"], dict(working="scored", saved="unrecorded"))
        self.draft["records"].append(dict(self.rows["sub"], id="alternate"))
        self.rows["unseen"]["data"]["slot"] = "unknown"
        slots = coverage(self.draft)["bass-1"]
        self.assertEqual((slots[1], slots[2], slots["unknown"]),
                         ("multiple", "unrecorded", "incomplete"))

    def test_model_specific_validation_even_with_gaps(self):
        for key, field, value in (
            ("sub", "unit", "keys-1"), ("sub", "id", "chords"), ("seven", "model", "bass"),
            ("eight", "data", dict(slot="saved", score={"hat": [1]})),
            ("soft", "data", {}), ("round", "data", {"Cutoff": []}),
            ("take", "missing", [" "]), ("sub", "title", "a\nb"),
        ):
            draft = library()
            records(draft)[key][field] = value
            with self.subTest(key=key, field=field), self.assertRaises(ValueError):
                validate(draft)

    def test_performance_links_resolve_by_kind_and_unit(self):
        self.draft["records"].reverse()
        validate(self.draft)  # Forward references work too.
        take = self.rows["take"]
        for change in (dict(program="chords"), dict(program="round"), dict(pattern="sub"),
                       dict(pattern="absent"), dict(start=-1), dict(bpm=True), dict(clock=[])):
            old = take["data"]
            take["data"] = dict(old, **change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate(self.draft)
            take["data"] = old
        take.update(model="monotribe", unit="tribe-b")
        take["data"].update(program=None, pattern="seven")
        validate(self.draft)
        take["data"]["pattern"] = "eight"
        with self.assertRaises(ValueError):
            validate(self.draft)

    def test_capture_and_linked_gaps_cannot_be_silently_cleared(self):
        take = self.rows["take"]
        take.update(missing=[], media={"panel": "knobs.jpg"})
        with self.assertRaises(ValueError):
            validate(self.draft)
        take["media"]["timing"] = "events.csv"
        validate(self.draft)
        self.rows["soft"]["missing"] = ["Peak unknown"]
        with self.assertRaises(ValueError):
            validate(self.draft)
        take["missing"] = ["Peak and tempo unknown"]
        take["data"]["bpm"] = None
        validate(self.draft)

    def test_malformed_documents_and_checksum_changes(self):
        for raw in (b"{", b"\xff", b'{"row":{"id":"a","id":"b"}}', b"NaN", b"Infinity",
                    b"[" * 5000 + b"]" * 5000, b" " * LIMIT + b"0"):
            with self.assertRaises(ValueError):
                loads(raw)
        for invalid in (None, [], {}, dict(self.draft, format="future"), dict(self.draft, records=[])):
            with self.assertRaises(ValueError):
                pack(invalid)
        bundle = pack(self.draft)
        edited = deepcopy(bundle)
        records(edited["library"])["chords"]["data"]["score"]["cutoff"][0] += 1
        for bad in (edited, dict(bundle, sha256="x"), dict(bundle, files={"extra.wav": {}})):
            with self.assertRaises(ValueError):
                reopen(bad)

    def test_compare_by_id_across_edits_reordering_and_replacement(self):
        before = pack(self.draft)
        self.draft["records"].reverse()
        self.assertEqual(list(compare(before, pack(self.draft))), [])
        self.rows["unseen"]["id"] = "other"
        self.rows["sub"]["data"]["score"]["muted"] = [1]
        self.rows["chords"]["title"] = "New take"
        self.assertEqual(list(compare(before, pack(self.draft))), [
            ("chords", "title"), ("other", "added"), ("sub", "data"), ("unseen", "removed")])

    def test_media_names_and_midi_direction(self):
        for media in (dict(audio="../mix.wav"), dict(panel="CON.png"), dict(audio="wrong.mid"),
                      dict(midi_out="line.mid", midi_in="line.mid"), dict(audio="a\\b.wav"),
                      dict(midi_in="A.mid", midi_out="a.mid"), dict(other="log.csv")):
            self.rows["take"]["media"] = media
            with self.subTest(media=media), self.assertRaises(ValueError):
                validate(self.draft)


class CommandTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.draft = self.root / "work" / "draft.json"
        self.index = self.root / "index.json"

    def cli(self, *args, status=0):
        with redirect_stdout(StringIO()) as out, redirect_stderr(StringIO()) as err:
            result = main([str(arg) for arg in args])
        self.assertEqual(result, status, err.getvalue())
        self.assertEqual(bool(err.getvalue()), status == 2)
        return out.getvalue()

    def test_example_pack_show_verify_unpack_and_compare(self):
        self.assertIn("Incomplete", self.cli("demo"))
        self.cli("example", self.draft)
        self.cli("pack", self.draft, self.index)
        self.assertIn("Incomplete", self.cli("show", self.index))
        self.assertIn("2 incomplete", self.cli("coverage", self.index))
        self.cli("verify", self.index)
        copy = self.root / "copy.json"
        self.cli("unpack", self.index, copy)
        self.assertEqual(copy.read_bytes(), self.draft.read_bytes())
        self.cli("compare", self.index, self.index)
        for args in (("example", copy), ("pack", copy, self.index), ("unpack", self.index, copy)):
            old = args[-1].read_bytes()
            self.cli(*args, status=2)
            self.assertEqual(args[-1].read_bytes(), old)

    def test_media_is_hashed_separately_and_changes_are_detected(self):
        draft = library()
        records(draft)["take"].update(missing=[], media={"midi_in": "in.mid", "audio": "mix.wav"})
        self.draft.parent.mkdir()
        self.draft.write_bytes(dumps(draft))
        self.cli("pack", self.draft, self.index, status=2)
        options = ("--media", self.root)
        source = self.root / "mix.wav"
        (self.root / "in.mid").write_bytes(b"sample")
        for content in (None, b""):
            if content is not None:
                source.write_bytes(content)
            self.cli("pack", self.draft, self.index, *options, status=2)
            self.assertFalse(self.index.exists())
        original = b"a" * 65536 + b"b"
        source.write_bytes(original)
        self.cli("pack", self.draft, self.index, *options)
        self.assertEqual(read(self.index)["files"]["mix.wav"],
                         dict(bytes=len(original), sha256=sha256(original).hexdigest()))
        self.cli("verify", self.index, status=2)
        self.cli("verify", self.index, *options)
        source.write_bytes(original[:-1] + b"c")
        self.cli("verify", self.index, *options, status=2)
        self.assertIn("unchecked", self.cli("show", self.index))
        later = self.root / "later.json"
        self.cli("pack", self.draft, later, *options)
        self.assertIn("take · file bytes", self.cli("compare", self.index, later, status=1))

    def test_rejected_input_does_not_create_output(self):
        self.index.write_bytes(b'{"library":null,"library":{}}')
        self.cli("unpack", self.index, self.draft, status=2)
        self.assertFalse(self.draft.exists())
