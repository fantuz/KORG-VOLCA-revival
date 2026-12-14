"""Editable scores for Test firmware 03. Validation needs only standard Python.

Archive the input score before emulation. In particular the virtual Bass
packs only active steps into its playback table, losing skipped notes.
"""

from copy import deepcopy


def _fields(obj, *names):
    if type(obj) is not dict or obj.keys() != set(names):
        raise ValueError(f"Expected exactly these fields: {', '.join(names)}")


def _number(value, low, high, name):
    if type(value) is not int or not low <= value <= high:
        raise ValueError(f"Expected integer {name} in {low}..{high}")


def _array(items, low, high, name):
    if type(items) is not list or not low <= len(items) <= high:
        raise ValueError(f"Expected {low}..{high} {name} entries")
    return items


def _selection(data, name, minimum, maximum):
    items = _array(data[name], minimum, maximum, name)
    for n in items:
        _number(n, 1, maximum, name)
    if len(items) != len(set(items)):
        raise ValueError(f"Duplicate {name} entry")


def _events(items, *, bass=False, length=16):
    position = "step" if bass else "tick"
    low = 1 if bass else 0
    seen = set()
    for event in _array(items, 0, length, "event"):
        rest = not bass and type(event) is dict and "rest" in event
        if rest:
            _fields(event, "tick", "rest")
            if event["rest"] is not True:
                raise ValueError("A Keys rest must be true")
        elif bass:
            _fields(event, "step", "pitch", "gate", "link", "velocity", "pad")
            _number(event["pitch"], 0, 127, "pitch")
            if event["pad"] is not None:
                _number(event["pad"], 15, 16, "Groove pad")
        else:
            _fields(event, "tick", "pitches", "gate", "link", "velocity")
            notes = _array(event["pitches"], 1, 3, "pitch")
            for pitch in notes:
                _number(pitch, 0, 127, "pitch")
            if notes != sorted(notes):
                raise ValueError("Keys pitches must be in ascending order")

        at = event[position]
        _number(at, low, low + length - 1, position)
        if at in seen:
            raise ValueError(f"Duplicate event at {position} {at}")
        seen.add(at)
        if not rest:
            _number(event["gate"], 1, 255, "gate")
            _number(event["velocity"], 0 if bass else 1, 255 if bass else 127, "velocity")
            if type(event["link"]) is not bool:
                raise ValueError("Expected a boolean link")


def validate(model, data):
    """Check one complete JSON pattern, including notes outside the active mask."""
    if model == "bass":
        _fields(data, "lanes", "muted")
        _selection(data, "muted", 0, 3)
        for lane in _array(data["lanes"], 1, 3, "lane"):
            _fields(lane, "active", "events")
            _selection(lane, "active", 1, 16)
            _events(lane["events"], bass=True)
    elif model == "keys":
        _fields(data, "steps", "divisor", "cutoff", "delay_time", "smooth", "events")
        steps = data["steps"]
        _number(steps, 1, 16, "loop length")
        if type(data["divisor"]) is not int or data["divisor"] not in (1, 2, 4):
            raise ValueError("Expected a Keys tempo divisor of 1, 2 or 4")
        if type(data["smooth"]) is not bool:
            raise ValueError("Expected a boolean motion smoothing setting")
        for name in ("cutoff", "delay_time"):
            if data[name] is not None:
                for value in _array(data[name], steps, steps, name):
                    _number(value, 0, 127, name)
        _events(data["events"], length=24 * steps)
    else:
        raise ValueError("Choose bass or keys")


def _attack(frame):
    return dict(gate=frame.gate, link=frame.link, velocity=frame.velocity)


