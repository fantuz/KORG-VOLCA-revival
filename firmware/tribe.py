"""Run an original two-bank sequencer from reset through a bounded take."""

import argparse
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path
from struct import pack, unpack_from

from keystone import Ks, KS_ARCH_ARM, KS_MODE_THUMB
from unicorn import UC_PROT_READ, UC_PROT_WRITE
from unicorn.arm_const import UC_ARM_REG_PC, UC_ARM_REG_R6, UC_ARM_REG_R7, UC_ARM_REG_SP

from .lab import CODE, END, POISON, RAM, SCORE, STACK, TRACE, virtual_cpu
from monotribe import panel


MODES = ("a", "b", "link", "both")
SIZE = 88


@lru_cache(maxsize=1)
def assemble():
    lines = Path(__file__).with_suffix(".s").read_text(encoding="utf-8").splitlines()
    src = "\n".join(line.partition("@")[0] for line in lines)
    code, _ = Ks(KS_ARCH_ARM, KS_MODE_THUMB).asm(src, CODE)
    if not code or len(code) >= END - CODE:
        raise ValueError("Unexpected program size")
    return bytes(code)


def score(project, count, start):
    panel.validate(project)
    if (type(start) is not int or type(count) is not int or start < 0
            or not 1 <= count <= 32 or start + count > 65536):
        raise ValueError("Use 1–32 positions inside the first 65536")
    data = bytearray(pack("<BBH", MODES.index(project["mode"]), count, start))
    for bank in ("a", "b"):
        for lane in panel.ROWS:
            for pad in project[bank][lane]:
                if lane == "synth":
                    row = (pad["active"], pad["note"], pad["half"], pad["gate"],
                           pad["tie"], pad["volume"], 0, 0)
                else:
                    row = (pad["active"], pad["level"], pad["half"], pad["roll"], 0, 0, 0, 0)
                data.extend(255 if value is None else value for value in row)
    return bytes(data)


def decode(row, index):
    unit, volume, local = unpack_from("<BBH", row)
    pads = dict(zip(panel.ROWS, row[4:8], strict=True))
    notes = [dict(tick=tick, pitch=pitch, gate=row[10], tie=bool(row[11]) and tick == 0)
             for tick, pitch in zip((0, 12), row[8:10]) if pitch != 255]
    hits = [dict(tick=tick, part=part, level=level)
            for tick in range(24) for n, part in enumerate(panel.PARTS)
            if (level := row[16 + n * 24 + tick])]
    return dict(index=index, unit="ab"[unit], local=local, pads=pads,
                volume=volume, notes=notes, hits=hits)


def run(project, count=16, start=0):
    """Only raw pad data enters the CPU. It selects pads and computes all events."""
    data = score(project, count, start)
    cpu = virtual_cpu(assemble())
    # Two active units can produce 64 frames (5,632 bytes) in a 32-step window.
    cpu.mem_map(TRACE + len(POISON), len(POISON), UC_PROT_READ | UC_PROT_WRITE)
    cpu.mem_write(TRACE + len(POISON), POISON)
    cpu.mem_write(SCORE, data)
    stride = 2 if project["mode"] == "both" else 1
    frames = count * stride
    cpu.emu_start(CODE | 1, END, count=frames * 2000)
    size = frames * SIZE
    trace = cpu.mem_read(TRACE, len(POISON) * 2)
    if (cpu.reg_read(UC_ARM_REG_PC) != END or cpu.reg_read(UC_ARM_REG_SP) != STACK
            or cpu.reg_read(UC_ARM_REG_R6) != TRACE + size
            or cpu.reg_read(UC_ARM_REG_R7) != start + count
            or cpu.mem_read(RAM + 2, len(POISON) - 10) != POISON[2:-8]
            or trace[size:] != (POISON * 2)[size:]):
        raise RuntimeError("Virtual sequencer failed its stop, position or memory checks")
    return [decode(trace[i*SIZE:(i+1)*SIZE], start + i // stride) for i in range(frames)]


def check(project, count=16, start=0):
    actual = run(project, count, start)
    for frame, expected in zip(actual, panel.render(project, count, start), strict=True):
        if frame != expected:
            raise RuntimeError(f"Trace mismatch at {expected['index']}, unit {expected['unit']}")
    return actual


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", nargs="?", type=Path)
    parser.add_argument("--start", type=int, default=0)
    parser.add_argument("--count", type=int, default=16)
    parser.add_argument("--json", action="store_true", help="print the checked trace as JSON")
    args = parser.parse_args()
    try:
        project = (json.loads(args.project.read_text(encoding="utf-8-sig"))
                   if args.project else panel.example_project())
        frames = check(project, args.count, args.start)
    except (OSError, ValueError, RecursionError) as error:
        parser.error(str(error))
    if args.json:
        print(json.dumps(frames))
    else:
        print(f"Virtual Cortex-M3, {len(assemble())} bytes, SHA-256 {sha256(assemble()).hexdigest()}")
        for frame in frames:
            print(frame["index"]+1, frame["unit"].upper(), *frame["pads"].values(),
                  "hits", len(frame["hits"]), "volume", frame["volume"])
        print(f"All {len(frames)} frames match the Python sequencer.")
