"""Test firmware 03. Virtual Bass VCO lanes and Keys Flux with motion."""

from dataclasses import dataclass
from hashlib import sha256
from struct import iter_unpack, pack, unpack

from unicorn import UC_PROT_READ, UC_PROT_WRITE
from unicorn.arm_const import UC_ARM_REG_PC, UC_ARM_REG_R6, UC_ARM_REG_R7, UC_ARM_REG_SP

from rhythm.midi import CLOCK, START, STOP, clocks_per_step
from rhythm.transport import STEPS, Position, ordered_steps
from .lab import CODE, END, POISON, RAM, SCORE, STACK, TRACE, Play, assemble, packet, virtual_cpu
from .midi import POSITIONS, pattern_bytes


@dataclass(frozen=True)
class Note:
    vco: int | None  # None for Keys. Bass VCOs remain separate even at unison.
    sub: int         # 0..3 in the rendered MIDI clock interval
    pitch: int
    velocity: int    # zero releases


@dataclass(frozen=True)
class Motion:
    sub: int
    tick: int        # pattern-relative tick
    cutoff: int | None
    delay_time: int | None


@dataclass(frozen=True)
class Result:
    notes: tuple[Note, ...] = ()
    positions: tuple[Position, ...] = ()  # Bass VCOs 1, 2, 3 in order
    motion: tuple[Motion, ...] = ()       # Keys only
    timed_out: bool = False


class _Receiver:
    """Deliver one MIDI byte at a time. Optional time is simulated, never wall time."""

    def __init__(self, model, header, tables, timeout_us, *, resume="phase"):
        if timeout_us is not None and (type(timeout_us) is not int or timeout_us <= 0):
            raise ValueError("Use a positive integer timeout in microseconds")
        self._timeout = timeout_us
        self._deadline = None
        self._now = 0
        self.code = assemble(model, performance=True, resume=resume)
        self.cpu = cpu = virtual_cpu(self.code)
        cpu.mem_map(POSITIONS, 4096, UC_PROT_READ | UC_PROT_WRITE)
        cpu.mem_write(SCORE, header)
        cpu.mem_write(SCORE + 512, tables)
        self._call()
        cpu.mem_write(SCORE + 4, bytes(1))

    @property
    def deadline(self):
        """Next virtual expiry in microseconds, if the clock watchdog is armed."""
        return self._deadline

    @property
    def running(self):
        return bool(self.cpu.mem_read(RAM + 20, 1)[0])

    @property
    def next_clock(self):
        return int.from_bytes(self.cpu.mem_read(RAM + 16, 4), "little")

    def _call(self, byte=None, *, expired=False):
        cpu = self.cpu
        cpu.mem_write(TRACE, POISON)
        cpu.mem_write(POSITIONS, POISON)
        cpu.mem_write(SCORE, bytes([byte is not None]))
        cpu.mem_write(SCORE + 6, bytes([expired]))
        if byte is not None:
            cpu.mem_write(SCORE + 256, bytes([byte]))
        cpu.emu_start(CODE | 1, END, count=7500)
        end = cpu.reg_read(UC_ARM_REG_R6) - TRACE
        aux = unpack("<I", cpu.mem_read(RAM + 24, 4))[0] - POSITIONS
        if (cpu.reg_read(UC_ARM_REG_PC) != END or cpu.reg_read(UC_ARM_REG_SP) != STACK
                or cpu.reg_read(UC_ARM_REG_R7) != int(byte is not None)
                or cpu.mem_read(RAM + 80, 4096 - 80 - 56) != POISON[80:-56]
                or not 0 <= end <= 4 * 6 * 4 or end % 4 or not 0 <= aux <= 36
                or cpu.mem_read(TRACE + end, 4096 - end) != POISON[end:]
                or cpu.mem_read(POSITIONS + aux, 4096 - aux) != POISON[aux:]):
            raise RuntimeError("Unexpected CPU return, stack or trace bounds")
        raw = cpu.mem_read(TRACE, end) if end else b""
        extra = cpu.mem_read(POSITIONS, aux) if aux else b""
        return self._decode(iter_unpack("<HBB", raw), extra)

    def poll(self, at_us):
        """Advance an optional virtual deadline without supplying a MIDI byte."""
        if type(at_us) is not int or at_us < self._now:
            raise ValueError("Use nondecreasing integer microseconds from zero")
        self._now = at_us
        if self._deadline is not None and at_us >= self._deadline:
            self._deadline = None
            result = self._call(expired=True)
            return Result(result.notes, timed_out=True)
        return Result()

    def receive(self, byte, *, at_us=None):
        if type(byte) is not int or not 0 <= byte <= 255:
            raise ValueError("Expected a MIDI byte")
        if self._timeout is not None and at_us is None:
            raise ValueError("With a timeout, timestamp every byte")
        gap = self.poll(at_us) if at_us is not None else Result()
        was_running = self.running
        result = self._call(byte)
        if self._timeout is not None:
            if not self.running:
                self._deadline = None
            elif not was_running or byte == CLOCK:
                self._deadline = at_us + self._timeout
        if gap.timed_out:
            return Result(gap.notes + result.notes, result.positions, result.motion, True)
        return result


@dataclass(frozen=True)
class Lane:
    pattern: dict[int, Play]
    active: tuple[int, ...] = STEPS


