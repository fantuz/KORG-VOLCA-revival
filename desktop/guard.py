"""Parse the Windows preflight's fixed markers. Never copy raw installer log text."""

import re


ROLES = ("executable", "editor", "metadata")
BUSY = "Studio setup guard: busy destination"
MARKER = "Studio probe: "
LINE = re.compile(r"(executable|editor|metadata) (waiting|refused|absent|ready|close-failed) ([1-5]) (-?[0-9]{1,10})")


def decode(data):
    # Inno versions can use UTF-16LE or single-byte/UTF-8 logs. The only
    # material we retain is a closed vocabulary of ASCII fields and integers.
    return data.decode("utf-16-le" if b"\x00" in data[:256] else "ascii", errors="replace")


def decision(role, result, errors):
    code = errors[-1]
    reason = {"ready": "available", "absent": "missing", "close-failed": "close-error"}.get(
        result, {32: "sharing", 33: "lock", 5: "access-denied"}.get(code, "other"))
    return dict(fileRole=role, decision=result, reason=reason, winerror=code,
                attempts=len(errors), codes=errors)


def parse(data):
    """Return only complete, sequential probe decisions. Empty means unconfirmed."""
    records = []
    errors = []
    for line in decode(data).splitlines():
        if MARKER not in line:
            continue
        match = LINE.fullmatch(line.partition(MARKER)[2])
        if not match or len(records) == len(ROLES):
            return []
        role, result, attempt, code = match.groups()
        attempt, code = int(attempt), int(code)
        if (role != ROLES[len(records)] or attempt != len(errors) + 1
                or not -(2**31) <= code < 2**31 or (result == "ready") != (code == 0)
                or (result == "absent" and (attempt != 1 or code not in (2, 3)))
                or (result == "waiting" and attempt == 5)
                or (result == "refused" and attempt != 5)
                or (records and records[-1]["decision"] not in ("absent", "ready"))):
            return []
        errors.append(code)
        if result != "waiting":
            records.append(decision(role, result, errors))
            errors = []
    if not records or errors:
        return []
    if len(records) != len(ROLES) and records[-1]["decision"] not in ("refused", "close-failed"):
        return []
    return records
