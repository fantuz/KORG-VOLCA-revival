"""Build the offline restore page from public identities and the actual Studio codecs."""

import json
from .rehearsal import ROOT, references

TARGET = ROOT.parent / "docs" / "restore.html"


def page():
    scripts = []
    for name in ("samples", "synth", "project"):
        code = (ROOT.parent / "workstation" / (name + ".js")).read_text(encoding="utf8")
        # Reuse the validators without Studio editor initializers.
        if name == "samples":
            code, marker, _ = code.partition("// Wire the editor after")
            if not marker:
                raise ValueError("Review Studio sample editor boundary")
        if name == "synth":
            code, marker, _ = code.partition("if(typeof document!=='undefined')")
            if not marker or "const api=Object.freeze(" not in code:
                raise ValueError("Review Studio synth editor boundary")
            code += "return api\n})()"
        scripts.append(code)
    scripts.extend([(ROOT / "rig.js").read_text(encoding="utf8"),
                    "const refs=" + json.dumps(references(), separators=(",", ":")),
                    (ROOT / "restore.js").read_text(encoding="utf8")])
    template = (ROOT / "restore.html").read_text(encoding="utf8")
    if template.count("__BUNDLE__") != 1 or any("</script" in s.lower() for s in scripts):
        raise ValueError("Review script insertion")
    return template.replace("__BUNDLE__", "\n;\n".join(scripts))


if __name__ == "__main__":
    TARGET.write_text(page(), encoding="utf8", newline="\n")
