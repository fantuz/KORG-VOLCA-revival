import contextlib
import io
import json
from hashlib import sha256
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from recovery import check_history as history


class HistoryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = tempfile.TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        cls.path = Path(folder.name)
        js = """
        const fs=require('fs'),path=require('path')
        require('./workstation/history_fixture.cjs')().then(f=>{
          for(const k of ['plain','sealed','original','list'])
            fs.writeFileSync(path.join(process.argv[1],k),k==='list'?f.list:f[k].data)
          fs.writeFileSync(path.join(process.argv[1],'first'),StudioArchiveHistory.encode(f.rows.slice(0,2)))
          console.log(f.pin)
        })
        """
        cls.pin = subprocess.check_output(["node", "-e", js, folder.name], text=True,
                                          cwd=Path(__file__).resolve().parents[1]).strip()
        cls.manifest = cls.path / "list"
        cls.rows = history.read_history(cls.manifest, cls.pin)
        cls.files = [cls.path / k for k in ["sealed", "original", "plain"]]

    def test_browser_and_independent_file_checks(self):
        prefix = self.path / "first"
        prior = history.read_history(prefix, sha256(prefix.read_bytes()).hexdigest())
        self.assertEqual(history.read_history(self.manifest, self.pin, prior), self.rows)
        with self.assertRaisesRegex(ValueError, "earlier"):
            history.read_history(self.manifest, self.pin, prior[::-1])
        with self.assertRaisesRegex(ValueError, "mismatch"):
            history.read_history(self.manifest, "0" * 64)
        self.assertEqual(history.verify(self.rows, self.files)["matched"], [2, 3, 1])
        self.assertEqual(history.verify(self.rows, [self.files[0], self.files[0], prefix]),
                         dict(ok=False, matched=[None, None, 1], missing=[1, 2], duplicates=[2], extra=[3]))
        with self.assertRaisesRegex(ValueError, "unlock"):
            history.verify(self.rows, self.files, lambda n: "incorrect phrase")
        with self.assertRaisesRegex(ValueError, "Content"):
            history.verify(self.rows[:-1] + [dict(self.rows[-1], content="0" * 64)],
                           self.files, lambda n: "Generated phrase only")

    def test_independent_cli_no_writes(self):
        initial = {f: f.read_bytes() for f in self.path.iterdir()}
        argv = ["check_history.py", str(self.manifest), *map(str, self.files),
                "--sha256", self.pin, "--inspect"]
        log = io.StringIO()
        with patch("sys.argv", argv), patch("sys.stdin.isatty", return_value=True), \
                patch("getpass.getpass", return_value="Generated phrase only") as prompt, \
                contextlib.redirect_stdout(log):
            self.assertEqual(history.main(), 0)
            prompt.assert_called_once()
        self.assertTrue(json.loads(log.getvalue())["ok"])
        for hidden in [str(self.path), "Generated", "evidence", self.pin, "sealed"]:
            self.assertNotIn(hidden, log.getvalue())
        self.assertEqual(initial, {f: f.read_bytes() for f in self.path.iterdir()})
        with patch("sys.argv", argv[:3]+argv[-3:-1]), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(history.main(), 1)

    def test_validation_even_with_matching_digest(self):
        original = self.manifest.read_bytes()
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "invalid"
            for data in [original[:-1], original.replace(b'{"kind"', b'{"x":1,"kind"'),
                         original.replace(b'{"kind"', b'{"kind":"plain","kind"'),
                         b'[]', b'null', b'{"format":"revival-archive-history/1","entries":[]}\n']:
                path.write_bytes(data)
                with self.assertRaisesRegex(ValueError, "Invalid"):
                    history.read_history(path, sha256(data).hexdigest())
