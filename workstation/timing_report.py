"""Build the offline-capable Pages timing chart from checked-in recordings."""

import json
from pathlib import Path
from statistics import median

HERE = Path(__file__).parent
DEST = HERE.parent / "docs" / "timing.html"


def records():
    for version in ("1.5", "1.6", "1.7", "1.8"):
        for line in (HERE / f"results-{version}.jsonl").read_text(encoding="utf8").splitlines():
            row = json.loads(line)
            if row.get("job"):
                yield "hosted", version, row
    for line in (HERE / "comparison-1.8.jsonl").read_text(encoding="utf8").splitlines():
        row = json.loads(line)
        yield "gap" if row.get("gapMs") else "local", row["studio"], row


def summarize():
    groups = {}
    for source, version, row in records():
        pair = "stage" if "stage" in row else "live"
        load = row.get("workload", "reference")
        app = {"electron": "Desktop", "chromium": "Chromium", "msedge": "Edge"}[row["browser"]]
        host = row["host"] if source == "hosted" else app
        for mode in ("balanced", pair):
            key = source, version, host, app, load, pair, mode
            groups.setdefault(key, []).append(row[mode])
    out = []
    for (source, version, host, app, load, pair, mode), trials in sorted(groups.items()):
        good = [t for t in trials if t["status"] == "ok"]
        def metric(key, aggregate=max):
            values = [t[key] for t in good if t.get(key) is not None]
            return round(aggregate(values), 3) if values else None
        def total(key):
            return sum(t.get(key, 0) for t in trials)
        out.append(dict(source=source, version=version, host=host, app=app, load=load,
                        pair=pair, mode=mode, good=len(good), trials=len(trials),
                        deviation=metric("maxResidualMs"), offset=metric("medianOffsetMs", median),
                        gap=metric("maxGapMs"), late=total("late"), steps=total("steps"),
                        attacks=total("attacks"), restarts=total("restarts")))
    return out


def render():
    template = (HERE / "timing_report.html").read_text(encoding="utf8")
    rows = json.dumps(summarize(), separators=(",", ":"), allow_nan=False).replace("<", r"\u003c")
    assert template.count("/*MEASUREMENTS*/[]") == 1
    return template.replace("/*MEASUREMENTS*/[]", rows)


if __name__ == "__main__":
    DEST.write_text(render(), encoding="utf8", newline="\n")
