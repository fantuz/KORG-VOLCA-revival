"""Check raw-byte ARM traces against the musical and independent timing models."""

from hashlib import sha256
from random import Random
import unittest

from rhythm.midi import CLOCK, CONTINUE, SPP, START, STOP, MidiClock, pointer
from rhythm.transport import Position
from .lab import Play, assemble
from .midi import MidiFirmware, Trace
from .viewer import PAGE, render


MODELS = ("bass", "keys")
PADS = (2, 5, 16)


class MidiFirmwareTests(unittest.TestCase):
    def test_viewer_replays_the_assembled_programs(self):
        self.assertEqual(PAGE.read_text(encoding="utf-8"), render())

    def test_reviewed_builds(self):
        for model, digest in (
            ("bass", "836277d8797f39fa4fd0c2318058d6845bbb498c38e2d9e1c4f968df59785e24"),
            ("keys", "ee941e0b6d291aaa9edc0e9feb475609f8b5ac5e2e2e0cb571f2ce1287218eeb"),
        ):
            self.assertEqual(sha256(assemble(model, midi=True)).hexdigest(), digest)

    def test_every_pointer_on_a_short_loop(self):
        data = b"".join(pointer(i) + bytes([CONTINUE, CLOCK, STOP]) for i in range(16384))
        for model in MODELS:
            receiver = MidiFirmware(model, {}, active_steps=reversed(PADS))
            trace = receiver.feed(data)
            self.assertEqual(len(trace.positions), 16384)
            self.assertFalse(trace.notes)
            for i, (offset, pos) in enumerate(trace.positions):
                self.assertEqual(offset, 6 * i + 4)
                self.assertEqual(pos, Position(i, i // 3 + 1, PADS[i % 3]))
            self.assertEqual(receiver.next_clock, 16383 * 6 + 1)

    def test_bass_slide_and_keys_tie_across_loop_after_seek(self):
        data = pointer(63) + bytes([CONTINUE] + [CLOCK] * 7 + [STOP, STOP])
        bass = MidiFirmware("bass", {16: Play((36,), 6, velocity=127, pad=15),
                                     1: Play((36,), 6, True, 127, pad=15)})
        keys = MidiFirmware("keys", {16: Play((48, 52, 55), 6), 1: Play((53, 57, 60), 6, True)})
        bt, kt = bass.feed(data), keys.feed(data)
        self.assertEqual(bt.positions, kt.positions)
        self.assertEqual(bt.positions, ((4, Position(63, 4, 16)), (10, Position(64, 5, 1))))
        self.assertEqual(bt.notes, ((4, 36, 88), (10, 43, 127), (10, 36, 0), (11, 43, 0)))
        self.assertEqual(kt.notes, ((4, 48, 100), (4, 52, 100), (4, 55, 100),
                                    (10, 52, 0), (10, 55, 0), (10, 53, 100), (10, 57, 100),
                                    (11, 48, 0), (11, 53, 0), (11, 57, 0)))
        self.assertFalse(keys.held or bass.held)

    def test_partial_stop_no_retrigger_until_boundary(self):
        for model in MODELS:
            for n in range(1, 7):
                r = MidiFirmware(model, {2: Play((0,), 16), 5: Play((52,), 16)}, active_steps=PADS)
                r.feed(bytes([START] + [CLOCK] * n))
                self.assertEqual(r.held, (0,))
                self.assertEqual(r.feed(bytes([STOP, STOP] + [CLOCK] * 8)).notes, ((n + 1, 0, 0),))
                self.assertEqual(r.next_clock, n)
                self.assertEqual(r.feed(bytes([CONTINUE] + [CLOCK] * (6 - n))), Trace((), ()))
                self.assertEqual(r.feed(bytes([CLOCK])).notes, ((18, 52, 100),))
                self.assertEqual(r.feed(bytes([STOP, START, CLOCK])).notes,
                                 ((19, 52, 0), (21, 0, 100)))

    def test_realtime_bytes_in_pointer_and_interrupted_pointer(self):
        for model in MODELS:
            r = MidiFirmware(model, {})
            # Data bytes following a complete pointer cannot act as a new pointer.
            for byte in [SPP, 1, 0xFE, CLOCK, STOP, 0xFD, 1, 10, 11, CONTINUE]:
                self.assertEqual(r.feed(bytes([byte])), Trace((), ()))
            self.assertEqual(r.feed(bytes([CLOCK])).positions, ((10, Position(129, 9, 2)),))
            # Redundant transport commands and a live seek cannot move the cursor.
            r.feed(bytes([START, CONTINUE, SPP, 0, 0]))
            self.assertEqual(r.next_clock, 775)
            # A channel status interrupts F2. An F8 still advances amid channel data.
            trace = r.feed(bytes([STOP, SPP, 1, 0x90, 0, 127, CONTINUE, 0x90, 42,
                                  CLOCK, 110, CLOCK, CLOCK, CLOCK, CLOCK, CLOCK]))
            self.assertEqual(trace.positions[-1][1], Position(130, 9, 3))
            # A second F2 replaces the incomplete first one, then Start wins.
            r.feed(bytes([STOP, SPP, 9, SPP, 3, 0]))
            self.assertEqual(r.next_clock, 18)
            r.feed(bytes([START, CLOCK]))
            self.assertEqual(r.next_clock, 1)

    def test_tempo_division_and_partial_seek(self):
        for divisor in (1, 2, 4):
            period = 6 * divisor
            r = MidiFirmware("keys", {1: Play((48, 52, 55), 3)}, divisor=divisor)
            self.assertEqual(r.feed(bytes([START])), Trace((), ()))
            trace = r.feed(bytes([CLOCK] * 24))
            self.assertEqual([i for i, _ in trace.positions], list(range(1, 25, period)))
            self.assertEqual([i for i, _, v in trace.notes if not v], [4] * 3)
            for position in (1, 2, 3, 47, 48, 61, 63, 64, 16383):
                data = bytes([STOP]) + pointer(position) + bytes([CONTINUE])
                r.feed(data)
                wait = (-6 * position) % period
                self.assertEqual(r.feed(bytes([CLOCK] * wait)), Trace((), ()))
                trace = r.feed(bytes([CLOCK]))
                self.assertEqual(trace.positions[0][1].index, (6 * position + wait) // period)

    def test_active_rest_is_timed_and_accent_uses_printed_step(self):
        r = MidiFirmware("bass", {2: Play((36,), 12, velocity=127, pad=15),
                                  16: Play((36,), 12, velocity=127, pad=16)}, active_steps=PADS)
        trace = r.feed(bytes([START] + [CLOCK] * 13 + [STOP]))
        self.assertEqual([p.step for _, p in trace.positions], [2, 5, 16])
        self.assertEqual(trace.notes, ((1, 36, 88), (7, 36, 0), (13, 48, 88), (14, 48, 0)))

    def test_long_stream_split_and_reference(self):
        rng = Random(3013)
        parts = [bytes([START] + [CLOCK] * 385)]
        for _ in range(180):
            parts.append(rng.choice([bytes([CLOCK]) * rng.randrange(1, 33),
                                     bytes([STOP]) + pointer(rng.randrange(16384)) + bytes([CONTINUE]),
                                     bytes([0x90, 0x42, CLOCK, 0x50, 0xFE]),
                                     bytes([STOP, CLOCK, CONTINUE, CLOCK]),
                                     bytes([SPP, 8, START, CLOCK, 0, 0xFA, 0xFB])]))
        stream = b"".join(parts) + bytes([STOP])
        for model, divisor in (("bass", 1), ("keys", 1), ("keys", 2), ("keys", 4)):
            notes = (49,) if model == "bass" else (49, 52, 56)
            pattern = {2: Play(notes, 9), 16: Play(notes, 7, link=True)}
            ref = MidiClock(PADS, divisor=divisor)
            expected = [(i, p) for i, b in enumerate(stream) if (p := ref.receive(b)) is not None]
            full = MidiFirmware(model, pattern, active_steps=PADS, divisor=divisor)
            trace = full.feed(stream)
            self.assertEqual(list(trace.positions), expected)
            chunked = MidiFirmware(model, pattern, active_steps=PADS, divisor=divisor)
            events, positions = [], []
            while chunked.offset < len(stream):
                start = chunked.offset
                piece = chunked.feed(stream[start:start + rng.randint(1, 43)])
                events.extend(piece.notes)
                positions.extend(piece.positions)
            self.assertEqual(trace, Trace(tuple(positions), tuple(events)))
            self.assertEqual(full.next_clock, chunked.next_clock)
            self.assertFalse(full.running or full.held or chunked.held)

    def test_internal_clock_and_validation(self):
        for model in MODELS:
            r = MidiFirmware(model, {1: Play((36,))}, source="internal")
            self.assertEqual(r.feed(pointer(42) + bytes([CONTINUE, CLOCK, STOP, START, CLOCK])),
                             Trace((), ()))
            self.assertEqual(r.next_clock, 0)
            self.assertFalse(r.running)
            with self.assertRaises(ValueError):
                r.feed([START])
        for options in (dict(active_steps=[]), dict(divisor=2), dict(source="bad"),
                        dict(active_steps=[1, 1])):
            with self.assertRaises(ValueError):
                MidiFirmware("bass", {}, **options)
        for pattern in ({2: Play((36,), step=5)}, {0: Play((0,))}, {2: None}, {3: Play((128,))}):
            with self.assertRaises(ValueError):
                MidiFirmware("bass", pattern, active_steps=[1])
