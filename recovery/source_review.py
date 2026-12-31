"""Reproduce the scoped Bass comparison and assess partial replay records offline."""

import argparse
from hashlib import sha256
import json
import re

# REWORKD build-reworkd.mjs at f3d935b3. This is a decoded image slice,
# never a WAV digest, installed controller read or per-unit calibration.
BASS_COMPONENT = "de7d3bdcf3965cc812f28e4545771031ca6d62ea7cf6b199e62d62e5204a703c"


def bass_component(first, second):
    if first != second or len(first[0]) != 65536:
        raise ValueError("Expected two agreeing Bass 1.02 readers")
    digest = sha256(first[0][57344:65536]).hexdigest()
    return {"model": "bass", "version": "1.02", "layer": "decoded component",
            "offset": 57344, "length": 8192, "matches_reference": digest == BASS_COMPONENT,
            "outside_component_bytes": len(first[0]) - 8192, "full_wav_match": "unconfirmed",
            "physical_restore": "unverified"}


# Model only the reported extensions. A match is scoped to listed records.
SCOPES = {
    # Comparing the working sequence does not check saved memories.
    "keys-session": ("working", *(f"slot-{i}" for i in range(1, 9))),
    "bass-session": ("working", *(f"slot-{i}" for i in range(1, 9))),
    "monotribe-session": ("working", "saved", "startup-setting", "startup-sequence"),
    "beats-session": ("working", *(f"slot-{i}" for i in range(1, 9)),
                      "stutter-time", "stutter-depth", "pcm-speed", "startup-sequence"),
    "kick-session": ("working", *(f"slot-{i}" for i in range(1, 17)),
                     "motion", "swing", "tempo", "volume", "startup-sequence"),
    "fm-original-session": ("working", *(f"slot-{i}" for i in range(1, 17)),
                            *(f"program-{i}" for i in range(1, 33)), "sequence-links", "startup-sequence"),
    "acidtribe-v37": ("song", "ribbon", *(f"page-{i}" for i in range(1, 9))),
    # Logical evidence roles, independent of their storage in the song.
    "acidtribe-v43": ("song", "ribbon", *(f"page-{i}" for i in range(1, 9)),
                      "chain", "edit-selection", "clock-multiplier"),
    # Separate evidence for a reported audio delivery, startup, musical
    # state and subsequent return to stock. These are observation labels.
    "acidtribe-v43-audio": ("first-stage", "second-stage", "startup", "song", "ribbon", "stock-return"),
    "stromboli-1.31.9-test": ("program", "pattern", "program-extension", "pattern-extension"),
}


def compare_records(model, before, after):
    """Compare named digest observations from one unit without inspecting any user files."""
    roles = SCOPES[model]
    problems = {}
    for data in (before, after):
        if not isinstance(data, dict) or set(data) != {"unit", "records"} or data["unit"] not in ("A", "B"):
            raise ValueError("Identify the source unit")
        if not isinstance(data["records"], dict) or not data["records"].keys() <= set(roles):
            raise ValueError("Unknown record")
        for row in data["records"].values():
            if (not isinstance(row, dict) or set(row) != {"observed", "digest"}
                    or type(row["observed"]) is not bool or not isinstance(row["digest"], str)
                    or not re.fullmatch("[0-9a-f]{64}", row["digest"])):
                raise ValueError("Expected explicit observation and digest")
    if before["unit"] != after["unit"]:
        raise ValueError("Use the same unit for each comparison")
    for role in roles:
        a, b = (d["records"].get(role) for d in (before, after))
        if not a or not a["observed"]:
            problems[role] = "baseline unknown"
        elif not b:
            problems[role] = "missing"
        elif not b["observed"]:
            problems[role] = "unobserved or default"
        elif b["digest"] != a["digest"]:
            problems[role] = "changed"
    return dict(scope=model, unit=before["unit"], exceptions=problems,
                listed_records_match=not problems, physical_restore="unverified")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["bass", "demo"])
    if parser.parse_args().command == "bass":
        from .check_signals import decoded, payload
        from .second_reader import read
        wav = payload("bass")
        result = bass_component(read("bass", wav), decoded("bass", wav))
        print(json.dumps(result, indent=2))
        return int(not result["matches_reference"])
    for model, roles in SCOPES.items():
        rows = {r: dict(digest=sha256(r.encode()).hexdigest(), observed=True) for r in roles}
        baseline = dict(unit="A", records=rows)
        if model in ("keys-session", "bass-session"):
            copy = dict(rows, working=dict(observed=True, digest=sha256(b"cleared").hexdigest()))
        elif model == "monotribe-session":
            copy = {r: rows[r] for r in ("working", "startup-sequence")}
        elif model.endswith("-session"):
            copy = {r: row for r, row in rows.items() if r.startswith("slot-")}
        elif model == "acidtribe-v37":
            copy = dict(song=rows["song"], ribbon=dict(rows["ribbon"], observed=False))
            copy["page-1"] = rows["page-1"]
        elif model == "acidtribe-v43":
            # A visible edit page can stay fixed while the chain advances.
            copy = dict(rows)
            copy["edit-selection"] = dict(rows["edit-selection"], observed=False)
            copy["clock-multiplier"] = dict(digest=sha256(b"other rate").hexdigest(), observed=True)
        elif model == "acidtribe-v43-audio":
            copy = {r: rows[r] for r in ("second-stage", "startup")}
        else:
            copy = {r: dict(row, observed=not r.endswith("-extension")) for r, row in rows.items()}
        print(json.dumps(compare_records(model, baseline, dict(unit="A", records=copy)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
