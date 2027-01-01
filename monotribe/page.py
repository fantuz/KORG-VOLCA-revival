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
SOLO = TARGET.with_name("solo.html")
BASS = TARGET.with_name("bass.html")


def instrument(kind="monotribe"):
    if kind not in ("monotribe", "bass"):
        raise ValueError("Unknown instrument")
    bass = kind == "bass"
    root = HERE.parent / kind
    src = (HERE / "instrument.html").read_text(encoding="utf-8")
    parts = dict(title="VOLCA Bass" if bass else "MONOTRIBE", kind=kind,
                 name="volca bass" if bass else "monotribe",
                 subtitle="Three oscillators &nbsp; / &nbsp; Bass synthesizer" if bass else "Monophonic synthesizer &nbsp; / &nbsp; Rhythm",
                 skin=(root / "instrument.css").read_text(encoding="utf-8") if bass else "",
                 drums="" if bass else "<script>" + (HERE / "audio.js").read_text(encoding="utf-8") + "</script>",
                 other='<a href="solo.html" target="_blank" rel="noopener">MONOTRIBE Solo ↗</a>' if bass else
                       '<a href="bass.html" target="_blank" rel="noopener">VOLCA Bass Solo ↗</a>')
    parts["comparison"] = "" if bass else "<script>" + (HERE / "comparison.js").read_text(encoding="utf-8") + "</script>"
    parts["comparePanel"] = "" if bass else (HERE / "compare.html").read_text(encoding="utf-8")
    for name in ("instrument.css", "clock.js", "solo_keys.js", "instrument.js"):
        parts[name] = (HERE / name).read_text(encoding="utf-8")
    for name in ("voice.js", "rack.html", "playing.html", "pads.html"):
        parts[name] = (root / name).read_text(encoding="utf-8")
    for name, content in parts.items():
        token = "__" + name + "__"
        if src.count(token) != 1:
            raise ValueError("Missing or repeated instrument token " + token)
        src = src.replace(token, content)
    return src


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
    SOLO.write_text(instrument(), encoding="utf-8", newline="\n")
    BASS.write_text(instrument("bass"), encoding="utf-8", newline="\n")
