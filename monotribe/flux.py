"""Verify a saved set's selected loop, including each ribbon gate, in Unicorn."""
import argparse
from functools import lru_cache
import json
from math import lcm
from pathlib import Path
from struct import iter_unpack, pack_into

from keystone import Ks, KS_ARCH_ARM, KS_MODE_THUMB
from unicorn.arm_const import UC_ARM_REG_PC, UC_ARM_REG_R6, UC_ARM_REG_R7, UC_ARM_REG_SP
from firmware import tribe
from . import panel
from firmware.lab import CODE, END, SCORE, STACK, TRACE, POISON, RAM, virtual_cpu

TICKS = 192


@lru_cache(maxsize=1)
def assemble():
    path = Path(tribe.__file__).with_name("ribbon.s")
    source = "\n".join(line.partition("@")[0] for line in path.read_text(encoding="utf8").splitlines())
    code, _ = Ks(KS_ARCH_ARM, KS_MODE_THUMB).asm(source, CODE)
    if not code or len(code) >= END - CODE:
        raise ValueError("Unexpected ribbon program size")
    return bytes(code)


def check(events):
    if not isinstance(events, list) or len(events) > TICKS:
        raise ValueError("Expected at most 192 Flux events")
    data = bytearray(4 + TICKS * 4)
    data[1] = TICKS
    expected = [(0, 0, 0)] * TICKS
    end = -1
    for event in events:
        if not isinstance(event, dict) or event.keys() != {"at", "gate", "pitch", "tie"}:
            raise ValueError("Invalid Flux event fields")
        at, gate, pitch, tie = (event[k] for k in ("at", "gate", "pitch", "tie"))
        if (any(type(v) is not int for v in (at, gate, pitch)) or type(tie) is not bool
                or at < 0 or at < end or not 0 <= pitch <= 12700 or gate < 1
                or at + gate > TICKS or tie and at != end):
            raise ValueError("Invalid Flux timing, pitch or tie")
        pack_into("<HBB", data, 4 + 4*at, pitch, gate, 2 if tie else 1)
        end = at + gate
        for tick in range(at, end):
            expected[tick] = (pitch, end - tick, 3 if tick != at else 2 if tie else 1)
    cpu = virtual_cpu(assemble())
    cpu.mem_write(SCORE, bytes(data))
    cpu.emu_start(CODE | 1, END, count=TICKS*40)
    result = cpu.mem_read(TRACE, len(POISON))
    ticks = list(iter_unpack("<HBB", result[:TICKS*4]))
    if (cpu.reg_read(UC_ARM_REG_PC) != END or cpu.reg_read(UC_ARM_REG_R7) != TICKS
            or cpu.reg_read(UC_ARM_REG_SP) != STACK or cpu.reg_read(UC_ARM_REG_R6) != TRACE + 4*TICKS
            or result[TICKS*4:] != POISON[TICKS*4:] or cpu.mem_read(RAM, len(POISON)) != POISON
            or ticks != expected):
        raise RuntimeError("Ribbon CPU trace failed verification")
    return ticks


