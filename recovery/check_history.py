"""Check an ordered Studio backup list and the files supplied with it. No writes."""
import argparse
import getpass
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

if __package__:
    from . import open_backup
else:
    import open_backup

LIMIT = 64
LIST_BYTES = 16384


def read_bounded(path, limit):
    if not path.is_file():
        raise ValueError("Choose regular files.")
    with path.open("rb") as stream:
        data = stream.read(limit + 1)
    if not 0 < len(data) <= limit:
        raise ValueError("Empty or oversized input.")
    return data


def read_history(path, expected, prior=()):
    data = read_bounded(path, LIST_BYTES)
    if sha256(data).hexdigest() != expected.strip().lower():
        raise ValueError("History SHA-256 mismatch.")

    def require(valid):
        if not valid:
            raise ValueError("Invalid backup history.")

    try:
        doc = json.loads(data.decode("utf-8"))
        require(list(doc) == ["format", "entries"] and doc["format"] == "revival-archive-history/1")
        rows = doc["entries"]
        require(isinstance(rows, list) and 0 < len(rows) <= LIMIT)
        seen = set()
        for row in rows:
            require(list(row) == ["kind", "size", "file", "content"])
            require(row["kind"] in ("plain", "encrypted") and type(row["size"]) is int)
            overhead = 0 if row["kind"] == "plain" else 52
            require(overhead < row["size"] <= open_backup.LIMIT - 52 + overhead)
            require(all(re.fullmatch("[0-9a-f]{64}", row[k]) for k in ("file", "content")))
            require((row["file"] == row["content"]) == (overhead == 0))
            require(row["file"] not in seen)
            seen.add(row["file"])
        # The compact UTF-8 representation also excludes duplicate keys and hidden fields.
        require(data == (json.dumps(doc, separators=(",", ":")) + "\n").encode("utf-8"))
    except (ValueError, TypeError, KeyError, RecursionError):
        raise ValueError("Invalid backup history.") from None
    if rows[:len(prior)] != list(prior):
        raise ValueError("History changes or removes an earlier entry.")
    return rows


def verify(rows, paths, prompt=None):
    """Match by digest, independent of filenames and argument order."""
    if not 0 < len(paths) <= 2 * LIMIT:
        raise ValueError("Select between 1 and 128 backup files.")
    index = {entry["file"]: i for i, entry in enumerate(rows)}
    matched = [None] * len(rows)
    extra, duplicates = [], []
    for number, path in enumerate(paths, 1):
        data = read_bounded(path, open_backup.LIMIT)
        pos = index.get(sha256(data).hexdigest())
        if pos is None:
            extra.append(number)
            continue
        entry = rows[pos]
        encrypted = entry["kind"] == "encrypted"
        if len(data) != entry["size"] or data.startswith(b"VRSBKP01") != encrypted:
            raise ValueError("File metadata differs from the history.")
        if matched[pos] is not None:
            duplicates.append(number)
            continue
        if prompt is not None:
            plain = open_backup.unlock(data, prompt(pos + 1)) if encrypted else data
            if sha256(plain).hexdigest() != entry["content"]:
                raise ValueError("Content SHA-256 mismatch.")
            open_backup.inspect_archive(plain)
            del plain
        matched[pos] = number
    missing = [i for i, n in enumerate(matched, 1) if n is None]
    return dict(ok=not (missing or duplicates or extra), matched=matched,
                missing=missing, extra=extra, duplicates=duplicates)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("history", type=Path)
    parser.add_argument("backups", type=Path, nargs="+")
    parser.add_argument("--sha256", required=True, help="separately saved history digest")
    parser.add_argument("--prior", type=Path, help="an earlier list to check as an unchanged prefix")
    parser.add_argument("--prior-sha256", help="separate digest for the earlier list")
    parser.add_argument("--inspect", action="store_true", help="also unlock and check payloads in memory")
    args = parser.parse_args()
    if (args.prior is None) != (args.prior_sha256 is None):
        parser.error("Use --prior and --prior-sha256 together.")

    def prompt(n):
        if not sys.stdin.isatty():
            raise ValueError("Use an interactive terminal to unlock encrypted entries.")
        return getpass.getpass(f"Passphrase for entry {n}: ")

    try:
        prior = read_history(args.prior, args.prior_sha256) if args.prior else ()
        rows = read_history(args.history, args.sha256, prior)
        result = verify(rows, args.backups, prompt if args.inspect else None)
    except OSError:
        parser.error("Unable to read an input file.")
    except ImportError:
        parser.error("Install cryptography for encrypted content inspection.")
    except (EOFError, KeyboardInterrupt):
        parser.error("Cancelled.")
    except ValueError as error:
        parser.error(str(error))
    print(json.dumps(dict(result, inspectionRequested=args.inspect), indent=2))
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
