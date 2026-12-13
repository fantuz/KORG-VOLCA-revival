"""Render a private, self-contained listening page from checked musical records."""

from collections import defaultdict, deque
import json
from pathlib import Path

from monotribe.sequence import Pattern
from rhythm.midi import CLOCK, START, STOP
from . import catalog, exchange, volca


PAGE = Path(__file__).with_name("studio.html")
MARKER = '<script type="application/json" id="session">'
STEPS = 64
TICKS = STEPS * 24


def trace(model, score):
    """Render 64 positions. Keep VCO ownership, played durations and motion phase."""
    if model == "monotribe":
        pattern = Pattern.from_dict(score)
        frames = [pattern.at(i) for i in range(STEPS)]
        tracks = [[[f.index * 24, 8, pitch, f.levels[lane]] for f in frames if f.levels[lane]]
                  for lane, pitch in enumerate((36, 38, 42))]
        return dict(tracks=tracks, pads=[f.steps for f in frames], cycle=pattern.cycle)

    player = volca.decode(model, score)
    tracks = [[] for _ in range(3 if model == "bass" else 1)]
    held = defaultdict(deque)
    pads, motion = [], []
    player.receive(START)
    for clock in range(TICKS // 4 + 1):
        row = player.receive(STOP if clock * 4 == TICKS else CLOCK)
        if row.positions:
            pads.append([p.step for p in row.positions])
        for m in row.motion:
            motion.append([4 * clock + m.sub, m.tick, m.cutoff, m.delay_time])
        for event in row.notes:
            lane = (event.vco or 1) - 1
            at = clock * 4 + event.sub
            voices = held[lane, event.pitch]
            if event.velocity:
                voices.append((at, event.velocity))
            else:
                start, level = voices.popleft()
                tracks[lane].append([start, at - start, event.pitch, level])
    if any(held.values()) or player.running or volca.encode(player) != score:
        raise RuntimeError("Unexpected notes or score change after Stop")
    return dict(tracks=[sorted(t) for t in tracks], pads=pads, motion=motion)


def session(library):
    catalog.validate(library)
    patterns = [r for r in library["records"] if r["kind"] == "pattern"
                and r["data"]["score"] is not None and not r["missing"]]
    if not 1 <= len(patterns) <= 24:
        raise ValueError("Select 1 to 24 patterns with scores and no gaps for a listening page")
    traces = {r["id"]: trace(r["model"], r["data"]["score"]) for r in patterns}
    return dict(library=library, traces=traces)


def render(library):
    if type(library) is dict and library.get("format") == exchange.FORMAT:
        return exchange.render(library)
    head, tail = PAGE.read_text(encoding="utf-8").split(MARKER)
    data = json.dumps(session(library), separators=(",", ":"), sort_keys=True)
    return head + MARKER + data.replace("<", "\\u003c") + tail[tail.index("</script>"):]


def demo():
    from .example import library
    # Use the same pack and reopen path as a private index, even for the example.
    bundle = catalog.loads(catalog.dumps(catalog.pack(library())))
    return render(catalog.verify(bundle))


if __name__ == "__main__":
    PAGE.write_text(demo(), encoding="utf-8", newline="\n")
