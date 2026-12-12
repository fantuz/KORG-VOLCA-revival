"""Exercise the actual Thumb code in isolation. No peripherals or audio output."""

from unicorn import Uc, UC_ARCH_ARM, UC_MODE_MCLASS, UC_MODE_THUMB, UC_HOOK_CODE
from unicorn.arm_const import (UC_ARM_REG_LR, UC_ARM_REG_PC, UC_ARM_REG_R0,
                               UC_ARM_REG_R1, UC_ARM_REG_SP)

SEQ = 0x200008bc
PANEL = 0x20000f70
PATTERN = 0x20001ab4
RETURN = 0xff00


class Bass:
    """Load synthetic RAM, run stock entry points, observe MIDI bytes and pitch."""
    def __init__(self, image):
        self.cpu = Uc(UC_ARCH_ARM, UC_MODE_THUMB | UC_MODE_MCLASS)
        self.cpu.mem_map(0, 65536)
        self.cpu.mem_write(0, image)
        self.cpu.mem_map(0x20000000, 0x2000)
        self.cpu.reg_write(UC_ARM_REG_SP, 0x20002000)
        self.cpu.hook_add(UC_HOOK_CODE, self.observe)
        self.events, self.midi, self.pitch = [], [], {}
        self.put(SEQ + 0x64, 1)  # playing
        self.put(SEQ + 0x7f, 255)  # no pending MIDI Note Off
        self.put(SEQ + 0x82, 36)
        self.put(SEQ + 0x56, 7)
        self.put(0x20000790, 1)
        self.put(0x20000436, 1)
        for voice in range(3):
            self.put(SEQ + 2 + voice * 2, 65535, 2)  # all steps active
            self.put(SEQ + 0x25 + voice * 20, 255)
            self.put(PATTERN + 0x10 + voice * 64, 65535, 2)

    def put(self, addr, value, size=1):
        self.cpu.mem_write(addr, value.to_bytes(size, "little"))

    def observe(self, cpu, pc, size, context):
        # Stop at peripheral-facing functions and stock pattern actions.
        if pc == 0x1bcc:
            self.midi.append(cpu.reg_read(UC_ARM_REG_R0))
        elif pc == 0x6e80:
            self.pitch[cpu.reg_read(UC_ARM_REG_R0)] = cpu.reg_read(UC_ARM_REG_R1)
        elif pc in (0x6094, 0x60cc, 0x550c, 0x53f8):
            self.events.append((pc, cpu.reg_read(UC_ARM_REG_R0)))
        elif pc not in (0x17fc, 0xfe4, 0x1848, 0xf68, 0xdbc, 0x1894, 0x5930,
                        0x57cc, 0x4314, 0x44d8, 0x7250):
            return
        cpu.reg_write(UC_ARM_REG_PC, cpu.reg_read(UC_ARM_REG_LR))

    def call(self, entry, arg0=0, arg1=0):
        c = self.cpu
        c.reg_write(UC_ARM_REG_LR, RETURN | 1)
        c.reg_write(UC_ARM_REG_R0, arg0)
        c.reg_write(UC_ARM_REG_R1, arg1)
        c.emu_start(entry | 1, RETURN, count=5000)
        if c.reg_read(UC_ARM_REG_PC) != RETURN or c.reg_read(UC_ARM_REG_SP) != 0x20002000:
            raise AssertionError(f"Unbalanced return from {entry:#x}")

    def memory(self, down):
        self.call(0x7ac8, 0, int(down))

    def pads(self, *numbers):
        self.call(0x7d58, sum(1 << (n - 1) for n in numbers))

    def step(self, number, note=48, velocity=96, slides=0):
        position = number - 1
        for voice in range(3):
            self.put(SEQ + 12 + voice, position)
            track = PATTERN + voice * 64
            self.put(track + 0x14, slides, 2)
            self.put(track + 0x20 + position * 3, note)
        self.put(PATTERN + 0xd0 + position, velocity)
        before = bytes(self.cpu.mem_read(PATTERN, 0xe0))
        self.midi.clear()
        self.pitch.clear()
        self.call(0x4f18)
        if self.cpu.mem_read(PATTERN, 0xe0) != before:
            raise AssertionError("Sequencer wrote to pattern")
        return list(self.midi)
