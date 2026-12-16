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


def inspect_archive(plain):
    """Count public categories independently. Full musical validation stays in Studio."""
    profiles = {"bass": 8, "keys": 8, "beats": 8, "kick": 16,
                "fm": 16, "monotribe-a": 1, "monotribe-b": 1}
    states = ("unknown", "recorded", "partial", "conflict")

    def require(ok):
        if not ok:
            raise ValueError("Unsupported archive contents for inspection.")

    def unique(pairs):
        result = dict(pairs)
        require(len(result) == len(pairs))
        return result

    def parse(text, embedded=False):
        # Only the embedded song allows a BOM. Reject Python's non-JSON constants.
        require(isinstance(text, str))
        return json.loads(text[1:] if embedded and text.startswith("\ufeff") else text,
                          object_pairs_hook=unique, parse_constant=lambda _: require(False))

    try:
        require(len(plain) <= LIMIT - 52)
        state = parse(plain.decode("utf-8"))
        version = state["format"]
        require(version in ("revival-virtual-rig/1", "revival-virtual-rig/2"))
        require(isinstance(state["units"], dict) and set(state["units"]) == set(profiles))
        book = state.get("preservation")
        if version.endswith("/1"):
            require(set(state) == {"format", "units", "studio"})
        else:
            require(set(state) == {"format", "units", "studio", "preservation"} and isinstance(book, dict))
        if book is not None:
            require(book["format"] in {f"revival-preservation/{i}" for i in range(1, 5)})
            require(isinstance(book["manual"], dict) and set(book["manual"]) == set(profiles))
        project = parse(state["studio"], embedded=True)
        require(project["format"] == "volca-revival/project-2")
        mix = project["mix"]
        lanes = project.get("automation", [])
        require(isinstance(mix, list) and len(mix) == 23 and all(isinstance(m, dict) for m in mix))
        require(all(isinstance(m[k], dict) for m in mix for k in ("patch", "sample") if k in m))
        require(isinstance(project["scenes"], list) and len(project["scenes"]) == 8)
        require(isinstance(project["chaining"], bool) and isinstance(project["chain"], str)
                and 1 <= len(project["chain"]) <= 256 and set(project["chain"]) <= set("ABCDEFGH"))
        require(isinstance(lanes, list) and len(lanes) <= 32 and
                all(isinstance(lane["points"], list) and lane["points"] for lane in lanes))
        require(sum(len(lane["points"]) for lane in lanes) <= 8192)
        song = dict(scenes=len(project["scenes"]), bars=len(project["chain"]) if project["chaining"] else 1,
                    samples=sum("sample" in m for m in mix), patches=sum("patch" in m for m in mix),
                    lanes=len(lanes), points=sum(len(lane["points"]) for lane in lanes))
        instruments = []
        private = None
        if book is not None:
            records, takes = book.get("instrumentRecords", {}), book.get("fmTakes", [])
            require(isinstance(records, dict) and isinstance(takes, list))
            require(all(isinstance(row["note"], str) and row["working"] in states
                        for row in book["manual"].values()))
            valid_keys = {f"{ident}/{pos}" for ident, slots in profiles.items() if ident != "fm"
                          for pos in (*range(1, slots + 1), "live")}
            require(set(records) <= valid_keys and all(isinstance(r, dict) for r in records.values()))
            require(len(takes) <= 128 and all(type(t["slot"]) is int and 1 <= t["slot"] <= 16 for t in takes))
            synth = any(key.startswith(("bass/", "keys/")) for key in records)
            revision = (4 if synth else 3) if records else (2 if takes else 1)
            require(book["format"] == f"revival-preservation/{revision}")
            require(("instrumentRecords" in book) == bool(records) and ("fmTakes" in book) == bool(takes))
            require(all(book[k] is None or isinstance(book[k], dict) for k in ("report", "bank", "comparison")))
            private = dict(records=len(records), fmTakes=len(takes),
                           notes=sum(bool(row["note"]) for row in book["manual"].values()),
                           report=book["report"] is not None, bank=book["bank"] is not None,
                           comparison=book["comparison"] is not None)
        for ident, slots in profiles.items():
            unit = state["units"][ident]
            require(unit["model"] == ident.split("-")[0] and isinstance(unit["live"], dict)
                    and isinstance(unit["patterns"], list) and len(unit["patterns"]) == slots
                    and all(isinstance(pattern, dict) for pattern in unit["patterns"]))
            row = dict(id=ident, slots=slots, live=True, observations=0, coverage=None)
            if book is not None:
                status = book["manual"][ident]["slots"]
                require(isinstance(status, list) and len(status) == slots and all(s in states for s in status))
                row["coverage"] = {s: status.count(s) for s in states}
                row["observations"] = len(takes) if ident == "fm" else sum(
                    key.startswith(ident + "/") for key in records)
            instruments.append(row)
        return dict(format="revival-archive-inspection/1", archive=version,
                    records=book["format"] if book is not None else None, song=song,
                    instruments=instruments, privateData=private)
    except (KeyError, TypeError, AttributeError, RecursionError, ValueError):
        raise ValueError("Unsupported archive contents for inspection.") from None


def extract(path, plain):
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL |
                           getattr(os, "O_BINARY", 0), 0o600), "wb") as stream:
        stream.write(plain)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("backup", type=Path)
    parser.add_argument("--sha256", help="trusted SHA-256 of the encrypted file")
    output = parser.add_mutually_exclusive_group()
    output.add_argument("--inspect", action="store_true", help="print only a JSON inventory of counts")
    output.add_argument("--output", type=Path, help="write plaintext JSON to a NEW private file")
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
            if not args.inspect:
                print("Both files authenticated. All decrypted bytes match.")
        else:
            plain = unlock(data, getpass.getpass("Studio passphrase: "))
        if args.inspect:
            print(json.dumps(inspect_archive(plain), indent=2))
            return
        if args.output:
            extract(args.output, plain)
        print("Authenticated. Plain JSON SHA-256", hashlib.sha256(plain).hexdigest())
    except ImportError:
        parser.error("Install cryptography with python -m pip install cryptography")
    except (EOFError, KeyboardInterrupt):
        parser.error("Cancelled.")
    except OSError as error:
        # A path or the name of a production archive may itself be sensitive.
        parser.error("Cannot read the encrypted backup." if args.inspect else str(error))
    except ValueError as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
