"""Versioned personal music records. No device, firmware or MIDI access."""

from copy import deepcopy
from hashlib import sha256
import json
from pathlib import Path
import re

from monotribe.sequence import Pattern
from . import exchange, volca


FORMAT = "revival-library/1"
MODELS = ("bass", "keys", "monotribe")
ROLES = {"audio": (".wav", ".flac", ".aif", ".aiff"),
         "midi_in": (".mid", ".midi"), "midi_out": (".mid", ".midi"),
         "timing": (".csv",), "panel": (".jpg", ".jpeg", ".png")}
LIMIT = 4 * 1024 * 1024


def _object(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("Duplicate JSON key")
    return obj


def loads(raw):
    def reject(token):
        raise ValueError(f"Invalid JSON constant {token}")

    if len(raw) > LIMIT:
        raise ValueError("Library exceeds 4 MiB")
    try:
        return json.loads(raw.decode("utf-8-sig"), object_pairs_hook=_object,
                          parse_constant=reject)
    except RecursionError as error:
        raise ValueError("JSON nesting too deep") from error


def read(path):
    with Path(path).open("rb") as stream:
        return loads(stream.read(LIMIT + 1))


def dumps(obj):
    return (json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=2,
                       allow_nan=False) + "\n").encode("utf-8")


def _digest(obj):
    raw = json.dumps(obj, sort_keys=True, ensure_ascii=False, allow_nan=False,
                     separators=(",", ":")).encode("utf-8")
    return sha256(raw).hexdigest()


def _fields(value, keys):
    if type(value) is not dict or value.keys() != set(keys.split()):
        raise ValueError(f"Expected fields {keys}")


def _label(s):
    return type(s) is str and 0 < len(s) <= 256 and bool(s.strip()) and s.isprintable()


def _identifier(s):
    return _label(s) and re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,47}", s)


def _name(role, name):
    if (role not in ROLES or not _label(name)
            or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9 _.-]{0,119}", name)
            or not name.lower().endswith(ROLES[role])
            or re.fullmatch(r"(?i:con|prn|aux|nul|com[0-9]|lpt[0-9])", name.split(".")[0].strip())):
        raise ValueError("Use a simple local filename matching the media role")


def _performance(data, row, records):
    _fields(data, "bpm clock start program pattern")
    for field in ("bpm", "clock", "start", "program", "pattern"):
        value = data[field]
        if value is None:
            if not row["missing"]:
                raise ValueError(f"Document the missing {field}")
        elif field == "bpm":
            if type(value) is not int or not 1 <= value <= 999:
                raise ValueError("Use integer BPM or null")
        elif field == "start":
            if type(value) is not int or not 0 <= value < 2**53:
                raise ValueError("Use a zero-based starting position or null")
        elif field == "clock":
            if not _label(value):
                raise ValueError("Describe the clock or mark it unknown")
        else:
            ref = records.get(value) if _identifier(value) else None
            if not ref or ref["kind"] != field or ref["unit"] != row["unit"]:
                raise ValueError(f"Expected a {field} on the same unit")
            if ref["missing"] and not row["missing"]:
                raise ValueError("Document the incomplete linked record")
    if not row["missing"] and not (row["media"].keys() & {"audio", "midi_in", "midi_out", "timing"}):
        raise ValueError("A performance needs a capture or a documented gap")


