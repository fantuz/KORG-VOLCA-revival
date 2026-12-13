"""Review repeated locations against a third, pre-intervention service record offline."""

import argparse
from collections import Counter
import json
from pathlib import Path
import re
import sys

from librarian import catalog
from . import blocks, evidence, snapshots


FORMAT = "revival-repeat-review/1"
CONTEXT = 64


def _prepare(root, trusted):
    baseline = evidence.pinned(root, trusted)
    records = baseline.get("read_sources", {})
    if len(records) != 2 or any("addressed_blocks" not in r for r in records.values()):
        raise ValueError("This review needs two pinned version 2 source records")
    form = dict(format=FORMAT, baseline_sha256=trusted.lower(), witness_sources_sha256=None,
                pre_intervention=None)
    ambiguous = {}
    for name, expected in baseline["files"].items():
        with (root / "first" / (name + ".bin")).open("rb") as stream:
            data = stream.read(expected["bytes"] + 1)
        if snapshots.digest(data) != expected["sha256"]:
            raise ValueError(f"{name} changed during review")
        repeated = blocks.repeats(baseline["identity"]["model"], name, data)
        width = repeated["window_bytes"]
        groups, ambiguous[name] = [], []
        for group in repeated["groups"]:
            offsets = [item["offset"] for item in group]
            groups.append(dict(offsets=offsets, expected=None))
            # Include adjacent bytes, never the address labels themselves. Equal
            # surroundings leave no distinguishing data in these enlarged windows.
            contexts = {i: data[max(0, i-CONTEXT):i+width+CONTEXT] for i in offsets}
            counts = Counter(contexts.values())
            ambiguous[name].extend(i for i in offsets if counts[contexts[i]] > 1)
        form[name] = dict(independent=None, groups=groups)
    if not any(form[k]["groups"] for k in ambiguous):
        raise ValueError("No aligned repeats to corroborate")
    return baseline, form, ambiguous


def _fields(obj, template):
    if not isinstance(obj, dict) or obj.keys() != template.keys():
        raise ValueError("Check repeat review fields against the template")


def _reference(value, field, gaps, conflicts):
    if value is None:
        gaps.append(field)
    elif value is False:
        conflicts.append(field)
    elif not isinstance(value, str) or not re.fullmatch(r"ref:[a-z0-9][a-z0-9_.-]{0,63}", value):
        raise ValueError(f"{field} needs a private ref:label, null or false")


def _distinct_from_after(root, baseline, witness):
    # A post-service read can reproduce the same defect and cannot serve as
    # independent pre-intervention evidence, even under a different filename.
    after = root / "after"
    if not after.exists() and not after.is_symlink():
        return
    later = evidence.compare_capture(root, baseline, after, require_blocks=True)
    if later["capture"].strip().casefold() == witness["capture"].strip().casefold():
        raise ValueError("The witness reuses the after capture")
    for name in ("main", "panel"):
        if witness["read_sources"]["sessions"][name] == later["read_sources"]["sessions"][name]:
            raise ValueError(f"Reused {name} session in after")
        for filename in (name + ".bin", name + ".hex"):
            path = root / "witness" / filename
            if path.exists() and (after / filename).exists() and path.samefile(after / filename):
                raise ValueError(f"Reused {filename} in after")


def check(root, trusted, report_sha256):
    baseline, template, ambiguous = _prepare(root, trusted)
    folder = root / "witness"
    path = folder / "review.json"
    if path.is_symlink() or not path.is_file():
        raise ValueError("Expected a regular witness/review.json file")
    with path.open("rb") as stream:
        raw = stream.read(catalog.LIMIT + 1)
    if snapshots.digest(raw) != report_sha256.lower():
        raise ValueError("Review SHA-256 differs from the protected record")
    form = catalog.loads(raw)
    _fields(form, template)
    if form["format"] != FORMAT or form["baseline_sha256"] != trusted.lower():
        raise ValueError("Review refers to a different format or baseline")
    if form["pre_intervention"] is not True:
        raise ValueError("Only a documented pre-intervention observation can be a witness")
    witness = evidence.compare_capture(root, baseline, folder, require_blocks=True)
    if form["witness_sources_sha256"] != witness["read_sources"]["sha256"]:
        raise ValueError("Review refers to a different witness source record")
    _distinct_from_after(root, baseline, witness)
    gaps, conflicts = [], []
    groups = {}
    for name, offsets in ambiguous.items():
        part, expected = form[name], template[name]
        _fields(part, expected)
        _reference(part["independent"], name + ".independent", gaps, conflicts)
        rows = part["groups"]
        if not isinstance(rows, list) or len(rows) != len(expected["groups"]):
            raise ValueError(f"Check the number of repeated {name} groups")
        groups[name] = len(rows)
        for row, group in zip(rows, expected["groups"], strict=True):
            _fields(row, group)
            if row["offsets"] != group["offsets"] or any(type(i) is not int for i in row["offsets"]):
                raise ValueError(f"Changed {name} repeat locations")
            label = f"{name}.expected_at_{row['offsets'][0]}"
            _reference(row["expected"], label, gaps, conflicts)
        if offsets:
            gaps.append(name + ".indistinguishable_context")
        if name in witness["differences"]:
            conflicts.append(name + ".bytes")
    return dict(model=baseline["identity"]["model"], groups=groups,
                status="conflicts" if conflicts else "gaps" if gaps else "manual_review",
                ambiguous_offsets=ambiguous, differences=witness["differences"],
                gaps=gaps, conflicts=conflicts, whole_instrument="unverified",
                physical_restore="unverified")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="action", required=True)
    for command in ("template", "check"):
        sub = actions.add_parser(command)
        sub.add_argument("root", type=Path)
        sub.add_argument("--sha256", required=True, help="Protected baseline digest")
        if command == "check":
            sub.add_argument("--report-sha256", required=True, help="Protected review digest")
    args = parser.parse_args(argv)
    try:
        if args.action == "template":
            result = _prepare(args.root, args.sha256)[1]
        else:
            result = check(args.root, args.sha256, args.report_sha256)
        print(json.dumps(result, indent=2))
        return int(args.action == "check" and result["status"] != "manual_review")
    except (OSError, ValueError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
