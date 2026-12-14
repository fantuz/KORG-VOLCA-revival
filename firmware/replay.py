"""Replay a short MIDI byte log on two offline Test firmware 03 receivers."""

import argparse
from collections import defaultdict, deque
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path
import sys

from librarian import catalog, volca
from recovery import midilog
from rhythm.midi import CLOCK, START, CONTINUE, STOP, SPP, pointer
from .performance import Lane, Play

HERE = Path(__file__).resolve().parent
MODELS = ("bass", "keys")
LABELS = {START: "Start", CONTINUE: "Continue", STOP: "Stop"}
LIMIT = 120_000_000


def demo_csv():
    """Two tempi, a stopped seek, a missing-clock interval and an independent OUT line."""
    rows = []

    def add(t, *data, port="IN"):
        rows.extend(midilog.Row(t + 320 * i, port, b) for i, b in enumerate(data))

    add(0, START)
    t = 8000
    for i in range(192):
        if i == 72:
            add(t, STOP)
            add(t + 88000, *pointer(3))
            add(t + 175000, CONTINUE)
            t += 180000
        if i == 123:
            t += 380000
        if i == 132:
            add(t - 4000, CONTINUE)
        add(t, CLOCK)
        if i % 12 == 0:
            pitch = (72, 75, 79, 74, 70, 67, 75, 77)[i // 12 % 8]
            add(t + 2100, 0x92, pitch, 78, port="OUT")
            add(t + 93000, pitch, 0, port="OUT")
        t += 20833 if i < 72 else 25000
    add(t, STOP)
    return midilog.HEADER + "\n" + "".join(
        f"{r.us},{r.port},{r.byte:02X}\n" for r in sorted(rows, key=lambda r: r.us))


def examples():
    def lane(pitches, gate, velocity):
        return Lane({i: Play((n,), gate, velocity=velocity)
                     for i, n in enumerate(pitches, 1) if n}, tuple(range(1, len(pitches)+1)))

    return {
        "bass": volca.bass(lane([36, 0, 36, 43, 32, 0, 34, 39], 6, 106),
                           lane([48, 55, 0, 51, 0, 46], 4, 60),
                           lane([0, 60, 0, 58, 55], 2, 46)),
        "keys": volca.keys({3: Play((60, 63, 67), 46), 52: Play((58, 62, 67), 38),
                            96: Play((56, 60, 63), 55), 151: Play((58, 62, 65), 35)},
                           steps=8, smooth=True, cutoff=(28, 44, 64, 92, 85, 61, 50, 36),
                           delay_time=(39, 60, 39, 60, 39, 60, 39, 78))
    }


def scores(path, bass, keys):
    if path is None:
        if bass or keys:
            raise ValueError("Supply a sealed library for pattern IDs")
        return examples()
    library = catalog.reopen(catalog.read(path))
    if library.get("format") != catalog.FORMAT or not (bass or keys):
        raise ValueError("Select at least one pattern from a standard librarian index")
    by_id = {r["id"]: r for r in library["records"]}
    chosen = examples()
    for model, key in zip(MODELS, (bass, keys)):
        if key is None:
            continue
        record = by_id.get(key)
        if (not record or record["kind"] != "pattern" or record["model"] != model
                or record["missing"] or record["data"]["score"] is None):
            raise ValueError(f"Expected a complete {model} pattern with the supplied ID")
        chosen[model] = record["data"]["score"]
    return chosen


def intervals(rows, end):
    """Cap the display interval at the next clock, stop or end, respecting byte order."""
    boundary = end
    times = {}
    for i in reversed(range(len(rows))):
        t, port, byte = rows[i]
        if port == "IN" and byte in (CLOCK, STOP):
            if byte == CLOCK:
                times[i] = boundary - t
            boundary = t
    return times


def pair(events, end):
    # Track 0 is OUT. 1..3 are Bass VCOs. 4 is Keys. Channel 0 means virtual.
    held = defaultdict(deque)
    spans, unmatched = [], [0] * 5
    for t, track, pitch, velocity, channel in events:
        queue = held[track, pitch, channel]
        if velocity:
            queue.append((t, velocity))
        elif queue:
            start, attack = queue.popleft()
            spans.append([start, t, track, pitch, attack, channel, False])
        else:
            unmatched[track] += 1
    for (track, pitch, channel), queue in held.items():
        spans.extend([start, end, track, pitch, attack, channel, True] for start, attack in queue)
    return sorted(spans), unmatched


def simulate(parsed, patterns, timeout_us=None, *, keys_resume="phase"):
    if len(parsed) > 8192 or parsed[-1].us - parsed[0].us > LIMIT:
        raise ValueError("Choose a passage of up to 8192 bytes and 120 seconds")
    rows = [r._replace(us=r.us - parsed[0].us) for r in parsed]
    end = rows[-1].us
    clocks = [r.us for r in rows if r.port == "IN" and r.byte == CLOCK]
    if len(clocks) < 2 or any(b <= a for a, b in zip(clocks, clocks[1:])):
        raise ValueError("Expected at least two strictly increasing incoming clock times")
    if not any(r.port == "IN" and r.byte in (START, CONTINUE) for r in rows):
        raise ValueError("Include an incoming Start or Continue")
    if any(r.port == "IN" and r.byte == 0xFF for r in rows):
        raise ValueError("System Reset is outside this replay model")
    if timeout_us is not None and not 1 <= timeout_us <= LIMIT:
        raise ValueError("Use a timeout of 1 to 120000000 microseconds")
    players = [volca.decode("bass", patterns["bass"], timeout_us=timeout_us),
               volca.decode("keys", patterns["keys"], timeout_us=timeout_us, resume=keys_resume)]
    bass, keys = players
    events = [(t, 0, p, v if kind == "on" else 0, c)
              for t, kind, c, p, v in midilog.notes(rows)]
    controls, positions, motion = [], [], []
    windows = intervals(rows, end)
    pending = None

    def collect(t, results, width=0, command=None):
        if (bass.running, bass.next_clock, bass.deadline) != (
                keys.running, keys.next_clock, keys.deadline):
            raise RuntimeError("Virtual receivers disagree on transport")
        if command:
            controls.append([t, command, bass.next_clock, bass.running])
        if results[0].positions:
            positions.append([t, *(p.step for p in results[0].positions)])
        for result in results:
            for n in result.notes:
                events.append((t + width * n.sub // 4, n.vco or 4, n.pitch, n.velocity, 0))
            for m in result.motion:
                motion.append([t + width * m.sub // 4, m.tick, m.cutoff, m.delay_time])

    for i, (t, port, byte) in enumerate(rows):
        deadline = bass.deadline
        if deadline is not None and t >= deadline:
            collect(deadline, [p.poll(deadline) for p in players], command="Clock timeout")
        if port == "OUT":
            continue
        command = LABELS.get(byte)
        # Show the completed *wire* command even when the receiver ignores it.
        if byte == SPP:
            pending = []
        elif byte < 128 and pending is not None:
            pending.append(byte)
            if len(pending) == 2:
                command = f"Position {pending[0] + 128 * pending[1]}"
                pending = None
        width = windows.get(i, 0)
        if timeout_us is not None:
            width = min(width, timeout_us)
        collect(t, [p.receive(byte, at_us=t) for p in players], width, command)

    spans, unmatched = pair(events, end)
    return dict(duration=end, clocks=clocks, timeout=timeout_us, controls=controls, keys_resume=keys_resume,
                positions=positions, motion=motion, spans=spans, unmatched=unmatched,
                next_clock=bass.next_clock, running=bass.running,
                code={m: sha256(p.code).hexdigest() for m, p in zip(MODELS, players)})


def _motion_changes(a, b):
    for key in ("spans", "unmatched", "controls", "positions", "next_clock", "running"):
        if a[key] != b[key]:
            raise RuntimeError(f"Unexpected difference between Keys runs in {key}")
    if [m[:2] for m in a["motion"]] != [m[:2] for m in b["motion"]]:
        raise RuntimeError("Unexpected difference between Keys motion times")
    changed = [p[0] for p, q in zip(a["motion"], b["motion"]) if p != q]
    return dict(changed_samples=len(changed), total_samples=len(a["motion"]),
                first_change_us=changed[0] if changed else None)


def compare_keys(rows, patterns, timeout_us=None, *, include_glide=False):
    """Vary only motion on Continue. Preserve the original two-run report by default."""
    modes = ("phase", "hold", "glide") if include_glide else ("phase", "hold")
    runs = [simulate(rows, patterns, timeout_us, keys_resume=name) for name in modes]
    changes = _motion_changes(runs[0], runs[1])
    if include_glide:
        changes = dict(hold=changes, glide=_motion_changes(runs[0], runs[2]))
    return runs, changes


def summary(run):
    gaps = [b - a for a, b in zip(run["clocks"], run["clocks"][1:])]
    return dict(duration_us=run["duration"], clocks=len(gaps) + 1, longest_spacing_us=max(gaps),
                keys_resume=run["keys_resume"], timeout_us=run["timeout"],
                timeouts_us=[t for t, name, *_ in run["controls"] if name == "Clock timeout"],
                next_clock=run["next_clock"], running=run["running"],
                attacks=[sum(s[2] == i for s in run["spans"]) for i in range(5)],
                still_open=[sum(s[2] == i and s[6] for s in run["spans"]) for i in range(5)],
                unmatched_off=run["unmatched"], virtual_sha256=run["code"])


def render(runs, labels, sample=None):
    payload = json.dumps(dict(runs=runs, labels=labels, sample=sample),
                         ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c")
    return (HERE / "replay.html").read_text(encoding="utf-8").replace("__REPLAY_DATA__", payload)


def website():
    # No file inputs, user-provided scores or local paths enter the published demo.
    sample = demo_csv()
    rows = midilog.parse(StringIO(sample))
    return render([simulate(rows, examples(), limit) for limit in (None, 80000)],
                  ["Example", "Example"], sample)


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    demo = commands.add_parser("demo")
    demo.add_argument("--csv", action="store_true")
    commands.add_parser("publish-demo", help="Regenerate only docs/replay.html from invented data")
    run = commands.add_parser("run")
    run.add_argument("log", type=Path)
    run.add_argument("--page", type=Path, help="New local file ending .private.html")
    run.add_argument("--library", type=Path)
    comparison = run.add_mutually_exclusive_group()
    comparison.add_argument("--compare-keys", action="store_true",
                            help="Compare Phase and Hold motion")
    comparison.add_argument("--compare-glide", action="store_true",
                            help="Compare Phase, Hold and Glide motion on the same phrase")
    for model in MODELS:
        run.add_argument("--" + model, help="Librarian pattern ID")
    for cmd in (demo, run):
        cmd.add_argument("--timeout-us", type=int,
                         help="Timeout in all Keys runs, otherwise in pass B only (default 80000)")
    args = cli.parse_args(argv)
    try:
        if args.action == "publish-demo":
            (HERE.parent / "docs" / "replay.html").write_text(website(), encoding="utf-8", newline="\n")
            return 0
        if args.action == "demo":
            if args.csv:
                sys.stdout.buffer.write(demo_csv().encode("ascii"))
                return 0
            rows, selected = midilog.parse(StringIO(demo_csv())), examples()
        else:
            if args.page and (not args.page.name.endswith(".private.html")
                              or (HERE.parent / "docs") in args.page.resolve().parents):
                raise ValueError("Use a new .private.html file outside docs")
            if not args.log.is_file():
                raise ValueError("Expected a MIDI log file")
            with args.log.open(encoding="ascii", newline="") as stream:
                rows = midilog.parse(stream)
            selected = scores(args.library, args.bass, args.keys)
        report = dict(order=["OUT", "VCO1", "VCO2", "VCO3", "Keys"])
        if args.action == "run" and (args.compare_keys or args.compare_glide):
            runs, report["motion"] = compare_keys(rows, selected, args.timeout_us,
                                                   include_glide=args.compare_glide)
        else:
            limit = 80000 if args.timeout_us is None else args.timeout_us
            runs = [simulate(rows, selected, t) for t in (None, limit)]
        if args.action == "run" and args.page:
            labels = ["Library" if key else "Example" for key in (args.bass, args.keys)]
            with args.page.open("x", encoding="utf-8", newline="\n") as stream:
                stream.write(render(runs, labels))
        report["runs"] = [summary(r) for r in runs]
        print(json.dumps(report, indent=2))
        return 0
    except (OSError, ValueError, RuntimeError) as error:
        print(f"Stop. {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
