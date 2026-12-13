"""Rebuild the offline viewer's examples by running the virtual MIDI receivers."""

import json
from pathlib import Path

from .midi import MidiFirmware, Play
from rhythm.midi import CLOCK, CONTINUE, START, STOP, pointer
from rhythm.transport import STEPS


PAGE = Path(__file__).with_name("transport.html")
MARKER = '<script type="application/json" id="traces">'


def examples():
    def seek(index, clocks):
        return pointer(index) + bytes([CONTINUE] + [CLOCK] * clocks + [STOP])

    pause = bytes([START, CLOCK, CLOCK, CLOCK, STOP, CLOCK, CLOCK, CONTINUE,
                   CLOCK, CLOCK, CLOCK, CLOCK, STOP])
    cases = [
        ("Loop boundary", "Watch byte 10. Bass overlaps two pitches for a slide. Keys keeps C3 sounding through the change.", seek(63, 7), STEPS, 1, 10),
        ("Stop and Continue", "Stop releases both parts. Two clocks pass while stopped. Continue preserves the three remaining clocks before the next step.", pause, STEPS, 1, 7),
        ("Three active steps", "Position 11 reaches step 16 of pass four. Step 2 begins pass five. Step 5 is a rest and still takes six clocks.", seek(11, 19), (2, 5, 16), 1, 16),
        ("Keys at half tempo", "The seek lands halfway through a Keys step. Bass plays immediately. Keys waits six clocks, then joins on step 2.", seek(1, 13), STEPS, 2, 10),
        ("Keys at quarter tempo", "The seek lands six clocks into a 24-clock Keys step. The next Keys attack arrives 18 clocks after Bass starts.", seek(1, 19), STEPS, 4, 22),
    ]
    for title, hint, data, active, ratio, focus in cases:
        lanes = []
        for model, divisor in (("bass", 1), ("keys", ratio)):
            pattern = {}
            for step in active:
                if step == 5:
                    continue
                if model == "bass":
                    pattern[step] = Play((36,), gate=6, link=True, velocity=127, pad=15)
                else:
                    chord = (48, 52, 55) if step in (1, 16) else (53, 57, 60)
                    if title == "Loop boundary" and step == 1:
                        chord = (53, 57, 60)
                    pattern[step] = Play(chord, gate=6 * divisor, link=True)
            receiver = MidiFirmware(model, pattern, active_steps=active, divisor=divisor)
            rows = []
            last = None
            for byte in data:
                trace = receiver.feed(bytes([byte]))
                if trace.positions:
                    pos = trace.positions[0][1]
                    last = [pos.pass_number, pos.step]
                rows.append([last, receiver.held, [e[1:] for e in trace.notes]])
            lanes.append(rows)
        yield dict(title=title, hint=hint, data=list(data), active=active, divisor=ratio,
                   focus=focus, lanes=lanes)


def render():
    head, body = PAGE.read_text(encoding="utf-8").split(MARKER)
    tail = body[body.index("</script>"):]
    data = json.dumps(list(examples()), separators=(",", ":")).replace("<", "\\u003c")
    return head + MARKER + data + tail


if __name__ == "__main__":
    PAGE.write_text(render(), encoding="utf-8", newline="\n")
