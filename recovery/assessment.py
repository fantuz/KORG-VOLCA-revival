"""Review private Bass or Keys evidence offline. Never authorizes a device operation."""

import argparse
import json
from pathlib import Path
import re
import sys

from librarian import catalog
from . import corroborate, evidence


FORMAT = "revival-review/1"
MODELS = ("bass", "keys")


def template(model, unit):
    if (model not in MODELS or type(unit) is not str
            or not re.fullmatch("[a-z0-9][a-z0-9_-]{0,47}", unit)):
        raise ValueError("Use bass or keys and the exact lowercase library unit alias")
    config = "globals tuning panel_trim protection storage_map"
    if model == "keys":
        config += " product_information"
    musical = "vcos_grouping_slides" if model == "bass" else "chords_flux_motion_delay"
    return dict(
        format=FORMAT, model=model, unit=unit, revision=None, library_sha256=None,
        identity=dict.fromkeys("main_board panel_board both_versions midi_mod".split()),
        acquisition=dict.fromkeys("provider_scope no_auto_erase uncached_reads "
                                  "main_access panel_access spare_trial".split()),
        configuration=dict.fromkeys(config.split()),
        independence=dict.fromkeys("failed_sync original_boards repair_without_updater "
                                   "readback_before_start".split()),
        cold_starts=[dict(report=None, slots=[None] * 8, checks=dict.fromkeys(
            ("both_versions panel settings pitch transport sync midi_out " + musical).split()))
            for _ in range(2)])


def _fields(obj, expected):
    if type(obj) is not dict or obj.keys() != expected.keys():
        raise ValueError("Expected exactly " + ", ".join(expected))


def _references(key, values, expected, gaps, failures):
    _fields(values, expected)
    for name, value in values.items():
        item = key + "." + name
        if value is None:
            gaps.append(item)
        elif value is False:
            failures.append(item)
        elif type(value) is not str or not re.fullmatch("ref:[a-z0-9][a-z0-9_.-]{0,63}", value):
            raise ValueError(f"{item} needs a ref:label, false or null")


def _music(case, bundle, media, gaps):
    if bundle is None:
        if media is not None:
            raise ValueError("Supply --library with --media")
        gaps.append("music.library")
        return {}
    library = catalog.verify(bundle, media)
    unit = case["unit"]
    rows = [row for row in library["records"] if row["unit"] == unit]
    if not rows or rows[0]["model"] != case["model"]:
        raise ValueError("Library does not contain this unit and model")
    if case["library_sha256"] is None:
        gaps.append("music.protected_digest")
    elif case["library_sha256"] != bundle["sha256"]:
        raise ValueError("Library differs from the protected digest")
    # A complete performance links a same-unit program and pattern under catalog.validate.
    audio = {row["data"]["pattern"] for row in rows if row["kind"] == "performance"
             and not row["missing"] and "audio" in row["media"]}
    heard = {row["data"]["slot"] for row in rows if row["id"] in audio}
    result = {}
    for slot, status in catalog.coverage(library)[unit].items():
        if status == "scored":
            status = "score_and_audio" if slot in heard else "score_only"
        result[str(slot)] = status
        if status != "score_and_audio":
            gaps.append(f"music.{slot}.{status}")
    return result


def _strict_review(exports, trusted, baseline, report_sha256, gaps, failures):
    """Check provenance in addition to file equality, including before service."""
    # pinned() has validated every available record. compare_capture() rejects
    # a missing source record or a change of source format at readback.
    records = baseline.get("read_sources", {})
    if not records:
        provenance = "unverified"
        gaps.append("flash.read_sources")
    elif not all("addressed_blocks" in record for record in records.values()):
        provenance = "ranges_only"
        gaps.append("flash.addressed_blocks")
    else:
        provenance = "addressed_blocks"

    scan = evidence.repeats(exports, trusted)
    groups = {part: len(detail["groups"])
              for part, detail in scan["baseline_repeats"].items()}
    if not any(groups.values()):
        if report_sha256 is not None:
            raise ValueError("Supplied repeat review does not apply to this baseline")
        witness = "not_required"
    elif report_sha256 is None:
        witness = "unverified"
        gaps.append("flash.repeats.witness")
    else:
        result = corroborate.check(exports, trusted, report_sha256)
        witness = result["status"]
        gaps.extend("flash.repeats." + field for field in result["gaps"])
        failures.extend("flash.repeats." + field for field in result["conflicts"])
    return dict(provenance=provenance, repeat_groups=groups, witness=witness)


