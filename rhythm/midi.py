"""Offline MIDI transport reference. Each receiver follows one loop."""

from .transport import STEPS, Transport

SPP, CLOCK, START, CONTINUE, STOP = 0xF2, 0xF8, 0xFA, 0xFB, 0xFC


def pointer(position):
    """Encode a 14-bit MIDI song position, in groups of six clocks."""
    if type(position) is not int or not 0 <= position < 16384:
        raise ValueError("Song position must be an integer in 0..16383")
    return bytes((SPP, position & 127, position >> 7))


def clocks_per_step(divisor, source):
    if type(divisor) is not int or divisor not in (1, 2, 4):
        raise ValueError("Choose tempo divisor 1, 2 or 4")
    if source not in ("auto", "internal"):
        raise ValueError("Choose auto or internal")
    return 6 * divisor


class MidiClock:
    """Drive a pattern or a Beats/Kick player from raw MIDI bytes.

    The reference counts a fractional step independently of Transport's
    position. The ARM implementation uses an absolute clock counter instead.
    """

    def __init__(self, active_steps=None, *, divisor=1, source="auto", player=None):
        self.period = clocks_per_step(divisor, source)
        self.enabled = source == "auto"
        self.running = False
        self.phase = 0
        self._pending = None
        if player is None:
            self.transport = Transport(STEPS if active_steps is None else active_steps)
            self._advance = self.transport.advance
        else:
            if active_steps is not None:
                raise ValueError("Set the active steps on the attached player")
            self.transport = player.transport
            self._advance = player.advance
            self.transport.stop()
            self.transport.seek(0)

    def receive(self, byte):
        """Return one Position or an attached player's events on a boundary, else None."""
        if type(byte) is not int or not 0 <= byte <= 255:
            raise ValueError("Expected a MIDI byte")
        if not self.enabled:
            return None
        if byte >= CLOCK:
            if byte == STOP:
                self.transport.stop()
                self.running = False
            elif not self.running and byte in (START, CONTINUE):
                if byte == START:
                    self.transport.start()
                    self.phase = 0
                else:
                    self.transport.resume()
                self.running = True
            elif byte == CLOCK and self.running:
                boundary = self.phase == 0
                self.phase = (self.phase + 1) % self.period
                if boundary:
                    return self._advance()
        elif byte >= 128:
            self._pending = [] if byte == SPP else None
        elif self._pending is not None:
            self._pending.append(byte)
            if len(self._pending) == 2:
                low, high = self._pending
                self._pending = None
                if not self.running:
                    index, self.phase = divmod((low + 128 * high) * 6, self.period)
                    # A mid-step seek waits for the next boundary.
                    self.transport.seek(index + int(self.phase != 0))
        return None
