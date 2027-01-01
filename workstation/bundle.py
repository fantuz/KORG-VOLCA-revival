"""Build the portable studio from a fixed list of public sources, without any user data."""

from pathlib import Path


HERE = Path(__file__).parent
PAGE = HERE.parent / "studio.html"
SITE = HERE.parent / "docs" / "index.html"


def render():
    def source(name):
        return (HERE / name).read_text(encoding="utf-8").rstrip()

    page = source("index.html")
    for name in ("style", "rehearsal", "setlist", "pad", "maps", "rig", "samples", "synth", "preserve", "record_compare", "timing_compare", "automation", "fm_timeline", "../monotribe/controllers", "rack_player"):
        page = page.replace(f'<link rel="stylesheet" href="{name}.css">',
                            "<style>\n" + source(name + ".css") + "\n</style>")
    for name in ("samples", "synth", "automation", "../monotribe/panel", "../monotribe/performance", "../monotribe/audio", "../monotribe/solo_keys", "../monotribe/voice", "../bass/voice", "../keys/voice", "../keys/capture", "../beats/voice", "../beats/capture", "solo_parts", "fm_capture", "project", "../monotribe/studio", "library", "import", "midi", "devices", "perform", "ports", "preflight", "loopback", "sound",
                 "recorder", "mix", "lmms", "session", "stems", "latency", "audio_health", "output_clock", "benchmark", "long_rehearsal", "solo_playback", "solo_transport", "app", "solo_panel", "../monotribe/midi_watch", "../monotribe/controllers", "fm_solo", "../kick/voice", "rack_player", "panel", "tribe_motion", "tribe_original", "live", "maps", "automation_ui", "timing_compare", "rig", "output_ui", "arrange", "beatgrid", "exchange",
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


if __name__ == "__main__":
    page = render()
    SITE.parent.mkdir(exist_ok=True)
    for path in (PAGE, SITE):
        path.write_text(page, encoding="utf-8", newline="\n")