def _flash(case, exports, trusted, gaps, failures, strict, report_sha256):
    if (exports is None) != (trusted is None):
        raise ValueError("Use --exports and --sha256 together")
    states = dict(main="unknown", panel="unknown")
    if exports is None:
        if report_sha256 is not None:
            raise ValueError("A repeat review needs --exports and --sha256")
        gaps.extend(("flash.main", "flash.panel"))
        return states, dict(provenance="unverified", repeat_groups=None, witness="unverified")
    baseline = evidence.pinned(exports, trusted)
    if any(case[k] != baseline["identity"][k] for k in ("model", "unit", "revision")):
        raise ValueError("Capture model, alias or revision does not match the case")
    after = (exports / "after").exists()
    if after:
        result = evidence.compare_capture(exports, baseline, exports / "after")
    for part in states:
        if not after:
            states[part] = "baseline_only"
            gaps.append(f"flash.{part}.after")
        elif part in result["differences"]:
            states[part] = "different"
            failures.append(f"flash.{part}")
        else:
            states[part] = "matched"
    review = (_strict_review(exports, trusted, baseline, report_sha256, gaps, failures)
              if strict else None)
    return states, review


def assess(case, *, bundle=None, media=None, exports=None, trusted=None,
           strict=False, report_sha256=None):
    if report_sha256 is not None and not strict:
        raise ValueError("Use --report-sha256 only with --strict")
    if type(case) is not dict or case.get("format") != FORMAT:
        raise ValueError(f"Expected {FORMAT}")
    blank = template(case.get("model"), case.get("unit"))
    _fields(case, blank)
    gaps, failures = [], []
    revision = case["revision"]
    if revision is None:
        gaps.append("identity.revision")
    elif type(revision) is not str or not revision.strip() or not revision.isprintable():
        raise ValueError("Use the exact board revision string or null")
    pin = case["library_sha256"]
    if pin is not None and (type(pin) is not str or not re.fullmatch("[a-f0-9]{64}", pin)):
        raise ValueError("Expected a library SHA-256 or null")
    for group in ("identity", "acquisition", "configuration", "independence"):
        _references(group, case[group], blank[group], gaps, failures)
    starts = case["cold_starts"]
    if type(starts) is not list or len(starts) != 2:
        raise ValueError("Keep two cold start records, using null for missing evidence")
    for i, start in enumerate(starts, 1):
        key = f"start{i}"
        schema = blank["cold_starts"][0]
        _fields(start, schema)
        _references(key, {"report": start["report"]}, {"report": None}, gaps, failures)
        _references(key, start["checks"], schema["checks"], gaps, failures)
        if type(start["slots"]) is not list or len(start["slots"]) != 8:
            raise ValueError("Record slots 1 through 8 separately")
        for slot, value in enumerate(start["slots"], 1):
            if value is None:
                gaps.append(f"{key}.slot{slot}")
            elif value == "changed":
                failures.append(f"{key}.slot{slot}")
            elif value != "match":
                raise ValueError("Slots must be match, changed or null")
    if starts[0]["report"] and starts[0]["report"] == starts[1]["report"]:
        raise ValueError("Cold starts require distinct reports")
    flash, review = _flash(case, exports, trusted, gaps, failures, strict, report_sha256)
    music = _music(case, bundle, media, gaps)
    status = "conflicts" if failures else "gaps" if gaps else "manual_review"
    result = dict(model=case["model"], unit=case["unit"], status=status,
                  ordinary_flash=flash, music=music, gaps=gaps, failures=failures,
                  physical_restore="unverified", whole_instrument="unverified")
    if strict:
        result["strict_review"] = review
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("demo")
    blank = commands.add_parser("template")
    blank.add_argument("model", choices=MODELS)
    blank.add_argument("unit")
    check = commands.add_parser("check")
    check.add_argument("case", type=Path)
    for option in ("library", "media", "exports"):
        check.add_argument("--" + option, type=Path)
    check.add_argument("--sha256")
    check.add_argument("--strict", action="store_true",
                       help="Require source ranges and addressed blocks, review aligned repeats")
    check.add_argument("--report-sha256", help="Protected witness review digest for aligned repeats")
    args = parser.parse_args(argv)
    try:
        if args.action == "template":
            result = template(args.model, args.unit)
        elif args.action == "demo":
            from librarian.example import library
            bundle = catalog.pack(library())
            for model in MODELS:
                report = assess(template(model, model + "-1"), bundle=bundle)
                print(model, "synthetic", report["status"], report["music"])
            print("No device accessed. Physical restoration unverified.")
            return 0
        else:
            bundle = catalog.read(args.library) if args.library else None
            result = assess(catalog.read(args.case), bundle=bundle, media=args.media,
                            exports=args.exports, trusted=args.sha256,
                            strict=args.strict, report_sha256=args.report_sha256)
        print(json.dumps(result, indent=2))
        return int(args.action == "check" and result["status"] != "manual_review")
    except (ValueError, OSError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
