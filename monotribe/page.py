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
KEYS = TARGET.with_name("keys-solo.html")
BEATS = TARGET.with_name("beats.html")


def finish(src, before):
    skin = (HERE / "finish.css").read_text(encoding="utf-8")
    code = (HERE / "finish.js").read_text(encoding="utf-8")
    button = '<button type="button" id="tribeYellow" aria-pressed="false">V2 Yellow</button>'
    return (src.replace(before, button + before, 1)
            .replace("</style>", skin + "</style>", 1)
            .replace("</body>", "<script>" + code + "</script></body>"))


def instrument(kind="monotribe"):
    if kind not in ("monotribe", "bass", "keys", "beats"):
        raise ValueError("Unknown instrument")
    volca = kind != "monotribe"
    root = HERE.parent / kind
    src = (HERE / "instrument.html").read_text(encoding="utf-8")
    instruments = {
        "monotribe": ("MONOTRIBE", "solo.html", "Monophonic synthesizer &nbsp; / &nbsp; Rhythm"),
        "bass": ("VOLCA Bass", "bass.html", "Three oscillators &nbsp; / &nbsp; Bass synthesizer"),
        "beats": ("VOLCA Beats", "beats.html", "Ten parts &nbsp; / &nbsp; Rhythm machine"),
        "keys": ("VOLCA Keys", "keys-solo.html", "Three voices &nbsp; / &nbsp; Polyphonic synthesizer"),
    }
    title, _, subtitle = instruments[kind]
    parts = dict(title=title, kind=kind, name=title.lower(), subtitle=subtitle,
                 skin=(root / "instrument.css").read_text(encoding="utf-8") if volca else "",
                 drums="" if volca else "<script>" + (HERE / "audio.js").read_text(encoding="utf-8") + "</script>",
                 other="".join(f'<a href="{url}" target="_blank" rel="noopener">{label} Solo ↗</a>'
                               for k, (label, url, _) in instruments.items() if k != kind))
    for label, url in (("FM", "fm-solo.html"), ("Kick", "kick-solo.html"), ("NuBass", "nubass.html"), ("Drum", "drum.html")):
        parts["other"] += f'<a href="{url}" target="_blank" rel="noopener">{label} Solo ↗</a>'
    parts["comparison"] = "" if volca else "<script>" + (HERE / "comparison.js").read_text(encoding="utf-8") + "</script>"
    parts["comparePanel"] = "" if volca else (HERE / "compare.html").read_text(encoding="utf-8")
    if kind == "keys":
        src = src.replace('  <div class="playing">', (root / "capture.html").read_text(encoding="utf-8")
                          + '  <div class="playing">')
    for name in ("instrument.css", "clock.js", "midi_watch.js", "solo_keys.js", "instrument.js"):
        parts[name] = (HERE / name).read_text(encoding="utf-8")
    parts["instrument.css"] += (HERE / "controllers.css").read_text(encoding="utf-8")
    parts["midi_watch.js"] += "\n;" + (HERE / "controllers.js").read_text(encoding="utf-8")
    for name in ("voice.js", "rack.html", "playing.html", "pads.html"):
        parts[name] = (root / name).read_text(encoding="utf-8")
    if kind == "beats":
        src = (src[:src.index('  <div class="playing">')] + '__pads.html__\n'
               + src[src.index('</section>\n<div class="routing">'):])
        src = src.replace("Patch <select", "Kit <select").replace("Play with the keyboard, mouse or touch.", "Tap a pad or press A to ; for drums.")
        parts["instrument.js"] = (root / "player.js").read_text(encoding="utf-8")
        parts["solo_keys.js"] = ""
        src = src.replace("__pads.html__", '__pads.html__<div class="take-panel">__take_controls__</div>')
    if kind in ("keys", "beats"):
        parts["skin"] += (HERE / "take_controls.css").read_text(encoding="utf-8")
        src = src.replace("__take_controls__", (HERE / "take_controls.html").read_text(encoding="utf-8"))
        parts["instrument.js"] = ((root / "capture.js").read_text(encoding="utf-8") + "\n;"
                                  + (HERE / "take_controls.js").read_text(encoding="utf-8")
                                  + "\n;" + parts["instrument.js"])
    parts["skin"] += (HERE / "faces.css").read_text(encoding="utf-8")
    for name, content in parts.items():
        token = "__" + name + "__"
        if src.count(token) != 1:
            raise ValueError("Missing or repeated instrument token " + token)
        src = src.replace(token, content)
    return finish(src, '<label class="patch">') if kind == "monotribe" else src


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
        if name == "project.js":
            content = "\n;".join((HERE.parent / model / file).read_text(encoding="utf-8")
                                    for model in ("keys", "beats") for file in ("voice.js", "capture.js")) + "\n;" + content
        if root.name == "workstation":
            # Use the same data validators as Studio in their DOM-free mode.
            # Its sample and patch editors belong only to the workstation.
            content = "(function(document, module, require){\n" + content + "\n})()"
        src = src.replace(token, content)
    return finish(src, '<button id="open">')


if __name__ == "__main__":
    TARGET.write_text(page(), encoding="utf-8", newline="\n")
    SOLO.write_text(instrument(), encoding="utf-8", newline="\n")
    BASS.write_text(instrument("bass"), encoding="utf-8", newline="\n")
    KEYS.write_text(instrument("keys"), encoding="utf-8", newline="\n")
    BEATS.write_text(instrument("beats"), encoding="utf-8", newline="\n")