def loop(pattern, extended=False, motion=False):
    """Verify the pad trace and both stored ribbons. Return the audible frame events."""
    fields = ("panel", "start", "analog", "flux")
    if motion:
        fields += ("automation",)
        panel._keys(pattern["automation"], ("a", "b"), "Automation")
    panel._keys(pattern, fields, "Pattern")
    p, start = pattern["panel"], pattern["start"]
    panel.validate(p)
    linked = p["mode"] == "link"
    banks = [p["mode"]] if p["mode"] in ("a", "b") else ["a", "b"]
    cycle = lcm(*(sum(s["active"] for s in p[u][part]) for u in banks for part in panel.ROWS))
    if linked:
        cycle = 2*lcm(8, cycle)
    if type(start) is not int or start % 32 or not 0 <= start < cycle:
        raise ValueError("Invalid loop position")
    frames = tribe.check(p, 32, start)
    flux = pattern["flux"]
    panel._keys(flux, ("a", "b"), "Flux")
    panel._keys(pattern["analog"], ("a", "b"), "Analog")
    ticks = {}
    controls = {}
    for bank in ("a", "b"):
        patch = pattern["analog"][bank]
        fields = ("resonance", "drive", "depth", "hold", "target", "seed")
        if extended:
            fields += ("lfo", "drumModel", "drumTune", "drumDecay")
        if motion:
            fields += ("drums",)
            panel._keys(patch["drums"], ("kick", "snare", "hat"), "Drums")
            for drum in patch["drums"].values():
                panel._keys(drum, ("level", "tune", "decay"), "Voice")
                panel._integer(drum["level"], 0, 150, "Level")
                panel._integer(drum["tune"], -12, 12, "Tune")
                panel._integer(drum["decay"], 25, 200, "Decay")
            events = pattern["automation"][bank]
            if not isinstance(events, list) or len(events) > 4*TICKS:
                raise ValueError("Invalid controller lane")
            points = {}
            for e in events:
                panel._keys(e, ("at", "cc", "value"), "Controller")
                panel._integer(e["at"], 0, 191, "Tick")
                panel._integer(e["value"], 0, 127, "Value")
                key = e["at"], e["cc"]
                if (type(e["cc"]) is not int or e["cc"] not in (1, 7, 11, 74)
                        or points and key <= next(reversed(points))):
                    raise ValueError("Invalid controller or timing")
                points[key] = e["value"]
            for (at, cc), value in reversed(list(points.items())):
                points.setdefault((0, cc), value)
            controls[bank] = [[] for _ in range(8)]
            for (at, cc), value in sorted(points.items()):
                controls[bank][at//24].append(dict(tick=at % 24, cc=cc, value=value))
        panel._keys(patch, fields, "Tone")
        if extended:
            panel._integer(patch["drumTune"], -12, 12, "Drum tuning")
            panel._integer(patch["drumDecay"], 25, 200, "Drum decay")
            if (patch["drumModel"] not in ("classic", "analog") or
                    patch["lfo"] not in ("hold", "triangle", "saw", "square", "sine")):
                raise ValueError("Invalid drum or LFO choice")
        for name in ("resonance", "drive", "depth"):
            panel._integer(patch[name], 0, 100, name)
        panel._integer(patch["seed"], 1, 65535, "Seed")
        if (type(patch["hold"]) is not int or patch["hold"] not in (1, 2, 3, 4, 6, 8, 12, 24, 48, 96)
                or patch["target"] not in ("filter", "pitch", "both")):
            raise ValueError("Invalid sample and hold settings")
        ribbon = flux[bank]
        panel._keys(ribbon, ("on", "events"), "Ribbon")
        if type(ribbon["on"]) is not bool or ribbon["on"] and not ribbon["events"]:
            raise ValueError("Invalid ribbon state")
        ticks[bank] = check(ribbon["events"])
    for frame in frames:
        bank = frame["unit"]
        if motion and (events := controls[bank][frame["local"] % 8]):
            frame["controls"] = events
        if not flux[bank]["on"]:
            continue
        notes = []
        base = frame["local"] % 8 * 24
        for tick, (pitch, remaining, kind) in enumerate(ticks[bank][base:base+24]):
            if not kind or tick and kind == 3:
                continue
            notes.append(dict(tick=tick, pitch=pitch/100, gate=min(24-tick, remaining),
                              tie=kind != 1, flux=True))
        frame["notes"] = notes
    return frames


def verify(data, chain=False):
    panel._keys(data, ("format", "patterns", "order", "chain", "selected"), "Set")
    if data["format"] not in ("monotribe-set/1", "monotribe-set/2", "monotribe-set/3") or type(data["chain"]) is not bool:
        raise ValueError("Expected a saved Monotribe set")
    patterns, selected = data["patterns"], data["selected"]
    order = data["order"]
    if (not isinstance(patterns, list) or not 1 <= len(patterns) <= 8 or
            type(selected) is not int or not 0 <= selected < len(patterns) or
            not isinstance(order, list) or not 1 <= len(order) <= 16 or
            any(type(i) is not int or not 0 <= i < len(patterns) for i in order)):
        raise ValueError("Invalid pattern or chain")
    checked = [loop(pattern, data["format"] != "monotribe-set/1",
                    data["format"] == "monotribe-set/3") for pattern in patterns]
    if len({pattern["panel"]["bpm"] for pattern in patterns}) != 1:
        raise ValueError("A set needs a shared tempo")
    if not chain:
        return checked[selected]
    return [dict(frame, index=i*32 + frame["index"] - patterns[k]["start"])
            for i, k in enumerate(order) for frame in checked[k]]


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("project", type=Path)
    cli.add_argument("--chain", action="store_true")
    cli.add_argument("--compare", type=Path, help="match a downloaded loop or chain trace")
    args = cli.parse_args()
    try:
        frames = verify(json.loads(args.project.read_text(encoding="utf-8-sig")), args.chain)
        if args.compare:
            if frames != json.loads(args.compare.read_text(encoding="utf-8-sig")):
                cli.error("Trace differs from the virtual performance")
            print(f"Matched {len(frames)} frames")
        else:
            print(json.dumps(frames))
    except (OSError, KeyError, TypeError, ValueError, RecursionError) as error:
        cli.error(str(error))
