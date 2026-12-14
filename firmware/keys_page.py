"""Generate the public Keys comparison from two virtual programs and invented inputs."""

import json
from pathlib import Path

from .keys_variant import MODES, compare, peak_change, resume_window

HERE = Path(__file__).resolve().parent
TARGET = HERE.parent / "docs" / "keys.html"


def session(divisor):
    """Measure the Stop/Continue boundary through the next printed step inclusive."""
    run = compare(divisor)
    run["resume_window"] = list(resume_window(run["phase"]["motion"]))
    for mode in MODES:
        run[mode]["peak_jump"] = peak_change(run[mode]["motion"])
    return run


def page():
    runs = [session(d) for d in (1, 2, 4)]
    text = (HERE / "keys.html").read_text(encoding="utf-8")
    token = "__KEYS_DATA__"
    if text.count(token) != 1:
        raise ValueError("Expected exactly one Keys data block")
    return text.replace(token, json.dumps(runs, separators=(",", ":")).replace("<", "\\u003c"))


if __name__ == "__main__":
    TARGET.write_text(page(), encoding="utf-8", newline="\n")