class Bass(_Receiver):
    """Supply one Lane per group, in printed VCO order."""

    def __init__(self, *lanes, source="auto", timeout_us=None):
        # 1 pattern for 123, 2 for 12|3, or 3 for 1|2|3.
        groups = {1: (0, 0, 0), 2: (0, 0, 1), 3: (0, 1, 2)}
        if len(lanes) not in groups or not all(isinstance(lane, Lane) for lane in lanes):
            raise ValueError("Supply one, two or three Bass lanes")
        tables = bytearray()
        descriptors = []
        for lane in lanes:
            steps = ordered_steps(lane.active)
            descriptors.append(pack("<HH", 512 + len(tables), len(steps)))
            tables.extend(pattern_bytes("bass", lane.pattern, steps))
        period = clocks_per_step(1, source)
        header = bytes([0, source == "auto", period, 0, 1, 0, 0, 0])
        header += b"".join(descriptors[i] for i in groups[len(lanes)])
        super().__init__("bass", header, bytes(tables), timeout_us)

    def mute(self, vco, muted=True):
        """Release just this oscillator. Unmuting waits for its next attack."""
        if type(vco) is not int or not 1 <= vco <= 3 or type(muted) is not bool:
            raise ValueError("Expected VCO 1..3 and a boolean mute state")
        mask = self.cpu.mem_read(SCORE + 5, 1)[0]
        bit = 1 << (vco - 1)
        self.cpu.mem_write(SCORE + 5, bytes([mask | bit if muted else mask & ~bit]))
        return self._call()

    @property
    def held(self):
        def pitch(offset):
            active, _, note = self.cpu.mem_read(RAM + offset, 3)
            return note if active else None
        return tuple(pitch(offset) for offset in (32, 48, 64))

    @staticmethod
    def _decode(records, extra):
        notes = tuple(Note(vco, 0, pitch, vel) for vco, pitch, vel in records)
        rows = tuple(iter_unpack("<HHII", extra))
        if rows and [r[0] for r in rows] != [1, 2, 3]:
            raise RuntimeError("Incomplete VCO trace")
        return Result(notes, tuple(Position(index, loop, step) for _, step, index, loop in rows))


class Keys(_Receiver):
    """Flux with phase, hold, glide or an optional two-clock ramp after aligned seeks."""

    def __init__(self, events, *, steps=16, divisor=1, cutoff=None, delay_time=None,
                 smooth=False, source="auto", timeout_us=None, resume="phase"):
        period = clocks_per_step(divisor, source)
        if type(steps) is not int or not 1 <= steps <= 16 or type(smooth) is not bool:
            raise ValueError("Use 1..16 steps and a boolean smoothing choice")
        table = bytearray(8 * 24 * steps)
        for tick, event in events.items():
            if type(tick) is not int or not 0 <= tick < 24 * steps or event is None:
                raise ValueError("Supply a chord or rest within the loop")
            table[tick * 8:tick * 8 + 8] = packet("keys", event)

        def anchors(values):
            if values is None:
                return bytes([255]) * 17
            values = tuple(values)
            if len(values) != steps or any(type(v) is not int or not 0 <= v <= 127 for v in values):
                raise ValueError("Supply one 0..127 motion value per step")
            return bytes(values + values[:1]).ljust(17, b"\xff")

        header = bytes([0, source == "auto", period, steps, 1, smooth, 0, divisor])
        header += anchors(cutoff) + anchors(delay_time)
        super().__init__("keys", header, bytes(table), timeout_us, resume=resume)

    @property
    def held(self):
        count, _, *pitches = self.cpu.mem_read(RAM, 5)
        return tuple(pitches[:count])

    @staticmethod
    def _decode(records, extra):
        notes = tuple(Note(None, sub, pitch, vel) for sub, pitch, vel in records)
        motion = tuple(Motion(sub, tick, None if cutoff == 255 else cutoff,
                              None if delay == 255 else delay)
                       for sub, tick, cutoff, delay in iter_unpack("<HHHH", extra))
        return Result(notes, motion=motion)


def example():
    bass = Bass(*(Lane({n: Play((pitch,), 6) for n in range(1, count + 1)},
                       tuple(range(1, count + 1))) for count, pitch in ((3, 36), (4, 43), (5, 48))))
    keys = Keys({3: Play((48, 52, 55), 26), 29: Play((53, 57, 60), 22, link=True)},
                steps=2, cutoff=(20, 92), delay_time=(64, 16), smooth=True)
    return bass, keys


if __name__ == "__main__":
    bass, keys = example()
    for player in (bass, keys):
        print(type(player).__name__, len(player.code), "bytes, SHA-256", sha256(player.code).hexdigest())
        player.receive(START)
    for clock in range(361):
        row = bass.receive(CLOCK)
        if row.positions and (clock < 36 or clock >= 348):
            print("Bass clock", clock, "VCO steps", tuple(p.step for p in row.positions))
        if clock < 14:
            change = keys.receive(CLOCK)
            for sample in change.motion:
                notes = [(n.pitch, n.velocity) for n in change.notes if n.sub == sample.sub]
                if notes:
                    print("Keys tick", sample.tick, "cutoff", sample.cutoff,
                          "delay", sample.delay_time, "note events", notes)
    for player in (bass, keys):
        print(type(player).__name__, "Stop", player.receive(STOP).notes)
