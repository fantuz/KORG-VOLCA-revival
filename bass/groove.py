"""Stock-independent reference for the Groove preset's pitch and dynamics."""


PULSE = (1, 4, 7, 9, 12, 15)


def tone(step, note, velocity, pad=None, *, recording=False):
    """Predict a fresh attack, given an already resolved performance pad."""
    if type(step) is not int or not 1 <= step <= 16:
        raise ValueError("Use a printed step from 1 to 16")
    if type(note) is not int or not 0 <= note <= 127:
        raise ValueError("Supply a MIDI note for a sounding step")
    if type(velocity) is not int or not 0 <= velocity <= 255:
        raise ValueError("Expected one stored velocity byte")
    if pad is not None and (type(pad) is not int or not 9 <= pad <= 16):
        raise ValueError("The performance layer uses only pads 9 through 16")
    if type(recording) is not bool:
        raise ValueError("Recording must be on or off")
    if recording:
        pad = None
    delta = 0
    if pad == 15:
        delta = 7 if step in PULSE else 0
    elif pad == 16:
        delta = 12 if step >= 13 else 0
    elif pad is not None:
        delta = (-12, -7, -5, 5, 7, 12)[pad - 9]
    pitch = note + delta
    if pitch > 127:
        pitch -= 12
    if pitch < 0:
        pitch += 12
    if not 1 <= velocity <= 126:
        velocity = 127 if recording or step in PULSE else 88
    return pitch, velocity


if __name__ == "__main__":
    for pad in (None, 15, 16):
        row = [tone(n, 36, 127, pad) for n in range(1, 17)]
        print(f"Pad {str(pad):4}  " + " ".join(f"{n:3}" for n, _ in row))
    print("MIDI vel  " + " ".join(f"{v:3}" for _, v in row))
