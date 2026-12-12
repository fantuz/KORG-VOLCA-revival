"""Read-only Bass rollback rehearsal. No I/O to a synth, player or programmer."""

from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

from unicorn import Uc, UC_ARCH_ARM, UC_MODE_MCLASS, UC_MODE_THUMB
from unicorn.arm_const import (
    UC_ARM_REG_R0, UC_ARM_REG_R1, UC_ARM_REG_R4, UC_ARM_REG_R5, UC_ARM_REG_R6,
    UC_ARM_REG_PC, UC_ARM_REG_SP,
)

from bass import build, codec

ARCHIVE = Path(__file__).parent / "private/bass/current/volcabass_updater_0102.zip"
LAB_HASH = "3f28f2b115b195488c15a1f8238aa106933e57a9939e78bd4eb5908af3b133c0"
GROOVE_HASH = "819339faa574e6249d764ea3f40b809419a3543bbd9b5adaea9b83f0dfa9305c"


def pair(profile="classic"):
    with ZipFile(ARCHIVE) as z:
        stock = z.read("volcabass_sys_0102.wav")
    lab = build.build(stock, profile)  # Verifies exact 1.02 WAV and image hashes.
    if sha256(lab).hexdigest() != {"classic": LAB_HASH, "groove": GROOVE_HASH}[profile]:
        raise ValueError("Rehearsal requires the exact reviewed build")
    return stock, lab


def packets(wav):
    image = codec.decode(wav)
    reader = codec._Reader(wav)
    reader.marker(10000)
    header = reader.data(32)
    if codec.encode(image, tuple(header[22:24])) != wav:
        raise ValueError("Unexpected package framing")
    return header, image, codec._trailer(image)


def rehearse(installed, incoming, keys, damage=False):
    """Run isolated parts of the 1.02 routines on synthetic peripheral data.

    Both known builds use the same stock updater. Stop before committing data.
    """
    if sha256(installed).hexdigest() not in (build.STOCK_WAV_HASH, LAB_HASH, GROOVE_HASH):
        raise ValueError("Unknown installed image")
    header, image, trailer = packets(incoming)
    cpu = Uc(UC_ARCH_ARM, UC_MODE_THUMB | UC_MODE_MCLASS)
    cpu.mem_map(0, 0x20000)
    cpu.mem_map(0x20000000, 0x2000)
    cpu.mem_write(0, codec.decode(installed))
    reg, read = cpu.reg_write, cpu.reg_read
    reg(UC_ARM_REG_SP, 0x20002000)

    def run(start, end, limit=500):
        cpu.emu_start(start | 1, end, count=limit)
        if read(UC_ARM_REG_PC) != end:
            raise RuntimeError(f"Unexpected execution at {read(UC_ARM_REG_PC):#x}")

    # Inject a synthetic panel report after the hardware scan. Run the
    # actual stock key lookup, startup dispatch and display selection.
    reg(UC_ARM_REG_R4, 0x20000360)
    cpu.mem_write(0x200003ad, bytes([keys]))
    run(0x1770, 0x17ca)
    if read(UC_ARM_REG_R0) not in (0x10, 0x11):
        raise ValueError("Not an updater selection")
    run(0xa5f8, 0x36a2)
    reg(UC_ARM_REG_R6, 0x20000578)
    run(0x3718, 0x3724)
    display = read(UC_ARM_REG_R1)

    # Substitute a decoded header for the analog receiver and skip only
    # the display subroutine. Never call any flash or peripheral routine.
    buf = 0x200011b4
    reg(UC_ARM_REG_R4, 0x20000578)
    cpu.mem_write(0x20000588, buf.to_bytes(4, "little"))
    cpu.mem_write(buf, header)
    run(0x379e, 0x37da)
    if read(UC_ARM_REG_R5):
        run(0x37de, 0x3800)
        cpu.emu_start(0x3801, 0x3802, count=1)
    else:
        run(0x37de, 0x3802)
    if read(UC_ARM_REG_PC) == 0x37ce:
        return display, "version rejected"
    if read(UC_ARM_REG_PC) != 0x3802:
        raise RuntimeError("Inconclusive header test")

    # Supply the transfer in staging RAM, then execute all 64 stock CRC
    # calculations at native emulation speed. No writes to physical flash.
    cpu.mem_write(0x10000, image)
    if damage:
        cpu.mem_write(0x10000, bytes([image[0] ^ 1]))
    cpu.mem_write(buf, trailer)
    reg(UC_ARM_REG_R4, buf)
    run(0x3890, 0x38d4, 6000000)
    if bytes(cpu.mem_read(buf + 128, 128)) != trailer:
        return display, "CRC mismatch"
    run(0x38d4, 0x38ea)
    return display, "staging checks passed"


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", choices=build.PROFILES, default="classic")
    profile = parser.parse_args().profile
    stock, lab = pair(profile)
    print("Bass profile", profile)
    for name, installed, incoming, keys, damage in (
        ("Stock to lab, standard", stock, lab, 0x84, False),
        ("Lab to stock, standard", lab, stock, 0x84, False),
        ("Lab to stock, alternate", lab, stock, 0x05, False),
        ("Lab to stock, damaged staging", lab, stock, 0x05, True),
    ):
        display, status = rehearse(installed, incoming, keys, damage)
        print(f"{name:32} display {display:08x}  {status}")
    print("Simulation ends before installation. No hardware recovery has been proven.")
