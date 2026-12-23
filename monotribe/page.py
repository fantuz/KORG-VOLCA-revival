"""Build the single-file player from local source and a CPU-checked demo."""

from hashlib import sha256
import json
from pathlib import Path
from struct import iter_unpack

from firmware import tribe
from . import flux
from .panel import example_project

HERE = Path(__file__).resolve().parent
TARGET = HERE.parent / "docs" / "monotribe.html"


def page():
    demo = example_project()
    program = tribe.assemble()
    data = dict(project=demo, frames=tribe.check(demo, 32), size=len(program),
                ribbon=[word for word, in iter_unpack("<H", flux.assemble())],
                code=[word for word, in iter_unpack("<H", program)],
                digest=sha256(program).hexdigest())
    src = (HERE / "index.html").read_text(encoding="utf-8")
    for name in ("panel.js", "cpu.js", "audio.js", "midi.js", "performance.js",
                 "dub.js", "control.js", "samples.js", "synth.js", "project.js", "studio.js",
                 "rig.js", "ribbon.js", "clock.js", "jitter.js", "ports.js", "scenes.js", "transport.js", "app.js", "style.css", "demo"):
        token = "__" + name + "__"
        if src.count(token) != 1:
            raise ValueError("Missing or repeated page token " + token)
        root = HERE.parent / "workstation" if name in ("samples.js", "synth.js", "project.js") else HERE
        if name == "rig.js":
            root = HERE.parent / "recovery"
        content = (json.dumps(data, separators=(",", ":")).replace("<", "\\u003c")
                   if name == "demo" else (root / name).read_text(encoding="utf-8"))
        if root.name == "workstation":
            # Use the same data validators as Studio in their DOM-free mode.
            # Its sample and patch editors belong only to the workstation.
            content = "(function(document, module, require){\n" + content + "\n})()"
        src = src.replace(token, content)
    return src


if __name__ == "__main__":
    TARGET.write_text(page(), encoding="utf-8", newline="\n")
