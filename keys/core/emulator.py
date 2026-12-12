"""Assemble and run the Keys voicing selector on synthetic memory only."""

from pathlib import Path

from keystone import Ks, KS_ARCH_ARM, KS_MODE_THUMB
from unicorn import (Uc, UC_ARCH_ARM, UC_MODE_MCLASS, UC_MODE_THUMB,
                     UC_PROT_EXEC, UC_PROT_READ, UC_PROT_WRITE)
from unicorn.arm_const import (UC_ARM_REG_LR, UC_ARM_REG_PC, UC_ARM_REG_R0,
                               UC_ARM_REG_R1, UC_ARM_REG_R4, UC_ARM_REG_SP)


class VoicingCore:
    """The register convention here is local to this experiment."""

    def __init__(self):
        source = Path(__file__).with_name("nearest.s").read_text(encoding="utf-8")
        program = "\n".join(line.partition("@")[0] for line in source.splitlines())
        assembled, _ = Ks(KS_ARCH_ARM, KS_MODE_THUMB).asm(program)
        self.code = bytes(assembled)
        self.cpu = cpu = Uc(UC_ARCH_ARM, UC_MODE_MCLASS | UC_MODE_THUMB)
        # Deliberately artificial addresses. Program and inputs are read-only
        # to the emulated CPU. Only the isolated stack permits writes.
        cpu.mem_map(0x1000, 4096, UC_PROT_READ | UC_PROT_EXEC)
        cpu.mem_write(0x1000, self.code)
        cpu.mem_map(0x3000, 4096, UC_PROT_READ)
        cpu.mem_map(0x5000, 4096, UC_PROT_READ | UC_PROT_WRITE)

    def choose(self, written, previous):
        written, previous = tuple(written), tuple(previous)
        if any(type(n) is not int or not 0 <= n <= 127 for n in written + previous):
            raise ValueError("Expected integer MIDI pitches")
        if len(written) != 3 or len(previous) != 3:
            return written
        notes = sorted(written)
        if notes[2] - notes[0] >= 12 or len(set(notes)) != 3:
            return written
        cpu = self.cpu
        cpu.mem_write(0x3000, bytes(notes + sorted(previous)))
        cpu.mem_write(0x5fc0, b"\xa5" * 64)
        cpu.reg_write(UC_ARM_REG_R0, 0x3000)
        cpu.reg_write(UC_ARM_REG_R1, 0x3003)
        cpu.reg_write(UC_ARM_REG_SP, 0x6000)
        cpu.reg_write(UC_ARM_REG_LR, 0x1f01)
        for i in range(8):
            cpu.reg_write(UC_ARM_REG_R4 + i, 0xabba0000 + i)
        cpu.emu_start(0x1001, 0x1f00, count=800)
        if (cpu.reg_read(UC_ARM_REG_PC) != 0x1f00 or cpu.reg_read(UC_ARM_REG_SP) != 0x6000
                or cpu.mem_read(0x5fc0, 16) != b"\xa5" * 16
                or any(cpu.reg_read(UC_ARM_REG_R4 + i) != 0xabba0000 + i for i in range(8))):
            raise AssertionError("Unexpected return, register or stack use")
        return tuple(cpu.reg_read(UC_ARM_REG_R0).to_bytes(3, "little"))


if __name__ == "__main__":
    core = VoicingCore()
    print(len(core.code), "bytes of standalone Thumb code")
    chord = (48, 52, 55)
    for written in [(53, 57, 60), (57, 60, 64), (48, 52, 55)]:
        chord = core.choose(written, chord)
        print(written, "->", chord)
