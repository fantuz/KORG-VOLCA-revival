"""Generate the public Keys comparison from three virtual programs and invented inputs."""

import json
from pathlib import Path

from .keys_variant import CASES, compare

HERE = Path(__file__).resolve().parent
TARGET = HERE.parent / "docs" / "keys.html"


def session(divisor, case="single"):
    return compare(divisor, case)


def page():
    runs = [session(d, case) for case in CASES for d in (1, 2, 4)]
    text = (HERE / "keys.html").read_text(encoding="utf-8")
    token = "__KEYS_DATA__"
    if text.count(token) != 1:
        raise ValueError("Expected exactly one Keys data block")
    return text.replace(token, json.dumps(runs, separators=(",", ":")).replace("<", "\\u003c"))


if __name__ == "__main__":
    TARGET.write_text(page(), encoding="utf-8", newline="\n")
