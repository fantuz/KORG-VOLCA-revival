"""Verify a Studio .vrs backup independently. Requires Python 3 and cryptography."""
import argparse
import getpass
import hashlib
import hmac
import json
import os
from pathlib import Path
import sys

LIMIT = 4 * 1024 * 1024 + 52


def read_sealed(path, expected=None):
    with path.open("rb") as stream:
        data = stream.read(LIMIT + 1)
    if not 52 < len(data) <= LIMIT or not data.startswith(b"VRSBKP01"):
        raise ValueError("Invalid or unsupported encrypted backup.")
    if expected is not None and (not expected.isascii() or not hmac.compare_digest(
            hashlib.sha256(data).hexdigest(), expected.lower())):
        raise ValueError("Encrypted file SHA-256 mismatch.")
    return data


def unlock(data, phrase):
    from cryptography.exceptions import InvalidTag
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    key = hashlib.pbkdf2_hmac("sha256", phrase.encode("utf-8"), data[8:24], 600000, 32)
    try:
        plain = AESGCM(key).decrypt(data[24:36], data[36:], data[:36])
    except InvalidTag:
        raise ValueError("Cannot unlock. Check the passphrase and file integrity.") from None
    try:
        rig = json.loads(plain.decode("utf-8"))
    except (ValueError, RecursionError):
        raise ValueError("The authenticated payload is not a Studio backup.") from None
    if not isinstance(rig, dict) or rig.get("format") not in (
            "revival-virtual-rig/1", "revival-virtual-rig/2"):
        raise ValueError("Unsupported Studio archive.")
    return plain


def compare_copy(original, current, copied, replacement):
    """Authenticate both files and compare the entire original payload, byte for byte."""
    if original == copied:
        raise ValueError("Choose two different encrypted files.")
    if current == replacement:
        raise ValueError("Use different passphrases to verify migration.")
    plain = unlock(original, current)
    if not hmac.compare_digest(plain, unlock(copied, replacement)):
        raise ValueError("The authenticated contents differ.")
    return plain


def extract(path, plain):
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL |
                           getattr(os, "O_BINARY", 0), 0o600), "wb") as stream:
        stream.write(plain)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("backup", type=Path)
    parser.add_argument("--sha256", help="trusted SHA-256 of the encrypted file")
    parser.add_argument("--output", type=Path, help="write plaintext JSON to a NEW private file")
    parser.add_argument("--compare-copy", type=Path, help="verify a migrated .vrs file against the original")
    parser.add_argument("--copy-sha256", help="trusted SHA-256 of the migrated file")
    args = parser.parse_args()
    if args.copy_sha256 and not args.compare_copy:
        parser.error("--copy-sha256 requires --compare-copy")
    try:
        data = read_sealed(args.backup, args.sha256)
        if not sys.stdin.isatty():
            raise ValueError("Use an interactive terminal for the passphrase.")
        if args.compare_copy:
            copied = read_sealed(args.compare_copy, args.copy_sha256)
            plain = compare_copy(data, getpass.getpass("Original passphrase: "), copied,
                                 getpass.getpass("New passphrase: "))
            print("Both files authenticated. All decrypted bytes match.")
        else:
            plain = unlock(data, getpass.getpass("Studio passphrase: "))
        if args.output:
            extract(args.output, plain)
        print("Authenticated. Plain JSON SHA-256", hashlib.sha256(plain).hexdigest())
    except ImportError:
        parser.error("Install cryptography with python -m pip install cryptography")
    except (EOFError, KeyboardInterrupt):
        parser.error("Cancelled.")
    except (ValueError, OSError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
