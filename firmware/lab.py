"""Assemble two original programs and run them on a virtual Cortex-M3 only."""

from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from struct import iter_unpack

from keystone import Ks, KS_ARCH_ARM, KS_MODE_THUMB
from unicorn import (Uc, UC_ARCH_ARM, UC_MODE_MCLASS, UC_MODE_THUMB,
                     UC_PROT_EXEC, UC_PROT_READ, UC_PROT_WRITE)
from unicorn.arm_const import (UC_ARM_REG_PC, UC_ARM_REG_R4, UC_ARM_REG_R6,
                               UC_ARM_REG_R7, UC_ARM_REG_SP, UC_CPU_ARM_CORTEX_M3)

HERE = Path(__file__).parent
CODE, END, SCORE, RAM, STACK, TRACE = 0x1000, 0x1ffe, 0x3000, 0x5000, 0x6000, 0x7000
MAX_TICKS = 128  # At most 6 four-byte events per tick plus 3 final releases.


@dataclass(frozen=True)
class Play:
    pitches: tuple[int, ...]
    gate: int = 1
    link: bool = False
    velocity: int = 100
    step: int = 1
    pad: int | None = None


def assemble(model, *, midi=False, performance=False, resume="phase"):
    if model not in ("bass", "keys"):
        raise ValueError("Expected bass or keys")
    if resume not in ("phase", "hold", "glide", "ramp", "adaptive"):
        raise ValueError("Choose phase, hold, glide, ramp or adaptive for motion on resume")
    if resume != "phase" and (model != "keys" or not performance):
        raise ValueError("Only Keys performance supports alternate motion on resume")
    paths = [HERE / ("midi.s" if midi or performance else "engine.s"), HERE / "release.s"]
    if performance:
        paths.append(HERE / ("lanes.s" if model == "bass" else "flux.s"))
    paths.append(HERE / (model + ".s"))
    if model == "keys":
        paths.append(HERE.parent / "keys/core/nearest.s")
    lines = (line.partition("@")[0] for path in paths
             for line in path.read_text(encoding="utf-8").splitlines())
    source = (f".equ PERFORMANCE, {int(performance)}\n"
              f".equ HOLD_RESUME, {int(resume == 'hold')}\n"
              f".equ GLIDE_RESUME, {int(resume in ('glide', 'ramp', 'adaptive'))}\n"
              f".equ RAMP_RESUME, {int(resume in ('ramp', 'adaptive'))}\n"
              f".equ ADAPTIVE_RESUME, {int(resume == 'adaptive')}\n" + "\n".join(lines))
    code, _ = Ks(KS_ARCH_ARM, KS_MODE_THUMB).asm(source, CODE)
    if not code or len(code) >= END - CODE:
        raise ValueError("Unexpected code size")
    return bytes(code)


def packet(model, frame):
    if frame is None:  # One elapsed tick.
        return bytes(8)
    if frame == "rest":
        return bytes([4]) + bytes(7)
    if not isinstance(frame, Play):
        raise ValueError("Expected Play, None or 'rest'")
    notes = frame.pitches
    if (not isinstance(notes, tuple) or not 1 <= len(notes) <= 3 or
            any(type(n) is not int or not 0 <= n <= 127 for n in notes) or
            type(frame.gate) is not int or not 1 <= frame.gate <= 255 or
            type(frame.link) is not bool or type(frame.velocity) is not int or
            type(frame.step) is not int or not 1 <= frame.step <= 16):
        raise ValueError("Invalid note, step, gate, link or velocity")
    if model == "bass":
        if (len(notes) != 1 or not 0 <= frame.velocity <= 255 or
                frame.pad is not None and (type(frame.pad) is not int or frame.pad not in (15, 16))):
            raise ValueError("Bass needs one pitch, byte velocity and optional pad 15 or 16")
        args = (notes[0], frame.step, frame.pad or 0)
    else:
        if (frame.pad is not None or frame.step != 1 or not 1 <= frame.velocity <= 127
                or notes != tuple(sorted(notes))):
            raise ValueError("Keys needs sorted notes, sounding velocity and no Bass controls")
        args = notes + (0,) * (3 - len(notes))
    return bytes((len(notes), frame.gate, frame.link, *args, frame.velocity, 0))


def virtual_cpu(code):
    """Only synthetic code, read-only inputs, private memory and an event buffer."""
    cpu = Uc(UC_ARCH_ARM, UC_MODE_MCLASS | UC_MODE_THUMB)
    cpu.ctl_set_cpu_model(UC_CPU_ARM_CORTEX_M3)
    for page, flags in ((CODE, UC_PROT_EXEC), (SCORE, 0), (RAM, UC_PROT_WRITE),
                        (TRACE, UC_PROT_WRITE)):
        cpu.mem_map(page, 4096, UC_PROT_READ | flags)
    cpu.mem_write(CODE, code)
    cpu.mem_write(RAM, POISON)
    cpu.mem_write(TRACE, POISON)
    cpu.reg_write(UC_ARM_REG_SP, STACK)
    return cpu


POISON = b"\xa5" * 4096


def run(model, frames):
    """One CPU run per score. Return (tick, pitch, velocity), zero for release."""
    code = assemble(model)
    if len(frames) > MAX_TICKS:
        raise ValueError("Score exceeds virtual trace budget")
    score = b"".join(packet(model, frame) for frame in frames) + bytes([5]) + bytes(7)
    cpu = virtual_cpu(code)
    cpu.mem_write(SCORE, score)
    cpu.emu_start(CODE | 1, END, count=1600 * (len(frames) + 1))
    size = cpu.reg_read(UC_ARM_REG_R6) - TRACE
    if (cpu.reg_read(UC_ARM_REG_PC) != END or cpu.reg_read(UC_ARM_REG_SP) != STACK
            or cpu.reg_read(UC_ARM_REG_R4) != SCORE + len(score) - 8
            or cpu.reg_read(UC_ARM_REG_R7) != len(frames)
            or cpu.mem_read(RAM, 2) != bytes(2)
            or cpu.mem_read(RAM + 16, 4096 - 16 - 56) != POISON[16:-56]
            or not 0 <= size <= 24 * len(frames) + 12 or size % 4
            or cpu.mem_read(TRACE + size, 4096 - size) != POISON[size:]):
        raise RuntimeError("Program failed its Stop, tick, stack or trace checks")
    return list(iter_unpack("<HBB", cpu.mem_read(TRACE, size))) if size else []


EXAMPLES = {
    "bass": [Play((36,), gate=2, step=16, pad=15, velocity=127), None,
             Play((36,), gate=2, step=1, pad=15, velocity=127, link=True), None, None],
    "keys": [Play((48, 52, 55), gate=2), None,
             Play((53, 57, 60), gate=2, link=True), None, None],
}


if __name__ == "__main__":
    for name, score in EXAMPLES.items():
        image = assemble(name)
        print(name, len(image), "bytes, SHA-256", sha256(image).hexdigest())
        for tick, pitch, velocity in run(name, score):
            print(f"  {tick:3}  {pitch:3}  " + (f"on {velocity}" if velocity else "off"))
