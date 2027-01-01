"""Build the portable studio from a fixed list of public sources, without any user data."""

from pathlib import Path


HERE = Path(__file__).parent
PAGE = HERE.parent / "studio.html"
SITE = HERE.parent / "docs" / "index.html"


def render():
    def source(name):
        return (HERE / name).read_text(encoding="utf-8").rstrip()

    page = source("index.html")
    for name in ("style", "rehearsal", "setlist", "pad", "maps", "rig", "samples", "synth", "preserve", "record_compare", "timing_compare", "automation", "fm_timeline", "../monotribe/controllers", "rack_player", "rack_recorder", "../monotribe/finish"):
        page = page.replace(f'<link rel="stylesheet" href="{name}.css">',
                            "<style>\n" + source(name + ".css") + "\n</style>")
    for name in ("samples", "synth", "automation", "../monotribe/panel", "../monotribe/performance", "../monotribe/audio", "../monotribe/solo_keys", "../monotribe/voice", "../bass/voice", "../keys/voice", "../keys/capture", "../beats/voice", "../beats/capture", "solo_parts", "fm_capture", "rack_tape", "rack_clips", "kick_capture", "project", "../monotribe/studio", "library", "import", "midi", "devices", "perform", "ports", "preflight", "loopback", "sound",
                 "recorder", "mix", "lmms", "session", "stems", "latency", "audio_health", "output_clock", "benchmark", "long_rehearsal", "solo_playback", "solo_transport", "app", "solo_panel", "../monotribe/midi_watch", "../monotribe/controllers", "fm_solo", "fm_panel", "../kick/voice", "../nubass/voice", "../drum/voice", "rack_recorder", "rack_player", "../monotribe/finish", "panel", "tribe_motion", "tribe_original", "live", "maps", "automation_ui", "timing_compare", "rig", "output_ui", "arrange", "beatgrid", "exchange",
                 "rehearsal", "show", "setlist", "pad", "../recovery/rig_refs", "../recovery/preservation", "../recovery/rig", "../recovery/preview", "../recovery/transaction",
                 "fm_timeline", "fm_takes", "instrument_records", "checkpoints", "archive", "inspection", "archive_history", "archive_compare", "tribe_ranges", "tribe_sync",
                 "preservation_drill", "preserve"):
        marker = f'<script src="{name}.js"></script>'
        code = source(name + ".js")
        if page.count(marker) != 1 or "</script" in code.lower():
            raise ValueError(f"Unexpected script source {name}")
        page = page.replace(marker, "<script>\n" + code + "\n</script>")
    if ' src="' in page or ' href="' in page:
        raise ValueError("Unexpected external resource in portable studio")
    return page + "\n"


def player(kind, title):
    """A single voice, the shared input desk and tape, without Studio transport."""
    def source(name):
        return (HERE / name).read_text(encoding="utf-8").rstrip()

    css = "\n".join(source(name + ".css") for name in
                    ("style", "../monotribe/controllers", "rack_player", "rack_recorder"))
    voice = ("synth", "sound", "fm_solo") if kind == "fm" else (f"../{kind}/voice",)
    js = "\n;\n".join(source(name + ".js") for name in
                     ("../monotribe/midi_watch", "../monotribe/controllers", "../monotribe/solo_keys",
                      *voice, "rack_tape", "rack_recorder", "rack_player"))
    if "</script" in js.lower():
        raise ValueError("Unexpected script in player")
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline' data:; worker-src data:; base-uri 'none'; form-action 'none'">
<title>VOLCA {title} Solo · Studio</title><style>{css}</style></head>
<body data-player="{kind}"><nav class="playerLinks" aria-label="Instrument navigation">
<a id="studioHome" href="./" target="_blank" rel="noopener">Studio</a>
<a href="solo.html" target="_blank" rel="noopener">MONOTRIBE</a>
<a href="bass.html" target="_blank" rel="noopener">Bass</a>
<a href="keys-solo.html" target="_blank" rel="noopener">Keys</a>
<a href="beats.html" target="_blank" rel="noopener">Beats</a>
<a href="fm-solo.html" target="_blank" rel="noopener">FM</a>
<a href="kick-solo.html" target="_blank" rel="noopener">Kick</a>
<a href="nubass.html" target="_blank" rel="noopener">NuBass</a>
<a href="drum.html" target="_blank" rel="noopener">Drum</a></nav>
<script>
'use strict'
const $=id=>document.getElementById(id)
;{js}
</script></body></html>
"""


if __name__ == "__main__":
    page = render()
    SITE.parent.mkdir(exist_ok=True)
    for kind, title in (("fm", "FM"), ("kick", "Kick"), ("nubass", "NuBass"), ("drum", "Drum")):
        path = SITE.with_name(kind + ("-solo" if kind in ("kick", "fm") else "") + ".html")
        path.write_text(player(kind, title), encoding="utf-8", newline="\n")
    for path in (PAGE, SITE):
        path.write_text(page, encoding="utf-8", newline="\n")
