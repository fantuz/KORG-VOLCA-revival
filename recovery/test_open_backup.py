"""Cross-check Web Crypto output with a separate reader and synthetic data."""
import hashlib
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
