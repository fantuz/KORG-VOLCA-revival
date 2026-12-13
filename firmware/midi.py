"""Stream MIDI bytes to the two emulated programs without opening any ports."""

from dataclasses import dataclass, replace
from hashlib import sha256
from struct import iter_unpack, unpack

from unicorn import UC_PROT_READ, UC_PROT_WRITE
from unicorn.arm_const import UC_ARM_REG_PC, UC_ARM_REG_R6, UC_ARM_REG_R7, UC_ARM_REG_SP

from rhythm.midi import CLOCK, CONTINUE, STOP, clocks_per_step, pointer
from rhythm.transport import STEPS, Position, check_step, ordered_steps
from .lab import CODE, END, POISON, RAM, SCORE, STACK, TRACE, Play, assemble, packet, virtual_cpu

POSITIONS = 0x8000
CHUNK = 128  # Even six note events per byte fit in one trace page.


@dataclass(frozen=True)
class Trace:
    positions: tuple[tuple[int, Position], ...]  # input byte offset, position
    notes: tuple[tuple[int, int, int], ...]       # offset, pitch, velocity (0 releases)


def pattern_bytes(model, pattern, active):
    """Validate even skipped steps. Missing entries are explicit rests."""
    packets = {}
    for step, frame in pattern.items():
        check_step(step)
        if not isinstance(frame, Play):
            raise ValueError("Supply Play objects, omitting rests")
        if model == "bass":
            if type(frame.step) is not int or frame.step not in (1, step):
                raise ValueError("Bass step disagrees with the pattern location")
            frame = replace(frame, step=step)
        packets[step] = packet(model, frame)
    rest = packet(model, "rest")
    return b"".join(packets.get(step, rest)[:7] + bytes([step]) for step in active)


class MidiFirmware:
    """One persistent virtual receiver. The input buffer boundary has no musical effect."""

    def __init__(self, model, pattern, *, active_steps=STEPS, source="auto", divisor=1):
        period = clocks_per_step(divisor, source)
        if model == "bass" and divisor != 1:
            raise ValueError("Only Keys supports divided tempo here")
        self.code = assemble(model, midi=True)
        active = ordered_steps(active_steps)
        self.cpu = cpu = virtual_cpu(self.code)
        cpu.mem_map(POSITIONS, 4096, UC_PROT_READ | UC_PROT_WRITE)
        cpu.mem_write(SCORE + 8, pattern_bytes(model, pattern, active))
        cpu.mem_write(SCORE, bytes((0, source == "auto", period, len(active), 1)))
        self.offset = 0
        self._consume(b"")
        cpu.mem_write(SCORE + 4, bytes(1))

    @property
    def running(self):
        return bool(self.cpu.mem_read(RAM + 20, 1)[0])

    @property
    def next_clock(self):
        return int.from_bytes(self.cpu.mem_read(RAM + 16, 4), "little")

    @property
    def held(self):
        count, _, *notes = self.cpu.mem_read(RAM, 5)
        return tuple(notes[:count])

    def _consume(self, chunk):
        cpu = self.cpu
        cpu.mem_write(TRACE, POISON)
        cpu.mem_write(POSITIONS, POISON)
        cpu.mem_write(SCORE, bytes([len(chunk)]))
        if chunk:
            cpu.mem_write(SCORE + 256, chunk)
        cpu.emu_start(CODE | 1, END, count=1800 * (len(chunk) + 1))
        end = unpack("<I", cpu.mem_read(RAM + 24, 4))[0]
        if (cpu.reg_read(UC_ARM_REG_PC) != END or cpu.reg_read(UC_ARM_REG_SP) != STACK
                or cpu.reg_read(UC_ARM_REG_R7) != len(chunk)
                or cpu.mem_read(RAM + 28, 4096 - 28 - 56) != POISON[28:-56]
                or cpu.mem_read(RAM, 1)[0] > 3):
            raise RuntimeError("MIDI program exceeded its execution or state budget")

        def records(page, size, limit, fmt):
            if not 0 <= size <= limit * len(chunk) or cpu.mem_read(
                    page + size, 4096 - size) != POISON[size:]:
                raise RuntimeError("MIDI trace bounds check failed")
            if size:
                yield from iter_unpack(fmt, cpu.mem_read(page, size))

        positions = records(POSITIONS, end - POSITIONS, 12, "<HHII")
        notes = records(TRACE, cpu.reg_read(UC_ARM_REG_R6) - TRACE, 24, "<HBB")
        result = Trace(tuple((self.offset + i, Position(index, loop, step))
                             for i, step, index, loop in positions),
                       tuple((self.offset + i, pitch, vel) for i, pitch, vel in notes))
        self.offset += len(chunk)
        return result

    def feed(self, data):
        if not isinstance(data, bytes):
            raise ValueError("Supply raw MIDI bytes")
        positions, notes = [], []
        for i in range(0, len(data), CHUNK):
            result = self._consume(data[i:i + CHUNK])
            positions.extend(result.positions)
            notes.extend(result.notes)
        return Trace(tuple(positions), tuple(notes))


if __name__ == "__main__":
    # Locate to the last step of pass four, play into pass five, stop.
    stream = pointer(63) + bytes([CONTINUE] + [CLOCK] * 7 + [STOP])
    for name, pattern in (
        ("bass", {16: Play((36,), 6, velocity=127, pad=15),
                  1: Play((36,), 6, link=True, velocity=127, pad=15)}),
        ("keys", {16: Play((48, 52, 55), 6), 1: Play((53, 57, 60), 6, link=True)}),
    ):
        receiver = MidiFirmware(name, pattern)
        trace = receiver.feed(stream)
        print(name, len(receiver.code), "bytes, SHA-256", sha256(receiver.code).hexdigest())
        for offset, pos in trace.positions:
            print(f"  byte {offset:2}   pass {pos.pass_number}   step {pos.step:2}")
        for offset, pitch, velocity in trace.notes:
            print(f"  byte {offset:2}   pitch {pitch:3}   " + (f"on {velocity}" if velocity else "off"))
