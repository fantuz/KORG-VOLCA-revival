"""Build the offline restore page from public identities and the actual Studio codecs."""

import json
from .rehearsal import ROOT, references

TARGET = ROOT.parent / "docs" / "restore.html"
REFS = ROOT / "rig_refs.js"


def reference_script():
    return ("// Public v1 and v2 reference identities. Generate with python -m recovery.restore_page.\n"
            "globalThis.RigReferences=" + json.dumps(references(), separators=(",", ":")) + "\n")


def page():
    scripts = [(ROOT.parent / "monotribe" / (name + ".js")).read_text(encoding="utf8")
               for name in ("panel", "performance")]
    for name in ("samples", "synth", "../monotribe/controllers", "../monotribe/solo_keys",
                 "../monotribe/voice", "../bass/voice", "../keys/voice", "../keys/capture",
                 "../beats/voice", "../beats/capture", "../kick/voice", "../nubass/voice",
                 "../drum/voice", "solo_parts", "fm_capture", "fm_solo", "rack_tape",
                 "rack_clips", "kick_capture", "project"):
        code = (ROOT.parent / "workstation" / (name + ".js")).read_text(encoding="utf8")
        # Reuse the validators without Studio editor initializers.
        if name == "samples":
            code, marker, _ = code.partition("// Wire the editor after")
            if not marker:
                raise ValueError("Review Studio sample editor boundary")
        if name == "../monotribe/controllers":
            code, marker, _ = code.partition("if(typeof document!=='undefined')")
            if not marker or "globalThis.MidiDesk=" not in code:
                raise ValueError("Review Rack controller boundary")
        if name == "synth":
            code, marker, _ = code.partition("if(typeof document!=='undefined')")
            if not marker or "const api=Object.freeze(" not in code:
                raise ValueError("Review Studio synth editor boundary")
            code += "return api\n})()"
        scripts.append(code)
    scripts.extend([(ROOT / "preservation.js").read_text(encoding="utf8"),
                    (ROOT / "rig.js").read_text(encoding="utf8"),
                    (ROOT / "transaction.js").read_text(encoding="utf8"),
                    (ROOT / "preview.js").read_text(encoding="utf8"),
                    reference_script(), "const refs=RigReferences",
                    (ROOT / "restore.js").read_text(encoding="utf8")])
    template = (ROOT / "restore.html").read_text(encoding="utf8")
    if template.count("__BUNDLE__") != 1 or any("</script" in s.lower() for s in scripts):
        raise ValueError("Review script insertion")
    return template.replace("__BUNDLE__", "\n;\n".join(scripts))


if __name__ == "__main__":
    REFS.write_text(reference_script(), encoding="utf8", newline="\n")
    TARGET.write_text(page(), encoding="utf8", newline="\n")
