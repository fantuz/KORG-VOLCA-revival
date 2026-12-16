"""Cross-check Web Crypto output with a separate reader and synthetic data."""
import base64
import contextlib
import hashlib
import io
import json
from unittest.mock import patch
import importlib.util
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from recovery import open_backup


@unittest.skipUnless(shutil.which("node") and importlib.util.find_spec("cryptography"),
                     "Needs Node and the optional cryptography package")
class ProtectedBackupTest(unittest.TestCase):
    def test_inspect_sealed_studio_reports(self):
        script = """
        for(const f of ['workstation/project','recovery/preservation','recovery/rig',
          'recovery/rig_refs','workstation/archive','workstation/inspection']) require('./'+f+'.js')
        ;(async()=>{
          const pass='Private rehearsal 🎧'
          const state=RecoveryRig.fixture(RigReferences)
          async function snapshot(){
            const plain=await RecoveryRig.backup(state,RigReferences)
            const sealed=await StudioArchive.seal(plain,pass)
            const {report}=await StudioInspection.inspect(sealed.data,sealed.pin,pass)
            return {report,bytes:Buffer.from(sealed.data).toString('base64')}
          }
          const original=await snapshot()
          state.format='revival-virtual-rig/2'
          const score=Score.prism()
          score.name='Private song'
          score.meta.artist='Private artist'
          score.automation=[{channel:2,cc:74,points:[[0,99],[48000,11]]}]
          state.studio=JSON.stringify(score)
          const book=state.preservation=Preservation.empty()
          book.manual.kick.alias='private-kick'
          book.manual.kick.note='Private recording'
          book.manual.kick.slots[15]='recorded'
          book.manual.beats.working='partial'
          book.manual.keys.slots[4]='conflict'
          book.manual.bass.slots[2]='partial'
          book.instrumentRecords={
            'bass/3':Preservation.instrumentRecord('bass','private-bass'),
            'kick/16':Preservation.instrumentRecord('kick','private-kick'),
            'beats/live':Preservation.instrumentRecord('beats','private-beats')
          }
          book.instrumentRecords['kick/16'].evidence='Private take'
          book.fmTakes=[Preservation.fmTake('private-fm',7),Preservation.fmTake('private-fm',7)]
          book.bank={format:'revival-fm-slots/1',model:'fm',unit:'private-fm',
            programs:Array(32).fill('f'.repeat(64)),sequences:Array(16).fill(null)}
          book.comparison=structuredClone(book.bank)
          Preservation.setFormat(book)
          process.stdout.write(JSON.stringify([original,await snapshot()]))
        })()
        """
        cases = json.loads(subprocess.check_output(
            ["node", "-e", script], cwd=Path(__file__).resolve().parents[1]))
        phrase = "Private rehearsal 🎧"
        for version, case in enumerate(cases, 1):
            with self.subTest(version=version), tempfile.TemporaryDirectory() as folder:
                data = base64.b64decode(case["bytes"])
                plain = open_backup.unlock(data, phrase)
                report = case["report"]
                self.assertEqual(report["archive"], f"revival-virtual-rig/{version}")
                self.assertEqual(open_backup.inspect_archive(plain), report)
                path = Path(folder, "private-show.vrs")
                path.write_bytes(data)
                digest = hashlib.sha256(data).hexdigest()
                log, err = io.StringIO(), io.StringIO()
                args = ["open_backup.py", str(path), "--inspect", "--sha256", digest]
                with patch("sys.argv", args), patch("sys.stdin.isatty", return_value=True), \
                        patch("getpass.getpass", return_value=phrase), \
                        contextlib.redirect_stdout(log), contextlib.redirect_stderr(err):
                    open_backup.main()
                self.assertEqual(err.getvalue(), "")
                self.assertEqual(log.getvalue(), json.dumps(report, indent=2) + "\n")
                for secret in (phrase, "Private ", "private-", "kick/16", "beats/live", "bass/3",
                               digest, hashlib.sha256(plain).hexdigest(), "f" * 64):
                    self.assertNotIn(secret, log.getvalue())
                self.assertEqual(list(Path(folder).iterdir()), [path])
                self.assertEqual(path.read_bytes(), data)

        state = json.loads(plain)
        project = state["studio"]
        bad_inputs = [
            b"\xff", b"{}", plain[:-1],
            b'{"for\\u006dat":"Private duplicate",' + plain[1:],
            json.dumps(dict(state, studio='{"na\\u006de":"Private duplicate",' + project[1:])).encode(),
            json.dumps(dict(state, studio='{"value":NaN,' + project[1:])).encode(),
        ]
        state["preservation"]["instrumentRecords"]["kick/17"] = {}
        bad_inputs.append(json.dumps(state).encode())
        del state["preservation"]["instrumentRecords"]["kick/17"]
        state["units"]["beats"]["patterns"].pop()
        bad_inputs.append(json.dumps(state).encode())
        for index, invalid in enumerate(bad_inputs):
            with self.subTest(invalid=index), self.assertRaisesRegex(
                    ValueError, "^Unsupported archive contents for inspection\\.$"):
                open_backup.inspect_archive(invalid)

    def test_inspect_errors_are_private_and_read_only(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, "private-show.vrs")
            out = Path(folder, "plaintext.json")
            for index, options in enumerate(([], [], ["--output", str(out)])):
                if index == 1:
                    path.write_bytes(b"Private invalid file")
                args = ["open_backup.py", str(path), "--inspect", *options]
                log, err = io.StringIO(), io.StringIO()
                with patch("sys.argv", args), patch("getpass.getpass") as prompt, \
                        contextlib.redirect_stdout(log), contextlib.redirect_stderr(err), \
                        self.assertRaises(SystemExit) as result:
                    open_backup.main()
                self.assertEqual(result.exception.code, 2)
                prompt.assert_not_called()
                self.assertEqual(log.getvalue(), "")
                self.assertNotIn("private", err.getvalue().lower())
                self.assertFalse(out.exists())
            self.assertEqual(list(Path(folder).iterdir()), [path])
            self.assertEqual(path.read_bytes(), b"Private invalid file")

    def test_migration_readback(self):
        script = """
        for (const file of ['workstation/project','recovery/preservation','recovery/rig',
             'recovery/rig_refs','workstation/archive']) require('./'+file+'.js')
        ;(async()=>{
          const state=RecoveryRig.fixture(RigReferences)
          state.format='revival-virtual-rig/2'
          state.preservation=Preservation.empty()
          state.preservation.manual.keys.note='Practice only'
          const plain=await RecoveryRig.backup(state,RigReferences)
          const old=await StudioArchive.seal(plain,'Original practice')
          const newer=await StudioArchive.migrate(old.data,'Original practice','New practice 🎧')
          process.stdout.write(Buffer.concat([Buffer.from(plain.pin),Buffer.from(old.data),Buffer.from(newer.data)]))
        })()
        """
        buf = subprocess.check_output(["node", "-e", script], cwd=Path(__file__).resolve().parents[1])
        split = 64 + (len(buf) - 64) // 2
        pin, old, new = buf[:64].decode(), buf[64:split], buf[split:]
        first, second = "Original practice", "New practice 🎧"
        self.assertEqual(hashlib.sha256(open_backup.compare_copy(old, first, new, second)).hexdigest(), pin)
        with self.assertRaisesRegex(ValueError, "different encrypted"):
            open_backup.compare_copy(old, first, old, second)
        with self.assertRaisesRegex(ValueError, "different passphrases"):
            open_backup.compare_copy(old, first, new, first)
        with self.assertRaisesRegex(ValueError, "unlock"):
            open_backup.compare_copy(old, first, new[:-1], second)
        with tempfile.TemporaryDirectory() as folder:
            a, b = (Path(folder, name) for name in ("original.vrs", "changed.vrs"))
            a.write_bytes(old)
            b.write_bytes(new)
            args = ["open_backup.py", str(a), "--compare-copy", str(b), "--copy-sha256",
                    hashlib.sha256(new).hexdigest(), "--sha256", hashlib.sha256(old).hexdigest()]
            log = io.StringIO()
            with patch("sys.argv", args), patch("sys.stdin.isatty", return_value=True), \
                    patch("getpass.getpass", side_effect=[first, second]), contextlib.redirect_stdout(log):
                open_backup.main()
            self.assertIn("All decrypted bytes match", log.getvalue())
            self.assertIn(pin, log.getvalue())
            self.assertNotIn("practice", log.getvalue())
            inventory = io.StringIO()
            with patch("sys.argv", args + ["--inspect"]), patch("sys.stdin.isatty", return_value=True), \
                    patch("getpass.getpass", side_effect=[first, second]), contextlib.redirect_stdout(inventory):
                open_backup.main()
            counts = json.loads(inventory.getvalue())
            self.assertEqual(counts["privateData"]["notes"], 1)
            self.assertNotIn("practice", inventory.getvalue().lower())
            self.assertNotIn(pin, inventory.getvalue())
            self.assertCountEqual(Path(folder).iterdir(), [a, b])
            self.assertEqual((a.read_bytes(), b.read_bytes()), (old, new))

    def test_independent_authentication(self):
        js = """
        for (const script of ['workstation/samples','workstation/synth','workstation/project',
             'recovery/preservation','recovery/rig','recovery/rig_refs','workstation/archive'])
          require('./'+script+'.js')
        ;(async()=>{
          const original=await RecoveryRig.backup(RecoveryRig.fixture(RigReferences),RigReferences)
          const sealed=await StudioArchive.seal(original,'practice music 🎼')
          process.stdout.write(Buffer.concat([Buffer.from(original.pin),Buffer.from(sealed.data)]))
        })()
        """
        result = subprocess.check_output(["node", "-e", js], cwd=Path(__file__).resolve().parents[1])
        pin, sealed = result[:64].decode("ascii"), result[64:]
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, "practice.vrs")
            path.write_bytes(sealed)
            self.assertEqual(open_backup.read_sealed(path, hashlib.sha256(sealed).hexdigest()), sealed)
            with self.assertRaisesRegex(ValueError, "mismatch"):
                open_backup.read_sealed(path, "0" * 64)
            with self.assertRaisesRegex(ValueError, "unlock"):
                open_backup.unlock(sealed, "different music")
            with self.assertRaisesRegex(ValueError, "unlock"):
                open_backup.unlock(sealed[:-1], "practice music 🎼")
            plain = open_backup.unlock(sealed, "practice music 🎼")
            self.assertEqual(hashlib.sha256(plain).hexdigest(), pin)
            with self.assertRaises(FileExistsError):
                open_backup.extract(path, plain)
            self.assertEqual(path.read_bytes(), sealed)
            path = path.with_suffix(".private.json")
            open_backup.extract(path, plain)
            self.assertEqual(path.read_bytes(), plain)
