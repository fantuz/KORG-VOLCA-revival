"""Compare provider proposals with one private Bass or Keys case, offline."""

import argparse
import json
from pathlib import Path
import re
import sys

from librarian import catalog
from . import assessment, snapshots


FORMAT = "revival-offer/1"


def template(model, provider):
    if (model not in assessment.MODELS or type(provider) is not str
            or not re.fullmatch("[a-z0-9][a-z0-9_-]{0,47}", provider)):
        raise ValueError("Use bass or keys and a lowercase provider alias")
    checks = ("written_scope modified_midi_out stop_without_erase two_uncached_exports "
              "spare_demonstration user_music_and_settings calibration_and_trim "
              "unchanged_protection preboot_comparison two_cold_starts")
    if model == "keys":
        checks += " product_information"
    return dict(format=FORMAT, model=model, provider=provider, revision=None, method=None,
                evidence=dict.fromkeys(checks.split()),
                main=dict(chip=None, export=[], readback=[], restore_reference=None),
                panel=dict(chip=None, export=[], readback=[], restore_reference=None))


def uncovered(ranges, size):
    """Return omitted [offset, length] pairs. Reject overlap instead of adding lengths."""
    if type(ranges) is not list:
        raise ValueError("Supply a list of [offset, byte count] pairs")
    for pair in ranges:
        if (type(pair) is not list or len(pair) != 2 or any(type(n) is not int for n in pair)
                or pair[0] < 0 or pair[1] < 1 or sum(pair) > size):
            raise ValueError(f"Range outside ordinary file of {size} bytes or invalid pair")
    gaps = []
    end = 0
    for start, count in sorted(ranges):
        if start < end:
            raise ValueError("Overlapping ranges within one file and stage")
        if start > end:
            gaps.append([end, start - end])
        end = start + count
    if end < size:
        gaps.append([end, size - end])
    return gaps


def compare(case, offers):
    """Assess each proposal in isolation. Never pool two providers' coverage."""
    # Reuse case validation. A proposal review precedes service and needs no exports.
    review = assessment.assess(case)
    model = case["model"]
    main, panel, sizes = snapshots.PROFILES[model]
    results = {}
    for offer in offers:
        if type(offer) is not dict or offer.get("format") != FORMAT or offer.get("model") != model:
            raise ValueError("Offer format or model differs from case")
        provider = offer.get("provider")
        blank = template(model, provider)
        assessment._fields(offer, blank)
        if provider in results:
            raise ValueError("Keep a distinct alias for each proposal")
        gaps = [key for key in review["gaps"] if key.startswith("identity.")]
        conflicts = ["case." + key for key in review["failures"]]
        revision = offer["revision"]
        if revision is not None and (type(revision) is not str or not revision.strip()):
            raise ValueError("Supply an exact board revision or null")
        if revision is None:
            gaps.append("offer.revision")
        elif case["revision"] is not None and revision != case["revision"]:
            conflicts.append("offer.revision")
        method = offer["method"]
        if method is None:
            gaps.append("method")
        elif method in ("sync", "replacement"):
            conflicts.append("method." + method)
        elif method != "independent":
            raise ValueError("Expected independent, sync, replacement or null")
        assessment._references("offer", offer["evidence"], blank["evidence"], gaps, conflicts)
        omitted = {}
        for name, chip, size in (("main", main, sum(sizes) * 1024), ("panel", panel, 8192)):
            part = offer[name]
            assessment._fields(part, blank[name])
            if part["chip"] is None:
                gaps.append(name + ".chip")
            elif type(part["chip"]) is not str or not part["chip"].strip():
                raise ValueError("Supply a chip name or null")
            elif part["chip"] != chip:
                conflicts.append(name + ".chip")
            assessment._references(name, {"restore_reference": part["restore_reference"]},
                                   {"restore_reference": None}, gaps, conflicts)
            for stage in ("export", "readback"):
                missing = uncovered(part[stage], size)
                if missing:
                    key = name + "." + stage
                    gaps.append(key)
                    omitted[key] = missing
        status = "conflicts" if conflicts else "gaps" if gaps else "manual_review"
        results[provider] = dict(status=status, gaps=gaps, conflicts=conflicts,
                                 omitted=omitted, physical_restore="unverified")
    if not results:
        raise ValueError("At least one offer is required")
    return results


def demo():
    for model in assessment.MODELS:
        case = assessment.template(model, model + "-1")
        a, b = (template(model, alias) for alias in ("main-only", "panel-only"))
        a["main"]["export"] = [[0, sum(snapshots.PROFILES[model][2]) * 1024]]
        b["panel"]["export"] = [[0, 8192]]
        for alias, result in compare(case, [a, b]).items():
            print(model, alias, result["status"], "omitted", result["omitted"])
    print("Invented offers only. Independent restoration unverified.")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("demo")
    draft = commands.add_parser("template")
    draft.add_argument("model", choices=assessment.MODELS)
    draft.add_argument("provider")
    check = commands.add_parser("compare")
    check.add_argument("case", type=Path)
    check.add_argument("offers", type=Path, nargs="+")
    args = parser.parse_args(argv)
    try:
        if args.action == "demo":
            demo()
            return 0
        if args.action == "template":
            print(json.dumps(template(args.model, args.provider), indent=2))
            return 0
        reports = compare(catalog.read(args.case), [catalog.read(p) for p in args.offers])
        print(json.dumps(reports, indent=2))
        return int(any(report["status"] != "manual_review" for report in reports.values()))
    except (ValueError, OSError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
