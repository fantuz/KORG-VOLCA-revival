"""Compare a published SHA-256 with one catalog layer, offline and without opening files named by users."""

import argparse
from datetime import date
import json
import re
import sys
from urllib.parse import urlsplit

from .verify import ROOT


def _catalog():
    return json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))["packages"]


def _package(packages, model, version):
    found = [p for p in packages if p["model"] == model and p["version"] == version]
    if len(found) != 1:
        raise ValueError("Expected a single catalog release for this exact model and version")
    return found[0]


def _artifact(package, layer, filename):
    if layer not in ("package", "payload"):
        raise ValueError("Choose package or payload")
    files = [package] if layer == "package" else package["payloads"]
    matches = [item for item in files if item["name"] == filename]
    if len(matches) != 1:
        raise ValueError("No unique match at that layer. Check filename, case and ZIP member path")
    return matches[0]


def compare(packages, model, version, layer, filename, digest):
    """Compare only like-for-like artifacts, even for multi-part releases."""
    if not isinstance(digest, str) or not re.fullmatch(r"[a-fA-F0-9]{64}", digest):
        raise ValueError("Expected a full 64-digit hexadecimal SHA-256")
    package = _package(packages, model, version)
    target = _artifact(package, layer, filename)
    if digest.lower() == target["sha256"]:
        return "matches_catalog"
    # The same hash at another layer is a labeling error worth distinguishing.
    if any(digest.lower() == f["sha256"] for f in [package, *package["payloads"]]):
        return "other_artifact"
    return "conflict"


def report(packages, register):
    if register["format"] != "volca-source-observations/1" or not register["reviews"]:
        raise ValueError("Expected public source observations")
    seen = set()
    rows = []
    for item in register["reviews"]:
        model, version, name = item["model"], item["version"], item["member"]
        package = _package(packages, model, version)
        artifact = _artifact(package, "payload", name)
        key = (model, version, name)
        if key in seen or item["support"] != package["source"]:
            raise ValueError("Duplicate review or changed KORG source")
        seen.add(key)
        if date.fromisoformat(item["released"]) > date.fromisoformat(item["reviewed"]):
            raise ValueError("Review precedes release")
        results, sources = [], set()
        for entry in item["observations"]:
            url = urlsplit(entry["source"])
            if (url.scheme != "https" or not url.hostname or url.username is not None
                    or entry["source"] in sources or entry["source"] == item["support"]):
                raise ValueError("Supply one separate public reference per observation")
            sources.add(entry["source"])
            if (entry["layer"], entry["file"]) != ("payload", name):
                raise ValueError("Observation refers to a different layer or member")
            if not (date.fromisoformat(item["released"]) <= date.fromisoformat(entry["reviewed"])
                    <= date.fromisoformat(item["reviewed"])):
                raise ValueError("Observation date falls outside this review")
            results.append(compare(packages, model, version, "payload", name, entry["sha256"]))
        outcome = ("unresolved" if not results else "published_match"
                   if all(r == "matches_catalog" for r in results) else "review_conflict")
        rows.append(dict(model=model, version=version, file=name, reviewed=item["reviewed"],
                         local_sha256=artifact["sha256"], published=outcome,
                         references=sorted(sources)))
    return rows


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    commands.add_parser("report", help="Check the public source register against the offline catalog")
    check = commands.add_parser("compare", help="Compare a quoted digest, without fetching a URL")
    for name in ("model", "version", "layer", "filename", "sha256"):
        check.add_argument(name)
    args = cli.parse_args(argv)
    try:
        if args.action == "report":
            register = json.loads((ROOT / "fingerprints.json").read_text(encoding="utf-8"))
            rows = report(_catalog(), register)
            print(json.dumps(rows, indent=2))
            return int(any(row["published"] == "review_conflict" for row in rows))
        outcome = compare(_catalog(), args.model, args.version, args.layer, args.filename, args.sha256)
        print(outcome)
        return int(outcome != "matches_catalog")
    except (OSError, ValueError, TypeError, KeyError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