def bass(*lanes, muted=()):
    """Turn the original Lane objects into a JSON score before masking."""
    from firmware.performance import Lane, Play

    parts = []
    for lane in lanes:
        if not isinstance(lane, Lane):
            raise ValueError("Expected a Bass Lane")
        events = []
        for step, note in lane.pattern.items():
            if (not isinstance(note, Play) or len(note.pitches) != 1
                    or type(note.step) is not int or note.step not in (1, step)):
                raise ValueError("Expected one Bass pitch at its printed step")
            events.append(dict(step=step, pitch=note.pitches[0], pad=note.pad, **_attack(note)))
        parts.append(dict(active=list(lane.active), events=events))
    score = dict(lanes=parts, muted=list(muted))
    validate("bass", score)
    return score


def keys(events, *, steps=16, divisor=1, cutoff=None, delay_time=None, smooth=False):
    """Capture the original Flux events and anchors, before voice leading."""
    from firmware.performance import Play

    changes = []
    for tick, chord in events.items():
        if chord == "rest":
            changes.append(dict(tick=tick, rest=True))
        elif (isinstance(chord, Play) and chord.pad is None
              and type(chord.step) is int and chord.step == 1):
            changes.append(dict(tick=tick, pitches=list(chord.pitches), **_attack(chord)))
        else:
            raise ValueError("Expected a Keys chord or rest")
    score = dict(steps=steps, divisor=divisor, smooth=smooth, events=changes,
                 cutoff=None if cutoff is None else list(cutoff),
                 delay_time=None if delay_time is None else list(delay_time))
    validate("keys", score)
    return score


def decode(model, data, *, timeout_us=None, resume="phase"):
    """Reopen a score on a fresh stopped emulator, with external clock enabled."""
    validate(model, data)
    from firmware.performance import Bass, Keys, Lane, Play

    if model == "bass":
        if resume != "phase":
            raise ValueError("Alternate motion on Continue applies only to Keys")

        class RecalledBass(Bass):
            def mute(self, vco, muted=True):
                result = super().mute(vco, muted)
                selection = self._library_score["muted"]
                if muted and vco not in selection:
                    selection.append(vco)
                elif not muted and vco in selection:
                    selection.remove(vco)
                return result

        lanes = []
        for part in data["lanes"]:
            notes = {e["step"]: Play((e["pitch"],), e["gate"], e["link"], e["velocity"],
                                     step=e["step"], pad=e["pad"]) for e in part["events"]}
            lanes.append(Lane(notes, tuple(part["active"])))
        player = RecalledBass(*lanes, timeout_us=timeout_us)
        player._library_score = deepcopy(data)
        for vco in data["muted"]:
            player.mute(vco)
    else:
        events = {e["tick"]: "rest" if "rest" in e else
                  Play(tuple(e["pitches"]), e["gate"], e["link"], e["velocity"])
                  for e in data["events"]}
        player = Keys(events, steps=data["steps"], divisor=data["divisor"], smooth=data["smooth"],
                      cutoff=data["cutoff"], delay_time=data["delay_time"], timeout_us=timeout_us,
                      resume=resume)
        player._library_score = deepcopy(data)
    return player


def encode(player):
    """Copy a decoded pattern and current mutes, excluding transport and held notes."""
    if not hasattr(player, "_library_score"):
        raise ValueError("Use bass() or keys() on original inputs, or encode a decoded player")
    return deepcopy(player._library_score)


def example(model):
    """Small independent fixtures that need no assembly packages."""
    if model == "bass":
        return dict(lanes=[dict(active=[1, 3, 4], events=[
            dict(step=1, pitch=36, gate=6, link=False, velocity=114, pad=None),
            dict(step=2, pitch=43, gate=4, link=False, velocity=127, pad=15),
            dict(step=3, pitch=39, gate=4, link=True, velocity=95, pad=None),
        ])], muted=[2])
    if model == "keys":
        return dict(steps=2, divisor=2, cutoff=[22, 98], delay_time=[48, 36], smooth=True, events=[
            dict(tick=3, pitches=[60, 63, 67], gate=28, link=False, velocity=90),
            dict(tick=28, pitches=[63, 67, 70], gate=20, link=True, velocity=86),
            dict(tick=46, rest=True),
        ])
    raise ValueError("Choose bass or keys")
