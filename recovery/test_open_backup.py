"""Cross-check Web Crypto output with a separate reader and synthetic data."""
import contextlib
import hashlib
import io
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
            self.assertCountEqual(Path(folder).iterdir(), [a, b])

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
