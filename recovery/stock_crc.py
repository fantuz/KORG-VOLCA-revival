"""Read-only CPU experiments on the six known 1 KiB CRC-table formats.

Run only the checksum arithmetic of the exact archived releases. Scratch
memory, input data and per-model register setup are synthetic. These tests
do not simulate a boot, eligibility, erase, commit or any physical device.
"""

from unicorn import (Uc, UC_ARCH_ARM, UC_MODE_MCLASS, UC_MODE_THUMB,
                     UC_PROT_READ, UC_PROT_WRITE, UC_PROT_EXEC)
from unicorn.arm_const import (
    UC_ARM_REG_PC, UC_ARM_REG_SP, UC_ARM_REG_R0, UC_ARM_REG_R1, UC_ARM_REG_R2,
    UC_ARM_REG_R4, UC_ARM_REG_R5, UC_ARM_REG_R6, UC_ARM_REG_R7,
    UC_ARM_REG_R8, UC_ARM_REG_R10,
)

from .check_signals import PROFILES, decoded, payload


# Offsets bound the computation after reception, ending before comparison.
# Modular and NuBass use the same routine twice on different source ranges.
LOOPS = {
    "bass": (0x3890, 0x38d4),
    "beats": (0x0978, 0x09c6),
    "keys": (0x3752, 0x379a),
    "monotribe-jp": (0x5f2e, 0x5f72),
    "modular": (0x19b8, 0x19c4),
    "nubass": (0x48bc, 0x48f8),
}
RAM = 0x20000000
TABLE = RAM + 0x100
STACK = RAM + 0x1000


def _calculate(model, code, staged):
    start, stop = LOOPS[model]
    size = len(code)
    count = size // 1024
    cpu = Uc(UC_ARCH_ARM, UC_MODE_THUMB | UC_MODE_MCLASS)
    cpu.mem_map(0, size, UC_PROT_READ | UC_PROT_EXEC)
    cpu.mem_write(0, code)
    cpu.mem_map(size, size, UC_PROT_READ)
    cpu.mem_write(size, staged)
    cpu.mem_map(RAM, 0x2000, UC_PROT_READ | UC_PROT_WRITE)
    result = TABLE + 2 * count

    def run(registers):
        for reg, value in registers.items():
            cpu.reg_write(reg, value)
        cpu.reg_write(UC_ARM_REG_SP, STACK)
        cpu.emu_start(start | 1, stop, timeout=5000000, count=size * 100)
        if cpu.reg_read(UC_ARM_REG_PC) != stop:
            raise RuntimeError(f"{model} checksum loop did not finish")

    if model == "bass":
        run({UC_ARM_REG_R4: TABLE})
    elif model == "beats":
        cpu.mem_write(STACK + 8, count.to_bytes(4, "little"))
        run({UC_ARM_REG_R6: size, UC_ARM_REG_R8: TABLE, UC_ARM_REG_R10: 2 * count})
    elif model == "keys":
        run({UC_ARM_REG_R5: result, UC_ARM_REG_R6: count})
    elif model == "monotribe-jp":
        run({UC_ARM_REG_R4: size, UC_ARM_REG_R6: result, UC_ARM_REG_R7: count})
    else:
        for offset, blocks in ((0, 32), (32, count - 32)):
            run({UC_ARM_REG_R0: size + 1024 * offset, UC_ARM_REG_R1: blocks,
                 UC_ARM_REG_R2: result + 2 * offset})
    return bytes(cpu.mem_read(result, 2 * count))


def rehearse(model):
    # Always obtain executable bytes from the SHA-256 checked stock ZIP.
    code, expected = decoded(model, payload(model))
    if _calculate(model, code, code) != expected:
        raise ValueError(f"{model} disagrees with the stock checksum table")
    blocks = len(expected) // 2
    # Disturb only a separate virtual copy, never the code or archive.
    # Probe both ends and, where applicable, both sides of the split.
    boundaries = [0, len(code) - 1]
    if model in ("modular", "nubass"):
        boundaries += [32767, 32768]
    for byte in boundaries:
        copy = bytearray(code)
        copy[byte] ^= 1
        found = _calculate(model, code, bytes(copy))
        changed = [i for i in range(blocks)
                   if found[i*2:i*2+2] != expected[i*2:i*2+2]]
        if changed != [byte // 1024]:
            raise ValueError(f"{model} corruption at byte {byte} not localized")
    return blocks, len(boundaries)


if __name__ == "__main__":
    for name in PROFILES:
        verified, faults = rehearse(name)
        print(f"{name}: {verified} stock CRC words matched, {faults} simulated errors localized")
