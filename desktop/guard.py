"""Parse the Windows preflight's fixed markers. Never copy raw installer log text."""

import re
import time


ROLES = ("executable", "editor", "metadata")
BUSY = "Studio setup guard: busy destination"
MARKER = "Studio probe: "
LINE = re.compile(r"(executable|editor|metadata) (waiting|refused|absent|ready|close-failed) ([1-9]) (-?[0-9]{1,10})")
SHARING_ATTEMPTS = 9
RECHECK_MS = 2000
POLL_MS = 100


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


def parse(data, *, legacy=False):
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
    codes, times = [], []
    start = time.monotonic()
    for _ in range(RECHECK_MS // POLL_MS + 1):
        try:
            code = exclusive_error(path)
        except OSError:
            code = -1
        codes.append(code)
        elapsed = (time.monotonic() - start) * 1000
        times.append(round(elapsed))
        if code not in (32, 33) or times[-1] >= RECHECK_MS:
            break
        time.sleep(min(POLL_MS, RECHECK_MS - elapsed) / 1000)
    result = "available" if code == 0 else "still-busy" if code in (32, 33) else "failed"
    return dict(fileRole=role, codes=codes, samplesMs=times, result=result)


def released(observation):
    """Require one complete read trace after releasing the held executable."""
    if not isinstance(observation, dict):
        return False
    codes, times = observation.get("codes"), observation.get("samplesMs")
    return (set(observation) == {"fileRole", "result", "codes", "samplesMs"}
            and observation["fileRole"] == "executable" and observation["result"] == "available"
            and isinstance(codes, list) and isinstance(times, list)
            and 1 <= len(codes) == len(times) <= RECHECK_MS // POLL_MS + 1
            and all(type(c) is int for c in codes) and codes[-1] == 0
            and all(c in (32, 33) for c in codes[:-1])
            and all(type(t) is int and t >= 0 for t in times)
            and all(a < b and a < RECHECK_MS for a, b in zip(times, times[1:])))
