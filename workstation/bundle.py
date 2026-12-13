"""Build the portable studio from a fixed list of public sources, without any user data."""

from pathlib import Path


HERE = Path(__file__).parent
PAGE = HERE.parent / "studio.html"
SITE = HERE.parent / "docs" / "index.html"


def render():
    def source(name):
        return (HERE / name).read_text(encoding="utf-8").rstrip()

    page = source("index.html")
    page = page.replace('<link rel="stylesheet" href="style.css">',
                        "<style>\n" + source("style.css") + "\n</style>")
    for name in ("project", "library", "import", "midi", "ports", "loopback", "sound",
                 "recorder", "mix", "lmms", "session", "stems", "app", "panel", "arrange", "beatgrid", "exchange"):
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
