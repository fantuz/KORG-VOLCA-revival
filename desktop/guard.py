"""Parse the Windows preflight's fixed markers. Never copy raw installer log text."""

import re
import time


ROLES = ("executable", "editor", "metadata")
BUSY = "Studio setup guard: busy destination"
MARKER = "Studio probe: "
FINAL = "Studio final: "
PLACEMENT = "Studio file: "
LINE = re.compile(r"(executable|editor|metadata) (waiting|refused|absent|ready|close-failed) ([1-9]) (-?[0-9]{1,10})")
SHARING_ATTEMPTS = 9
RECHECK_MS = 2000
POLL_MS = 100
# Leave room for timer granularity and the last read to finish within the gate.
FINAL_READ_MS = RECHECK_MS - 20
FOLLOW_END_MS = 10000
FOLLOW_INTERVAL_MS = 250
FINE_START_MS, FINE_END_MS, FINE_INTERVAL_MS = 6500, 7250, 25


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


def parse(data, *, legacy=False, final=False):
    """Return only complete, sequential probe decisions. Empty means unconfirmed."""
    records = []
    errors = []
    marker = FINAL if final else MARKER
    for line in decode(data).splitlines():
        if final and (records or errors) and MARKER in line:
            return []  # An initial check cannot follow the final pass.
        if marker not in line:
            continue
        match = LINE.fullmatch(line.partition(marker)[2])
        if not match or len(records) == len(ROLES):
            return []
        role, result, attempt, code = match.groups()
        attempt, code = int(attempt), int(code)
        retry = attempt < 5 or (not legacy and attempt < SHARING_ATTEMPTS
                                and code == 32 and all(c == 32 for c in errors))
        if (role != ROLES[len(records)] or attempt != len(errors) + 1
                or not -(2**31) <= code < 2**31 or (result == "ready") != (code == 0)
                or (result == "absent" and (attempt != 1 or code not in (2, 3)))
                or (result == "waiting" and not retry)
                or (result == "refused" and retry)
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


def confirmed(initial, final):
    """A successful second check must find the same three presence states."""
    def states(rows):
        return tuple((r["fileRole"], r["decision"]) for r in rows)
    return (tuple(r["fileRole"] for r in initial) == ROLES
            and all(r["decision"] in ("absent", "ready") for r in initial)
            and states(initial) == states(final))


def placements(data):
    """Identify an interrupted replacement, without guessing which process held a lock."""
    result = {}
    pending = None
    for line in decode(data).splitlines():
        if PLACEMENT not in line:
            if result and (MARKER in line or FINAL in line):
                return {}
            continue
        match = re.fullmatch(r"(executable|editor|metadata) (begin|complete)", line.partition(PLACEMENT)[2])
        if not match:
            return {}
        role, state = match.groups()
        if state == "begin":
            if pending or role in result:
                return {}
            result[role] = "interrupted"
            pending = role
        elif role == pending:
            result[role] = "complete"
            pending = None
        else:
            return {}
    return result


def exclusive_error(path):
    """Repeat Setup's OPEN_EXISTING read with no sharing on a disposable target."""
    import ctypes
    from ctypes import wintypes as w
    api = ctypes.WinDLL("kernel32", use_last_error=True)
    api.CreateFileW.argtypes = [w.LPCWSTR, w.DWORD, w.DWORD, w.LPVOID, w.DWORD, w.DWORD, w.HANDLE]
    api.CreateFileW.restype = w.HANDLE
    api.CloseHandle.argtypes = [w.HANDLE]
    api.CloseHandle.restype = w.BOOL
    handle = api.CreateFileW(str(path), 0x80000000, 0, None, 3, 0, None)
    if handle == ctypes.c_void_p(-1).value:
        return ctypes.get_last_error() or -1
    if not api.CloseHandle(handle):
        raise OSError("Could not release read probe")
    return 0


def observe(path, role):
    """Bounded read-only follow-up. This cannot change Setup's exit status."""
    return observe_roles({role: path})[0]


def _sample(path, row, start, busy_codes):
    try:
        code = exclusive_error(path)
    except OSError:
        code = -1
    row["codes"].append(code)
    elapsed = (time.monotonic() - start) * 1000
    row["samplesMs"].append(round(elapsed))
    if code not in busy_codes:
        row["result"] = "available" if code == 0 else "failed"
    return elapsed


def observe_roles(paths, *, start=None):
    """Interleave pending checks so one busy file cannot hide earlier releases."""
    rows = {role: dict(fileRole=role, codes=[], samplesMs=[], result="still-busy") for role in paths}
    if start is None:
        start = time.monotonic()
    for attempt in range(RECHECK_MS // POLL_MS + 1):
        for role, row in rows.items():
            if row["result"] != "still-busy":
                continue
            elapsed = _sample(paths[role], row, start, (32, 33))
            # A delayed wake or a slow read can finish past the deadline. Keep
            # its actual result for diagnosis without accepting it as proof.
            if row["result"] == "available" and elapsed > RECHECK_MS:
                row["result"] = "late"
        if (all(row["result"] != "still-busy" for row in rows.values())
                or round(elapsed) >= FINAL_READ_MS or attempt == RECHECK_MS // POLL_MS):
            break
        time.sleep(min(POLL_MS, FINAL_READ_MS - elapsed) / 1000)
    return list(rows.values())


def release_samples(path, role, start):
    """Observe recurrence after a late successful read, never retry acceptance."""
    row = dict(fileRole=role, codes=[], samplesMs=[])
    for index in range(3):
        if index:
            time.sleep(.125)
        _sample(path, row, start, ())
        code = row["codes"][-1]
        if code:
            row["result"] = "busy again" if code in (32, 33) else "unknown"
            return row
    row["result"] = "three clear reads"
    return row


def quiet_samples(path, role, start):
    """Report all three later observations even when a reader returns briefly."""
    row = dict(fileRole=role, codes=[], samplesMs=[])
    for delay in (.25, .5, 1):
        time.sleep(delay)
        _sample(path, row, start, ())
    codes = row["codes"]
    row["result"] = ("unknown" if any(c not in (0, 32, 33) for c in codes) else
                     "busy again" if any(codes) else "clear at three later observations")
    return row


def follow_sharing(paths, gate, start, *, denied=None):
    """Observe only outstanding sharing violations. Never alter the gate traces."""
    rows = {r["fileRole"]: dict(fileRole=r["fileRole"], codes=[], samplesMs=[], result="still-busy")
            for r in gate if r["result"] == "still-busy" and r["codes"][-1] == 32}
    # Use the original monotonic origin. A delayed wake must not start a
    # fresh ten-second budget. Stop sampling a file on any change of code.
    coarse = (FOLLOW_END_MS - RECHECK_MS) // FOLLOW_INTERVAL_MS
    fine = (FINE_END_MS - FINE_START_MS) // FINE_INTERVAL_MS
    # 2.42 observed a second refusal at 2250 ms, then a free read at
    # 2500 ms. Keep the acceptance deadline and final deadline unchanged.
    early = 5
    for attempt in range(coarse + fine + early):
        if all(row["result"] != "still-busy" for row in rows.values()):
            break
        elapsed = (time.monotonic() - start) * 1000
        left = FOLLOW_END_MS - elapsed
        if left <= 0:
            break
        # Keep the first follow-up at least 250 ms past the two-second
        # boundary, even when the last gate poll finished a little early.
        # Increase resolution around the previous 6766–7016 ms interval
        # only after refusal. Keep separate bounds even for a frozen clock.
        if 2250 <= round(elapsed) < 2500 and early and attempt:
            early -= 1
            delay = 50
        elif FINE_START_MS <= round(elapsed) < FINE_END_MS and fine:
            fine -= 1
            delay = FINE_INTERVAL_MS
        elif coarse:
            coarse -= 1
            delay = FOLLOW_INTERVAL_MS
        else:
            break
        if not attempt:
            delay = max(delay, FOLLOW_INTERVAL_MS + max(0, RECHECK_MS - elapsed))
        time.sleep(min(left, delay) / 1000)
        for role, row in rows.items():
            if row["result"] == "still-busy":
                _sample(paths[role], row, start, (32,))
                if denied and row["codes"][-1] == 32:
                    denied(role, row["samplesMs"][-1])
    return [row for row in rows.values() if row["codes"]]


def release_window(gate, later):
    """Bracket a code 32 to 0 transition without inferring ownership or acceptance."""
    if (gate["fileRole"] != later["fileRole"] or gate["result"] != "still-busy"
            or gate["codes"][-1] != 32 or later["result"] != "available"
            or later["codes"][-1] != 0 or any(code != 32 for code in later["codes"][:-1])):
        return None
    left, right = (gate["samplesMs"][-1:] + later["samplesMs"])[-2:]
    if right <= left:
        return None
    return dict(fileRole=gate["fileRole"], lastBusyMs=left, firstAvailableMs=right, widthMs=right-left)


def released(observation, role="executable"):
    """Require one complete read trace for the expected file."""
    if not isinstance(observation, dict):
        return False
    codes, times = observation.get("codes"), observation.get("samplesMs")
    return (set(observation) == {"fileRole", "result", "codes", "samplesMs"}
            and observation["fileRole"] == role and observation["result"] == "available"
            and isinstance(codes, list) and isinstance(times, list)
            and 1 <= len(codes) == len(times) <= RECHECK_MS // POLL_MS + 1
            and all(type(c) is int for c in codes) and codes[-1] == 0
            and all(c in (32, 33) for c in codes[:-1])
            and all(type(t) is int and 0 <= t <= RECHECK_MS for t in times)
            and all(a < b for a, b in zip(times, times[1:])))
