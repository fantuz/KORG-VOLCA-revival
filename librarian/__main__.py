"""Offline music librarian. Use a private folder for real notes and media."""

import argparse
from pathlib import Path
import sys

from . import exchange
from .catalog import compare, coverage, dumps, loads, pack, read, reopen, verify
from .example import library


def save(path, raw):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as stream:
        stream.write(raw)
    print(f"Created {path}")


def show(draft):
    if draft["format"] == exchange.FORMAT:
        p = draft["studio"]["project"]
        print(f'Studio snapshot · {p["name"]} · {p["bpm"]} BPM · {len(p["scenes"])} scenes')
        for row in exchange.summary(draft):
            print(f'{row["name"]:14} {row["active"]:3} active · {row["hidden"]:3} hidden · {row["locks"]:3} locks')
        print("Written positions across all scenes. No hardware slot or performance evidence.")
        return
    for row in draft["records"]:
        place = row["data"]["slot"] if row["kind"] == "pattern" else ""
        print(f'{row["id"]:14} {row["unit"]:14} {row["kind"]:12} {str(place):8} {row["title"]}')
        for reason in row["missing"]:
            print(f"  Incomplete · {reason}")
    print("Musical records only. Hardware recovery unverified.")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("demo", help="Round-trip a synthetic library in memory")
    for command, paths, help_text in [
        ("example", "output", "Write an editable synthetic draft"),
        ("snapshot", "project output", "Wrap a Studio project in a version 2 library draft"),
        ("project", "index output", "Extract a Studio project from a checked version 2 index"),
        ("pack", "draft output", "Index a draft and fingerprint listed media"),
        ("show", "index", "Check index and display all entries and gaps"),
        ("coverage", "index", "Find missing or ambiguous pattern slots by unit"),
        ("verify", "index", "Check index and compare every listed media file"),
        ("unpack", "index output", "Write an editable copy of the catalog"),
        ("compare", "index other", "List record and media fingerprint changes"),
        ("listen", "index output", "Render the patterns as a private HTML page"),
    ]:
        cmd = commands.add_parser(command, help=help_text)
        for path in paths.split():
            cmd.add_argument(path, type=Path)
        if command in ("pack", "verify"):
            cmd.add_argument("--media", type=Path, help="Folder with original personal media")
    args = parser.parse_args(argv)
    try:
        if args.command == "demo":
            original = library()
            restored = verify(loads(dumps(pack(original))))
            if restored != original:
                raise ValueError("Example round trip failed")
            show(restored)
        elif args.command == "example":
            save(args.output, dumps(library()))
        elif args.command == "snapshot":
            save(args.output, dumps(exchange.snapshot(read(args.project))))
        elif args.command == "pack":
            bundle = pack(read(args.draft), args.media)
            save(args.output, dumps(bundle))
            print("Index SHA-256", bundle["sha256"])
        else:
            bundle = read(args.index)
            if args.command == "verify":
                verify(bundle, args.media)
                print(f'Index OK · {len(bundle["files"])} media files matched. Hardware unverified.')
            elif args.command == "compare":
                changes = list(compare(bundle, read(args.other)))
                for key, fields in changes:
                    print(f"{key} · {fields}")
                if not changes:
                    print("Same records and media fingerprints.")
                return int(bool(changes))
            else:
                draft = reopen(bundle)
                if args.command == "unpack":
                    save(args.output, dumps(draft))
                elif args.command == "project":
                    if draft["format"] != exchange.FORMAT:
                        raise ValueError("Only version 2 libraries contain a full Studio project")
                    save(args.output, dumps(draft["studio"]["project"]))
                elif args.command == "coverage":
                    if draft["format"] == exchange.FORMAT:
                        print("Studio snapshot only. No physical instrument slots recorded.")
                    else:
                        for unit, slots in coverage(draft).items():
                            print(unit, " · ".join(f"{slot} {state}" for slot, state in slots.items()))
                        print("Scores describe transcriptions. Physical recall remains unverified.")
                elif args.command == "listen":
                    from .studio import render
                    save(args.output, render(draft).encode("utf-8"))
                else:
                    show(draft)
                if bundle["files"]:
                    print("Media unchecked. Use verify with --media to compare the originals.")
        return 0
    except (ValueError, OSError, ImportError, RecursionError) as error:
        print(f"Cannot finish · {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
