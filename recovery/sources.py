"""Review private declarations of which bytes came from a fresh controller read."""

from hashlib import sha256
import re

from librarian import catalog


FILENAME = "read-sources.json"
FORMAT = "revival-read-sources/1"
ORIGINS = ("device", "cache", "excluded", "fill", "restricted", "unknown")


def present(folder):
    path = folder / FILENAME
    return path.exists() or path.is_symlink()


def check_ranges(rows, size, label):
    """A list of disjoint source intervals for one file, never pooled across reads."""
    if not isinstance(rows, list):
        raise ValueError(f"{label} needs a list of source ranges")
    for row in rows:
        if (not isinstance(row, list) or len(row) != 3 or
                type(row[0]) is not int or type(row[1]) is not int or
                row[0] < 0 or row[1] <= 0 or row[0] + row[1] > size or
                row[2] not in ORIGINS):
            raise ValueError(f"Invalid {label} source range or origin")
    end = fresh = 0
    first = None
    for start, count, origin in sorted(rows):
        if start < end:
            raise ValueError(f"Overlapping {label} source ranges at {start:#x}")
        if start > end and first is None:
            first = f"missing at {end:#x}"
        if origin == "device":
            fresh += count
        elif first is None:
            first = f"{origin} at {start:#x}"
        end = start + count
    if fresh != size:
        first = first or f"missing at {end:#x}"
        count = size - fresh
        unit = "byte" if count == 1 else "bytes"
        raise ValueError(f"{label} lacks fresh read evidence for {count} {unit}, first {first}")


def check(folder, info, parts, previous):
    """Bind a service record to one capture. Session labels remain human assertions."""
    path = folder / FILENAME
    if path.is_symlink() or not path.is_file():
        raise ValueError(f"Expected a regular {folder.name}/{FILENAME} for every capture")
    with path.open("rb") as stream:
        raw = stream.read(catalog.LIMIT+1)
    record = catalog.loads(raw)
    if (not isinstance(record, dict) or set(record) != {"format", "identity", *parts} or
            record["format"] != FORMAT or record["identity"] != info):
        raise ValueError(f"Check {folder.name}/{FILENAME} format, identity and controller list")
    sessions = {}
    for name, data in parts.items():
        item = record[name]
        label = f"{folder.name}/{name}"
        if not isinstance(item, dict) or set(item) != {"session", "binary_sha256", "ranges"}:
            raise ValueError(f"Check {label} source fields")
        session = item["session"]
        if not isinstance(session, str) or not re.fullmatch(r"[a-z0-9][a-z0-9_.-]{0,63}", session):
            raise ValueError(f"Use a lowercase service session alias for {label}")
        if any(row["sessions"][name] == session for row in previous.values()):
            raise ValueError(f"Reused {name} service session in {folder.name}")
        if item["binary_sha256"] != sha256(data).hexdigest():
            raise ValueError(f"{label} binary differs from the service record")
        check_ranges(item["ranges"], len(data), label)
        sessions[name] = session
    return dict(sha256=sha256(raw).hexdigest(), sessions=sessions)