def validate(library):
    """Validate the entire graph before following references. Return listed media names."""
    if type(library) is dict and library.get("format") == exchange.FORMAT:
        exchange.summary(library)
        return set()
    _fields(library, "format records")
    rows = library["records"]
    if library["format"] != FORMAT or type(rows) is not list or not rows:
        raise ValueError(f"Expected {FORMAT} and at least one record")
    records, units, names = {}, {}, {}
    for row in rows:
        _fields(row, "id unit model kind title missing media data")
        key, model, unit = row["id"], row["model"], row["unit"]
        if not _identifier(key) or key in records or not _identifier(unit):
            raise ValueError("Supply a unique record ID and a unit alias in lowercase")
        if model not in MODELS or units.setdefault(unit, model) != model:
            raise ValueError("Use one supported model per unit")
        if row["kind"] not in ("pattern", "program", "performance") or not _label(row["title"]):
            raise ValueError("Unknown kind or empty title")
        if type(row["missing"]) is not list or not all(map(_label, row["missing"])):
            raise ValueError("List unknowns in missing")
        if type(row["media"]) is not dict:
            raise ValueError("Expected a media object")
        if "midi_in" in row["media"] and row["media"].get("midi_out") == row["media"]["midi_in"]:
            raise ValueError("Keep incoming and outgoing MIDI captures separate")
        for role, name in row["media"].items():
            _name(role, name)
            if names.setdefault(name.lower(), name) != name:
                raise ValueError("Ambiguous media filenames")
        records[key] = row

    for row in rows:
        data, model = row["data"], row["model"]
        if row["kind"] == "performance":
            _performance(data, row, records)
        elif row["kind"] == "program":
            if (type(data) is not dict or (not data and not row["missing"])
                    or not all(_label(k) and _label(v) for k, v in data.items())):
                raise ValueError("Describe panel controls in words or list missing details")
        else:
            _fields(data, "slot score")
            slot, score = data["slot"], data["score"]
            if slot not in ("working", "unknown"):
                if model == "monotribe":
                    if slot != "saved":
                        raise ValueError("A Monotribe has one saved sequence in this model")
                elif type(slot) is not int or not 1 <= slot <= 8:
                    raise ValueError("Expected a sequence slot from 1 to 8")
            if (slot == "unknown" or score is None) and not row["missing"]:
                raise ValueError("List missing information for this pattern")
            if score is not None:
                if model == "monotribe":
                    Pattern.from_dict(score)
                else:
                    volca.validate(model, score)
    return set(names.values())


def coverage(library):
    """Map each unit's expected slots to recorded evidence, never to a restore verdict."""
    validate(library)
    result = {}
    for row in library["records"]:
        unit = row["unit"]
        if unit not in result:
            slots = ("saved",) if row["model"] == "monotribe" else range(1, 9)
            result[unit] = dict.fromkeys(("working", *slots), "unrecorded")
        if row["kind"] == "pattern":
            slot = row["data"]["slot"]
            state = "incomplete" if row["missing"] else "scored"
            if result[unit].get(slot, "unrecorded") != "unrecorded":
                state = "multiple"
            result[unit][slot] = state
    return result


def _fingerprints(names, folder):
    if names and folder is None:
        raise ValueError("Supply --media with the original files")
    result = {}
    for name in sorted(names):
        path = Path(folder) / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Missing regular media file {name}")
        h = sha256()
        size = 0
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(65536), b""):
                h.update(chunk)
                size += len(chunk)
        if not size:
            raise ValueError(f"Empty media file {name}")
        result[name] = {"bytes": size, "sha256": h.hexdigest()}
    return result


def pack(library, folder=None):
    files = _fingerprints(validate(library), folder)
    body = {"library": deepcopy(library), "files": files}
    result = dict(body, sha256=_digest(body))
    if len(dumps(result)) > LIMIT:
        raise ValueError("Packed library exceeds 4 MiB")
    return result


def reopen(bundle):
    """Verify structure and index only. Never open a referenced file implicitly."""
    _fields(bundle, "library files sha256")
    files = bundle["files"]
    if type(files) is not dict or files.keys() != validate(bundle["library"]):
        raise ValueError("Media inventory disagrees with records")
    for item in files.values():
        _fields(item, "bytes sha256")
        if (type(item["bytes"]) is not int or item["bytes"] <= 0
                or not _label(item["sha256"]) or not re.fullmatch("[a-f0-9]{64}", item["sha256"])):
            raise ValueError("Bad file fingerprint")
    if _digest(dict(library=bundle["library"], files=files)) != bundle["sha256"]:
        raise ValueError("Library checksum mismatch")
    return deepcopy(bundle["library"])


def verify(bundle, folder=None):
    library = reopen(bundle)
    for name, actual in _fingerprints(bundle["files"], folder).items():
        if actual != bundle["files"][name]:
            raise ValueError(f"Changed media file {name}")
    return library


def compare(before, after):
    """Compare saved entries by stable ID, including same-name media changes."""
    def index(library):
        return {row["id"]: row for row in library["records"]}

    old, new = reopen(before), reopen(after)
    yield from exchange.compare(old, new)
    left, right = index(old), index(new)
    for key in sorted(left.keys() | right.keys()):
        if key not in left or key not in right:
            yield key, "added" if key in right else "removed"
            continue
        a, b = left[key], right[key]
        changes = sorted(k for k in a if a[k] != b[k])
        if any(before["files"][f] != after["files"][f]
               for f in set(a["media"].values()) & set(b["media"].values())):
            changes.append("file bytes")
        if changes:
            yield key, ", ".join(changes)
