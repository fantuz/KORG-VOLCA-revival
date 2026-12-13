"""Keep Studio snapshots independent of hardware slots and external media."""

import json
from pathlib import Path
import subprocess


FORMAT = "revival-library/2"
WORKSTATION = Path(__file__).resolve().parents[1] / "workstation"

# Reuse the shipped browser codecs. The command and module paths are constant.
# Only JSON bytes go to stdin. Neither user code nor an HTML page is evaluated.
CODEC = """
const {readFileSync} = require('node:fs')
require('./project.js')
require('./library.js')
require('./import.js')
const input = JSON.parse(readFileSync(0,'utf8'))
if (process.argv[1] === 'snapshot') {
  process.stdout.write(JSON.stringify(exportLibrary(input)))
} else {
  if (input?.format !== 'revival-library/2') process.exit(1)
  const {project} = importLibrary(input)
  const summary = Score.groups.map(name => ({name, active:0, hidden:0, locks:0}))
  for (const parts of project.scenes) parts.forEach((part,i) => {
    const row = summary[Score.tracks[i].group]
    part.steps.forEach((step,j) => {
      if (Score.active(step,i)) row[j < part.length ? 'active' : 'hidden']++
      if (part.locks[j] !== null) row.locks++
    })
  })
  process.stdout.write(JSON.stringify(summary))
}
"""


def _codec(mode, data):
    from .catalog import LIMIT, dumps
    raw = dumps(data)
    if len(raw) > LIMIT:
        raise ValueError("Studio snapshot exceeds 4 MiB")
    try:
        result = subprocess.run(["node", "-e", CODEC, mode], cwd=WORKSTATION,
                                input=raw, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                timeout=15, check=False)
    except (OSError, subprocess.TimeoutExpired) as error:
        raise ValueError("Studio snapshots require Node.js and the local workstation sources") from error
    if result.returncode:
        raise ValueError("Invalid Studio snapshot or project. Check the format and all saved parts.")
    return json.loads(result.stdout)


def snapshot(project):
    """Wrap a native project with the same exporter as the Studio."""
    return _codec("snapshot", project)


def summary(library):
    """Validate the full snapshot and inventory written cells, including hidden edits."""
    return _codec("summary", library)


def compare(before, after):
    """Both input libraries must have passed the index check first."""
    a, b = before.get("studio"), after.get("studio")
    if a is None and b is None:
        return
    if a is None or b is None:
        yield "Studio", "added" if a is None else "removed"
        return
    left, right = a["project"], b["project"]
    keys = [key for key in sorted(left) if key != "scenes" and left[key] != right[key]]
    keys.extend(f"scene {letter}" for letter, old, new in
                zip("ABCDEFGH", left["scenes"], right["scenes"], strict=True) if old != new)
    if keys:
        yield "Studio", ", ".join(keys)


def render(library):
    """Load a private copy directly, with browser draft persistence suspended."""
    from workstation.bundle import render as studio_page
    summary(library)
    page = studio_page()
    if page.count("</head>") != 1 or "studio-snapshot" not in page:
        raise ValueError("This Studio build cannot open an embedded snapshot")
    data = json.dumps(library, separators=(",", ":"), sort_keys=True).replace("<", "\\u003c")
    embedded = '<script type="application/json" id="studio-snapshot">' + data + '</script>\n'
    return page.replace("</head>", embedded + "</head>")
